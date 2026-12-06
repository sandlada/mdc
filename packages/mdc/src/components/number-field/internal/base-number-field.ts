/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Material Design 3 number field with locale-aware display formatting and
 * stepper controls around a native text input.
 */
import { html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, state } from 'lit/decorators.js'
import { live } from 'lit/directives/live.js'
import { mixinDelegatesAria } from '../../../utils/aria'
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
import { redispatchEvent } from '../../../utils/event'
import {
    GetFormState,
    GetFormValue,
    mixinFormAssociated,
} from '../../../utils/form'
import { LocaleController } from '../../../utils/i18n'
import type { FieldVariant } from '../../field/field.interface'
import '../../field/field'
import {
    NumberFieldButtonsAlignment,
    type IMDCNumberField,
} from '../number-field.interface'
import {
    formatNumberValue,
    parseNumberValue,
    stepNumberValue,
} from './number-field-utils'
import { NumberFieldValidator, type INumberFieldState } from './number-field-validator'

const NullableNumberConverter = {
    fromAttribute: (value: string | null): number | null => {
        if (value === null || value.trim() === '') return null
        const parsed = Number(value)
        return Number.isFinite(parsed) ? parsed : Number.NaN
    },
    toAttribute: (value: number | null): string | null =>
        value === null || !Number.isFinite(value) ? null : String(value),
}

const LongPressDelayMs = 400
const LongPressIntervalMs = 80

const NavigationKeys = new Set([
    'Tab',
    'Escape',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'Home',
    'End',
    'PageUp',
    'PageDown',
])

const ValidButtonsAlignments = new Set<string>(Object.values(NumberFieldButtonsAlignment))

