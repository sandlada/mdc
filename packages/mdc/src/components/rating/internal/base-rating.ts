/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Material Design 3 rating control with slider semantics and optional half-star
 * precision.
 */
import { html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { styleMap } from 'lit/directives/style-map.js'
import { mixinDelegatesAria, type AriaMixinStrict } from '../../../utils/aria'
import {
    CreateValidator,
    GetValidityAnchor,
    mixinConstraintValidation,
    mixinDisabledCursor,
    mixinElementInternals,
    mixinSoftDisabled,
} from '../../../utils/behaviors'
import { composeMixin } from '../../../utils/compose-mixin'
import { mixinContextDefaults } from '../../../utils/context-provider'
import {
    GetFormState,
    GetFormValue,
    mixinFormAssociated,
} from '../../../utils/form'
import { LocaleController } from '../../../utils/i18n'
import '../../icon/icon'
import type { IMDCRating } from '../rating.interface'
import {
    formatRatingValue,
    nextRatingValue,
    normalizeRatingValue,
    ratingValueFromFraction,
} from './rating-utils'
import { RatingValidator, type IRatingState } from './rating-validator'

export abstract class BaseRating extends composeMixin(
    mixinContextDefaults,
    mixinDelegatesAria,
    mixinConstraintValidation,
    mixinFormAssociated,
    mixinElementInternals,
    mixinSoftDisabled,
    mixinDisabledCursor,
)(LitElement) implements IMDCRating {

    declare name: string
    declare disabled: boolean

    @property({ type: Number })
    public value: number = 0

    @property({ type: Number })
    public max: number = 5

    @property({ type: Boolean, attribute: 'allow-half', reflect: true })
    public allowHalf: boolean = false

    @property({ type: Boolean, reflect: true })
    public clearable: boolean = false

    @property({ type: Boolean, attribute: 'readonly', reflect: true })
    public readOnly: boolean = false

    @property({ type: Boolean, reflect: true })
    public required: boolean = false

    @property({ type: String })
    public label: string = ''

    @property({ type: String, attribute: 'value-text' })
    public valueText: string = ''

    @property({ type: String })
    public locale: string = ''

    @state()
    protected hoverValue: number | null = null

    protected readonly localeController = new LocaleController(this, {
        getExplicitLocale: () => this.locale,
    })

    @query('[role="slider"]')
    protected readonly sliderElement!: HTMLDivElement | null

    public static override shadowRootOptions: ShadowRootInit = {
        mode: 'open',
        delegatesFocus: true,
    }

    public override focus(options?: FocusOptions): void {
        this.sliderElement?.focus(options)
    }

    public override blur(): void {
        this.sliderElement?.blur()
    }

    public reset(): void {
        const defaultValue = this.getAttribute('value')
        this.value = defaultValue === null
            ? 0
            : normalizeRatingValue({ max: this.max, allowHalf: this.allowHalf })(Number(defaultValue))
    }

    public override disconnectedCallback(): void {
        super.disconnectedCallback()
        this.hoverValue = null
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        if (!Number.isFinite(this.max) || this.max <= 0) {
            throw new Error('max must be a positive finite number')
        }
        if (this.isDisabledOrSoftDisabled || this.readOnly) {
            this.hoverValue = null
        }
        if (changedProperties.has('value') || changedProperties.has('max') || changedProperties.has('allowHalf')) {
            const normalizedValue = normalizeRatingValue({
                max: this.max,
                allowHalf: this.allowHalf,
            })(this.value)
            if (normalizedValue !== this.value) {
                this.value = normalizedValue
            }
        }
    }

    public override [GetFormValue](): string | null {
        return this.value > 0 ? String(this.value) : null
    }

    public override [GetFormState](): string | null {
        return String(this.value)
    }

    public override formResetCallback(): void {
        this.reset()
    }

    public override formStateRestoreCallback(state: string | null): void {
        this.value = state === null ? 0 : Number(state)
    }

    public override formDisabledCallback(disabled: boolean): void {
        this.disabled = disabled
    }

    public override [CreateValidator](): RatingValidator {
        return new RatingValidator(() => this.getValidationState())
    }

    public override [GetValidityAnchor](): HTMLElement | null {
        return this.sliderElement
    }

    public isInvalid(): boolean {
        return !this.validity.valid
    }

    protected getAriaValueText(): string {
        if (this.valueText) return this.valueText
        const format = formatRatingValue(this.localeController.locale)
        return this.localeController.format('rating', 'valueText', {
            value: format(this.value),
            max: format(this.max),
        })
    }

    protected override render(): TemplateResult {
        const { ariaLabel, ariaDisabled } = this as AriaMixinStrict
        return html`
            ${this.label ? html`<span class="label" part="label">${this.label}</span>` : nothing}
            <div
                class=${classMap({
                    'container': true,
                    'previewing': this.hoverValue !== null,
                })}
                part="container"
                role="slider"
                tabindex=${this.disabled ? '-1' : '0'}
                aria-valuemin="0"
                aria-valuemax=${this.max}
                aria-valuenow=${this.value}
                aria-valuetext=${this.getAriaValueText()}
                aria-label=${ariaLabel || this.label || 'Rating'}
                aria-disabled=${ariaDisabled || (this.softDisabled ? 'true' : nothing)}
                aria-readonly=${this.readOnly ? 'true' : nothing}
                aria-required=${this.required ? 'true' : nothing}
                aria-invalid=${this.isInvalid() ? 'true' : nothing}
                @keydown=${this.handleKeyDown}
                @pointermove=${this.handlePointerMove}
                @pointerleave=${this.handlePointerLeave}
                @click=${this.handleClick}
            >
                ${this.renderStars()}
            </div>
        `
    }

    protected renderStars(): TemplateResult {
        const displayValue = this.hoverValue ?? this.value
        return html`${Array.from({ length: this.max }, (_, index) => {
            const fillFraction = Math.max(0, Math.min(1, displayValue - index))
            return html`
                <span class="star" part="star" aria-hidden="true">
                    <mdc-icon
                        class="base-icon"
                        name="star"
                        exportparts="container: star-icon-container"
                    ></mdc-icon>
                    <span
                        class="fill"
                        style=${styleMap({ '--fill': `${fillFraction * 100}%` })}
                    >
                        <mdc-icon
                            class="filled-icon"
                            name="star"
                            filled
                            exportparts="container: star-fill-icon-container"
                        ></mdc-icon>
                    </span>
                </span>
            `
        })}`
    }

    private getValidationState(): IRatingState {
        return {
            value: this.value,
            required: this.required,
            max: this.max,
        }
    }

    private commitValue(nextValue: number): void {
        if (nextValue === this.value) return
        this.value = nextValue
        this.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        this.dispatchEvent(new Event('change', { bubbles: true, composed: true }))
    }

    private isRtl(): boolean {
        return typeof getComputedStyle === 'function' && getComputedStyle(this).direction === 'rtl'
    }

    private resolvePointerValue(target: HTMLElement, clientX: number): number | null {
        const rect = target.getBoundingClientRect()
        if (rect.width <= 0) return null
        const fraction = this.isRtl()
            ? (rect.right - clientX) / rect.width
            : (clientX - rect.left) / rect.width
        const raw = ratingValueFromFraction({
            max: this.max,
            allowHalf: this.allowHalf,
        })(fraction)
        const minInteractive = this.allowHalf ? 0.5 : 1
        return fraction > 0 && raw === 0 ? Math.min(this.max, minInteractive) : raw
    }

    private handleKeyDown(event: KeyboardEvent): void {
        if (this.isDisabledOrSoftDisabled || this.readOnly) return

        const rtl = this.isRtl()
        if (event.key === 'ArrowUp' || (event.key === (rtl ? 'ArrowLeft' : 'ArrowRight'))) {
            event.preventDefault()
            this.hoverValue = null
            this.commitValue(nextRatingValue({
                max: this.max,
                allowHalf: this.allowHalf,
            })(this.value, 1))
            return
        }
        if (event.key === 'ArrowDown' || (event.key === (rtl ? 'ArrowRight' : 'ArrowLeft'))) {
            event.preventDefault()
            this.hoverValue = null
            this.commitValue(nextRatingValue({
                max: this.max,
                allowHalf: this.allowHalf,
            })(this.value, -1))
            return
        }
        if (event.key === 'Home') {
            event.preventDefault()
            this.hoverValue = null
            this.commitValue(0)
            return
        }
        if (event.key === 'End') {
            event.preventDefault()
            this.hoverValue = null
            this.commitValue(this.max)
        }
    }

    private handlePointerMove(event: PointerEvent): void {
        if (this.isDisabledOrSoftDisabled || this.readOnly || event.pointerType === 'touch') {
            return
        }
        const preview = this.resolvePointerValue(event.currentTarget as HTMLElement, event.clientX)
        if (preview !== null) {
            this.hoverValue = preview
        }
    }

    private handlePointerLeave(): void {
        this.hoverValue = null
    }

    private handleClick(event: MouseEvent): void {
        if (this.isDisabledOrSoftDisabled || this.readOnly) return
        const nextValue = this.resolvePointerValue(event.currentTarget as HTMLElement, event.clientX)
        if (nextValue === null) return
        this.hoverValue = null
        this.commitValue(this.clearable && nextValue === this.value ? 0 : nextValue)
    }
}
