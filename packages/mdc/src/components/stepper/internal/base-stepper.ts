/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Material Design 3 stepper with horizontal and vertical flows, linear
 * navigation guards, and declarative `<mdc-step>` definitions.
 */
import { html, isServer, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { composeMixin } from '../../../utils/compose-mixin'
import { mixinContextDefaults } from '../../../utils/context-provider'
import { LocaleController } from '../../../utils/i18n'
import '../../icon/icon'
import { MDCStep } from '../step'
import {
    StepperOrientation,
    type IMDCStepper,
    type IMDCStepperStepChangeDetail,
} from '../stepper.interface'
import { canActivateStep } from './stepper-utils'

const ValidOrientations = new Set<string>(Object.values(StepperOrientation))

export abstract class BaseStepper extends composeMixin(
    mixinContextDefaults,
)(LitElement) implements IMDCStepper {

    @property({ type: String, reflect: true })
    public orientation: StepperOrientation = StepperOrientation.Horizontal

    @property({ type: Boolean, reflect: true })
    public linear: boolean = false

    @property({
        type: Number,
        attribute: 'active-step-index',
        reflect: true,
    })
    public activeStepIndex: number = 0

    @state()
    protected stepElements: MDCStep[] = []

    @state()
    protected focusedStepIndex: number = 0

    protected readonly localeController = new LocaleController(this)

    private isApplyingStepChange: boolean = false

    public get stepCount(): number {
        return this.stepElements.length
    }

    public setActiveStepIndex(index: number): boolean {
        return this.requestStepChange(index)
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        this.addEventListener('mdc-step-update', this.handleStepUpdate)
        if (!isServer) {
            this.syncStepElements()
        }
    }

    public override disconnectedCallback(): void {
        super.disconnectedCallback()
        this.removeEventListener('mdc-step-update', this.handleStepUpdate)
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        if (!ValidOrientations.has(this.orientation)) {
            throw new Error(`Unsupported stepper orientation "${String(this.orientation)}".`)
        }
        if (!Number.isInteger(this.activeStepIndex) || this.activeStepIndex < 0) {
            throw new Error('activeStepIndex must be a non-negative integer')
        }
        if (isServer) return

        this.syncStepElements()
        if (this.stepElements.length === 0) {
            if (this.activeStepIndex !== 0) this.activeStepIndex = 0
            this.focusedStepIndex = 0
            return
        }
        const maxIndex = this.stepElements.length - 1
        if (this.activeStepIndex > maxIndex) {
            this.activeStepIndex = maxIndex
        }
        if (changedProperties.has('activeStepIndex') && this.isApplyingStepChange) {
            this.isApplyingStepChange = false
            this.focusedStepIndex = this.activeStepIndex
        }
        if (this.focusedStepIndex > maxIndex || this.stepElements[this.focusedStepIndex]?.disabled) {
            const firstEnabled = this.stepElements.findIndex((step) => !step.disabled)
            this.focusedStepIndex = firstEnabled === -1 ? 0 : firstEnabled
        }
    }

    protected override render(): TemplateResult {
        const isVertical = this.orientation === StepperOrientation.Vertical

        return html`
            <div class="container" part="container">
                <ol class=${classMap({
                    'steps': true,
                    'horizontal': !isVertical,
                    'vertical': isVertical,
                })} part="steps">
                    ${this.stepElements.map((step, index) => this.renderStep(step, index, isVertical))}
                </ol>
                ${!isVertical ? this.renderContent(this.activeStepIndex) : nothing}
                <slot
                    class="step-definitions"
                    @slotchange=${this.handleStepDefinitionsSlotChange}
                ></slot>
            </div>
        `
    }

    private renderStep(step: MDCStep, index: number, isVertical: boolean): TemplateResult {
        const isActive = index === this.activeStepIndex
        return html`
            <li
                class=${classMap({
                    'step': true,
                    'active': isActive,
                    'completed': step.completed,
                    'error': step.error,
                    'disabled': step.disabled,
                    'first': index === 0,
                    'last': index === this.stepElements.length - 1,
                })}
                role="listitem"
                part="step"
            >
                ${this.renderHeader(step, index, isActive)}
                ${isVertical && isActive ? this.renderContent(index) : nothing}
            </li>
        `
    }

    private renderHeader(step: MDCStep, index: number, isActive: boolean): TemplateResult {
        return html`
            <button
                type="button"
                class="header"
                part="header"
                data-step-index=${index}
                tabindex=${index === this.focusedStepIndex ? '0' : '-1'}
                ?disabled=${step.disabled}
                aria-current=${isActive ? 'step' : nothing}
                aria-invalid=${step.error ? 'true' : nothing}
                @click=${() => this.handleHeaderClick(index)}
                @focus=${() => this.handleHeaderFocus(index)}
                @keydown=${(event: KeyboardEvent) => this.handleHeaderKeyDown(event, index)}
            >
                <span class="indicator" part="indicator">
                    ${step.completed
                        ? html`<mdc-icon name="check" exportparts="container: indicator-icon-container"></mdc-icon>`
                        : step.error
                            ? html`<mdc-icon name="error" exportparts="container: indicator-icon-container"></mdc-icon>`
                            : html`${index + 1}`}
                </span>
                <span class="text">
                    <span class="label" part="label">${step.label}</span>
                    ${step.optional
                        ? html`<span class="optional" part="optional">
                            ${this.localeController.message('stepper', 'optional')}
                          </span>`
                        : nothing}
                </span>
            </button>
        `
    }

    private renderContent(index: number): TemplateResult {
        return html`
            <div class="content" part="content">
                <slot name=${`step-content-${index}`}></slot>
            </div>
        `
    }

    private syncStepElements(): void {
        if (isServer) return
        const nextSteps = Array.from(this.querySelectorAll<MDCStep>('mdc-step'))
            .filter((step) => step.closest('mdc-stepper') === this)
        const same = nextSteps.length === this.stepElements.length &&
            nextSteps.every((step, index) => step === this.stepElements[index])
        if (!same) {
            this.stepElements = nextSteps
        }
    }

    private readonly handleStepDefinitionsSlotChange = (): void => {
        this.syncStepElements()
    }

    private readonly handleStepUpdate = (event: Event): void => {
        const target = event.target
        if (target instanceof MDCStep && target.closest('mdc-stepper') === this) {
            this.requestUpdate()
        }
    }

    private requestStepChange(nextStepIndex: number): boolean {
        if (nextStepIndex === this.activeStepIndex) return true
        if (!canActivateStep({
            linear: this.linear,
            activeStepIndex: this.activeStepIndex,
            steps: this.stepElements.map((step) => ({
                completed: step.completed,
                optional: step.optional,
                disabled: step.disabled,
            })),
        })(nextStepIndex)) {
            return false
        }

        const detail: IMDCStepperStepChangeDetail = {
            activeStepIndex: nextStepIndex,
            previousActiveStepIndex: this.activeStepIndex,
        }
        const event = new CustomEvent<IMDCStepperStepChangeDetail>('step-change', {
            bubbles: true,
            composed: true,
            cancelable: true,
            detail,
        })
        if (!this.dispatchEvent(event)) return false

        this.isApplyingStepChange = true
        this.activeStepIndex = nextStepIndex
        return true
    }

    private handleHeaderClick(index: number): void {
        this.requestStepChange(index)
    }

    private handleHeaderFocus(index: number): void {
        this.focusedStepIndex = index
    }

    private handleHeaderKeyDown(event: KeyboardEvent, currentIndex: number): void {
        if (event.defaultPrevented) return
        const key = event.key
        const isRtl = typeof getComputedStyle === 'function' && getComputedStyle(this).direction === 'rtl'
        let direction: 1 | -1 | null = null

        if (key === 'ArrowDown' || key === (isRtl ? 'ArrowLeft' : 'ArrowRight')) {
            direction = 1
        } else if (key === 'ArrowUp' || key === (isRtl ? 'ArrowRight' : 'ArrowLeft')) {
            direction = -1
        } else if (key === 'Home') {
            event.preventDefault()
            this.focusFirstAvailableStep()
            return
        } else if (key === 'End') {
            event.preventDefault()
            this.focusLastAvailableStep()
            return
        } else {
            return
        }

        event.preventDefault()
        const nextIndex = this.findAvailableStep(currentIndex, direction)
        this.focusedStepIndex = nextIndex
        this.focusStep(nextIndex)
    }

    private findAvailableStep(fromIndex: number, direction: 1 | -1): number {
        if (this.stepElements.length === 0) return fromIndex
        let index = fromIndex
        for (let count = 0; count < this.stepElements.length; count++) {
            index = (index + direction + this.stepElements.length) % this.stepElements.length
            if (!this.stepElements[index].disabled) return index
        }
        return fromIndex
    }

    private focusFirstAvailableStep(): void {
        const index = this.stepElements.findIndex((step) => !step.disabled)
        this.focusedStepIndex = index === -1 ? 0 : index
        this.focusStep(this.focusedStepIndex)
    }

    private focusLastAvailableStep(): void {
        for (let index = this.stepElements.length - 1; index >= 0; index--) {
            if (!this.stepElements[index].disabled) {
                this.focusedStepIndex = index
                this.focusStep(index)
                return
            }
        }
        this.focusedStepIndex = 0
        this.focusStep(0)
    }

    private focusStep(index: number): void {
        this.shadowRoot
            ?.querySelector<HTMLButtonElement>(`button[data-step-index="${index}"]`)
            ?.focus()
    }
}