export abstract class BaseNumberField extends composeMixin(
    mixinContextDefaults,
    mixinDelegatesAria,
    mixinConstraintValidation,
    mixinFormAssociated,
    mixinElementInternals,
    mixinSoftDisabled,
    mixinDisabledCursor,
)(LitElement) implements IMDCNumberField {

    declare name: string
    declare disabled: boolean

    @property({ type: String, reflect: true })
    public variant: FieldVariant = 'filled'

    @property({ type: String })
    public value: string = ''

    @property({ type: String })
    public label: string = ''

    @property({ type: String })
    public placeholder: string = ''

    @property({ type: String, attribute: 'supporting-text' })
    public supportingText: string = ''

    @property({ type: String, attribute: 'error-text' })
    public errorText: string = ''

    @property({ type: Boolean, reflect: true })
    public error: boolean = false

    @property({ type: String, attribute: 'prefix-text' })
    public prefixText: string = ''

    @property({ type: String, attribute: 'suffix-text' })
    public suffixText: string = ''

    @property({ type: Boolean, reflect: true })
    public required: boolean = false

    @property({ type: Boolean, attribute: 'readonly', reflect: true })
    public readOnly: boolean = false

    @property({ type: Boolean, attribute: 'no-asterisk', reflect: true })
    public noAsterisk: boolean = false

    @property({ converter: NullableNumberConverter })
    public min: number | null = null

    @property({ converter: NullableNumberConverter })
    public max: number | null = null

    @property({ type: Number })
    public step: number = 1

    @property({ type: Number })
    public precision: number = 2

    @property({ type: Boolean })
    public grouping: boolean = true

    @property({
        type: String,
        attribute: 'buttons-alignment',
        reflect: true,
    })
    public buttonsAlignment: NumberFieldButtonsAlignment = NumberFieldButtonsAlignment.End

    @property({ type: String })
    public locale: string = ''

    @property({ type: String, attribute: 'increase-label' })
    public increaseLabel: string = ''

    @property({ type: String, attribute: 'decrease-label' })
    public decreaseLabel: string = ''

    @state()
    protected focused: boolean = false

    @state()
    protected nativeError: boolean = false

    protected readonly localeController = new LocaleController(this, {
        getExplicitLocale: () => this.locale,
    })

    @query('.input')
    protected readonly inputElement!: HTMLInputElement | null

    public static override shadowRootOptions: ShadowRootInit = {
        mode: 'open',
        delegatesFocus: true,
    }

    public get valueAsNumber(): number {
        const parsed = parseNumberValue(this.localeController.locale)(this.value)
        return parsed ?? Number.NaN
    }
    public set valueAsNumber(value: number) {
        if (!Number.isFinite(value)) {
            throw new Error('valueAsNumber must be a finite number')
        }
        this.value = String(value)
    }

    public override focus(options?: FocusOptions): void {
        this.inputElement?.focus(options)
    }

    public override blur(): void {
        this.inputElement?.blur()
    }

    public stepUp(n = 1): void {
        this.applyStep(1, n)
    }

    public stepDown(n = 1): void {
        this.applyStep(-1, n)
    }

    public reset(): void {
        this.value = this.getAttribute('value') ?? ''
        this.nativeError = false
    }

    private repeatDelayTimer: number | null = null
    private repeatIntervalTimer: number | null = null
    private didRepeatStep = false

    public override disconnectedCallback(): void {
        super.disconnectedCallback()
        this.clearLongPressTimers()
    }
    public override connectedCallback(): void {
        super.connectedCallback()
        if (this.hasAttribute('value') && !this.value) {
            this.value = this.getAttribute('value') ?? ''
        }
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        if (this.min !== null && !Number.isFinite(this.min)) {
            throw new Error('min must be null or a finite number')
        }
        if (this.max !== null && !Number.isFinite(this.max)) {
            throw new Error('max must be null or a finite number')
        }
        if (!Number.isFinite(this.step) || this.step <= 0) {
            throw new Error('step must be a positive finite number')
        }
        if (!Number.isInteger(this.precision) || this.precision < 0) {
            throw new Error('precision must be a non-negative integer')
        }
        if (
            Number.isFinite(this.min) &&
            Number.isFinite(this.max) &&
            (this.min as number) > (this.max as number)
        ) {
            throw new Error('min must be less than or equal to max')
        }
        if (!ValidButtonsAlignments.has(this.buttonsAlignment)) {
            throw new Error(`Unsupported buttons alignment "${String(this.buttonsAlignment)}".`)
        }
    }

    protected override update(changedProperties: PropertyValues<this>): void {
        if (changedProperties.has('value') && this.inputElement) {
            const displayValue = this.getDisplayValue()
            if (this.inputElement.value !== displayValue) {
                this.inputElement.value = displayValue
            }
        }
        super.update(changedProperties)
    }

    public override [GetFormValue](): string | null {
        const value = this.value ?? ''
        return value.trim().length > 0 ? value : null
    }

    public override [GetFormState](): string | null {
        return this.value ?? ''
    }

    public override formResetCallback(): void {
        this.reset()
    }

    public override formStateRestoreCallback(state: string | null): void {
        this.value = state ?? ''
    }

    public override formDisabledCallback(disabled: boolean): void {
        this.disabled = disabled
    }

    public override [CreateValidator](): NumberFieldValidator {
        return new NumberFieldValidator(() => this.getValidationState())
    }

    public override [GetValidityAnchor](): HTMLElement | null {
        return this.inputElement
    }

    public isPopulated(): boolean {
        return (this.value ?? '').trim().length > 0
    }

    public isInvalid(): boolean {
        return this.error || this.nativeError || !this.validity.valid
    }

    public getErrorText(): string {
        if (this.errorText) return this.errorText
        if (!this.validity.valid) return this.validationMessage
        return ''
    }

    protected getDisplayValue(): string {
        const value = this.value ?? ''
        if (this.focused) {
            return value
        }
        const parsed = parseNumberValue(this.localeController.locale)(value)
        return parsed === null
            ? value
            : formatNumberValue({
                locale: this.localeController.locale,
                grouping: this.grouping,
                precision: this.precision,
            })(parsed)
    }

    protected getResolvedIncreaseLabel(): string {
        return this.localeController.message(
            'numberField',
            'increase',
            undefined,
            undefined,
            this.increaseLabel || undefined,
        )
    }

    protected getResolvedDecreaseLabel(): string {
        return this.localeController.message(
            'numberField',
            'decrease',
            undefined,
            undefined,
            this.decreaseLabel || undefined,
        )
    }

    protected override render(): TemplateResult {
        return html`
            <mdc-field
                class="field"
                part="field"
                exportparts="container: field-container, background: field-background, outline: field-outline, indicator: field-indicator, leading-icon, content: field-content, prefix, input: field-input, suffix, trailing-icon, label, supporting-wrapper: field-supporting-wrapper, supporting-text, focus-ring"
                .variant=${this.variant}
                .label=${this.label}
                .supportingText=${this.supportingText}
                .errorText=${this.getErrorText()}
                .prefixText=${this.prefixText}
                .suffixText=${this.suffixText}
                .disabled=${this.disabled}
                .softDisabled=${this.softDisabled}
                .disabledCursor=${this.disabledCursor}
                .required=${this.required}
                .noAsterisk=${this.noAsterisk}
                .populated=${this.isPopulated()}
                .focused=${this.focused}
                .invalid=${this.isInvalid()}
            >
                <slot name="leading-icon" slot="leading-icon"></slot>
                <slot name="prefix" slot="prefix"></slot>
                ${this.renderStepperButtons()}
                ${this.renderInput()}
                <slot name="suffix" slot="suffix"></slot>
                <slot name="trailing-icon" slot="trailing-icon"></slot>
                <slot name="supporting-text" slot="supporting-text"></slot>
            </mdc-field>
        `
    }

    protected renderInput(): TemplateResult {
        const { ariaInvalid, ariaLabel } = this
        const numericValue = this.valueAsNumber
        return html`
            <input
                id="input"
                class="input"
                part="input"
                type="text"
                role="spinbutton"
                inputmode="decimal"
                .value=${live(this.getDisplayValue())}
                ?disabled=${this.disabled}
                ?required=${this.required}
                ?readonly=${this.readOnly || this.softDisabled}
                placeholder=${this.placeholder || nothing}
                aria-disabled=${this.softDisabled ? 'true' : nothing}
                aria-label=${ariaLabel || this.label || nothing}
                aria-invalid=${ariaInvalid || (this.isInvalid() ? 'true' : nothing)}
                aria-valuenow=${Number.isFinite(numericValue) ? numericValue : nothing}
                aria-valuemin=${this.min !== null && Number.isFinite(this.min) ? this.min : nothing}
                aria-valuemax=${this.max !== null && Number.isFinite(this.max) ? this.max : nothing}
                @input=${this.handleInput}
                @change=${this.handleChange}
                @keydown=${this.handleKeyDown}
                @focus=${this.handleFocus}
                @blur=${this.handleBlur}
            />
        `
    }

    protected renderStepperButtons(): TemplateResult {
        const slot = this.buttonsAlignment === NumberFieldButtonsAlignment.Start
            ? 'leading-icon'
            : 'trailing-icon'
        const numericValue = this.valueAsNumber
        const atMin = this.min !== null && Number.isFinite(this.min) && Number.isFinite(numericValue) && numericValue <= this.min
        const atMax = this.max !== null && Number.isFinite(this.max) && Number.isFinite(numericValue) && numericValue >= this.max
        return html`
            <span class="stepper-group" part="stepper-buttons" slot=${slot}>
                <button
                    type="button"
                    class="stepper-button"
                    part="decrease-button"
                    aria-label=${this.getResolvedDecreaseLabel()}
                    ?disabled=${this.disabled || this.readOnly || atMin}
                    aria-disabled=${this.softDisabled || atMin ? 'true' : nothing}
                    @pointerdown=${(event: PointerEvent) => this.handleStepperPointerDown(event, -1)}
                    @pointerup=${this.clearLongPressTimers}
                    @pointercancel=${this.clearLongPressTimers}
                    @pointerleave=${this.clearLongPressTimers}
                    @blur=${this.clearLongPressTimers}
                    @click=${this.handleDecreaseClick}
                >
                    <span aria-hidden="true">-</span>
                </button>
                <button
                    type="button"
                    class="stepper-button"
                    part="increase-button"
                    aria-label=${this.getResolvedIncreaseLabel()}
                    ?disabled=${this.disabled || this.readOnly || atMax}
                    aria-disabled=${this.softDisabled || atMax ? 'true' : nothing}
                    @pointerdown=${(event: PointerEvent) => this.handleStepperPointerDown(event, 1)}
                    @pointerup=${this.clearLongPressTimers}
                    @pointercancel=${this.clearLongPressTimers}
                    @pointerleave=${this.clearLongPressTimers}
                    @blur=${this.clearLongPressTimers}
                    @click=${this.handleIncreaseClick}
                >
                    <span aria-hidden="true">+</span>
                </button>
            </span>
        `
    }

    private getValidationState(): INumberFieldState {
        return {
            value: this.value ?? '',
            required: this.required,
            min: Number.isFinite(this.min) ? this.min : null,
            max: Number.isFinite(this.max) ? this.max : null,
            step: this.step,
            precision: this.precision,
            locale: this.localeController.locale,
        }
    }

    private applyStep(direction: 1 | -1, count: number): void {
        if (this.isDisabledOrSoftDisabled || this.readOnly) return
        if (!Number.isInteger(count) || count <= 0) {
            throw new Error('step count must be a positive integer')
        }

        const min = Number.isFinite(this.min) ? (this.min as number) : null
        const max = Number.isFinite(this.max) ? (this.max as number) : null
        const fallbackStart = min ?? (max !== null && max < 0 ? max : 0)
        const current = parseNumberValue(this.localeController.locale)(this.value) ?? fallbackStart
        const next = stepNumberValue({
            min,
            max,
            step: this.step,
            precision: this.precision,
        })(current, direction, count)
        this.value = String(next)
        this.nativeError = !this.checkValidity()
        this.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        this.dispatchEvent(new Event('change', { bubbles: true, composed: true }))
    }

    private handleInput(event: Event): void {
        const target = event.target as HTMLInputElement
        if (this.isDisabledOrSoftDisabled) {
            event.preventDefault()
            event.stopPropagation()
            target.value = this.getDisplayValue()
            return
        }
        this.value = target.value
        this.nativeError = !this.checkValidity()
    }

    private handleChange(event: Event): void {
        if (this.isDisabledOrSoftDisabled) {
            event.stopPropagation()
            return
        }
        const target = event.target as HTMLInputElement
        this.value = target.value
        this.nativeError = !this.checkValidity()
        redispatchEvent(this, event)
    }

    private handleKeyDown(event: KeyboardEvent): void {
        if (this.isDisabledOrSoftDisabled) {
            if (!NavigationKeys.has(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
                event.preventDefault()
            }
            return
        }
        if (this.readOnly) return
        if (event.key === 'ArrowUp') {
            event.preventDefault()
            this.stepUp()
            return
        }
        if (event.key === 'ArrowDown') {
            event.preventDefault()
            this.stepDown()
        }
    }

    private handleFocus(): void {
        this.focused = true
        if (this.inputElement && this.inputElement.value !== this.value) {
            this.inputElement.value = this.value
        }
    }

    private handleBlur(): void {
        this.focused = false
        const parsed = parseNumberValue(this.localeController.locale)(this.value)
        if (parsed !== null) {
            this.value = String(parsed)
        }
        this.nativeError = !this.checkValidity()
    }

    private handleStepperPointerDown(event: PointerEvent, direction: 1 | -1): void {
        if (event.button !== 0 || this.isDisabledOrSoftDisabled || this.readOnly) return
        this.clearLongPressTimers()
        this.didRepeatStep = false
        this.repeatDelayTimer = window.setTimeout(() => {
            this.didRepeatStep = true
            this.applyStep(direction, 1)
            this.repeatIntervalTimer = window.setInterval(() => {
                this.applyStep(direction, 1)
            }, LongPressIntervalMs)
        }, LongPressDelayMs)
    }

    private readonly clearLongPressTimers = (): void => {
        if (this.repeatDelayTimer !== null) {
            clearTimeout(this.repeatDelayTimer)
            this.repeatDelayTimer = null
        }
        if (this.repeatIntervalTimer !== null) {
            clearInterval(this.repeatIntervalTimer)
            this.repeatIntervalTimer = null
        }
    }

    private handleIncreaseClick(event: MouseEvent): void {
        event.stopPropagation()
        if (this.didRepeatStep) {
            this.didRepeatStep = false
            return
        }
        this.stepUp()
    }

    private handleDecreaseClick(event: MouseEvent): void {
        event.stopPropagation()
        if (this.didRepeatStep) {
            this.didRepeatStep = false
            return
        }
        this.stepDown()
    }
}
