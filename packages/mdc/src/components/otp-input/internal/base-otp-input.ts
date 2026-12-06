/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Material Design 3 OTP input. Uses a single native input for WebOTP and paste
 * support while rendering segmented visual cells.
 */
import { html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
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
import type { IMDCOtpInput } from '../otp-input.interface'
import {
    isOtpComplete,
    resolveOtpCaretIndex,
    sanitizeOtpValue,
} from './otp-input-utils'
import { OtpInputValidator, type IOtpInputState } from './otp-input-validator'

export abstract class BaseOtpInput extends composeMixin(
    mixinContextDefaults,
    mixinDelegatesAria,
    mixinConstraintValidation,
    mixinFormAssociated,
    mixinElementInternals,
    mixinSoftDisabled,
    mixinDisabledCursor,
)(LitElement) implements IMDCOtpInput {

    declare name: string
    declare disabled: boolean

    @property({ type: String, reflect: true })
    public variant: FieldVariant = 'filled'

    @property({ type: String })
    public value: string = ''

    @property({ type: String })
    public label: string = ''

    @property({ type: String, attribute: 'supporting-text' })
    public supportingText: string = ''

    @property({ type: String, attribute: 'error-text' })
    public errorText: string = ''

    @property({ type: Boolean, reflect: true })
    public error: boolean = false

    @property({ type: Number })
    public length: number = 6

    @property({ type: Boolean })
    public numeric: boolean = true

    @property({ type: Boolean, reflect: true })
    public masked: boolean = false

    @property({ type: Number, attribute: 'group-size' })
    public groupSize: number = 0

    @property({ type: Boolean, reflect: true })
    public required: boolean = false

    @property({ type: Boolean, attribute: 'readonly', reflect: true })
    public readOnly: boolean = false

    @property({ type: String })
    public autocomplete: string = 'one-time-code'

    @property({ type: String })
    public locale: string = ''

    @state()
    protected focused: boolean = false

    @state()
    protected activeCellIndex: number = 0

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

    public get isComplete(): boolean {
        return isOtpComplete(this.length)(this.value ?? '')
    }

    public override focus(options?: FocusOptions): void {
        this.inputElement?.focus(options)
    }

    public override blur(): void {
        this.inputElement?.blur()
    }

    public reset(): void {
        this.value = this.getAttribute('value') ?? ''
        this.activeCellIndex = 0
        this.nativeError = false
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        if (this.hasAttribute('value') && !this.value) {
            this.value = this.getAttribute('value') ?? ''
        }
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        if (!Number.isInteger(this.length) || this.length <= 0) {
            throw new Error('length must be a positive integer')
        }
        if (!Number.isInteger(this.groupSize) || this.groupSize < 0) {
            throw new Error('groupSize must be a non-negative integer')
        }
        if (changedProperties.has('value') || changedProperties.has('length') || changedProperties.has('numeric')) {
            const value = sanitizeOtpValue({
                length: this.length,
                numeric: this.numeric,
            })(this.value ?? '')
            if (value !== this.value) {
                this.value = value
            }
            this.activeCellIndex = resolveOtpCaretIndex(this.length)(value, value.length)
        }
    }

    protected override update(changedProperties: PropertyValues<this>): void {
        if (changedProperties.has('value') && this.inputElement) {
            if (this.inputElement.value !== this.value) {
                this.inputElement.value = this.value
            }
        }
        super.update(changedProperties)
    }

    public override [GetFormValue](): string | null {
        const value = this.value ?? ''
        return value.length > 0 ? value : null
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

    public override [CreateValidator](): OtpInputValidator {
        return new OtpInputValidator(() => this.getValidationState())
    }

    public override [GetValidityAnchor](): HTMLElement | null {
        return this.inputElement
    }

    public isInvalid(): boolean {
        return this.error || this.nativeError || !this.validity.valid
    }

    public getErrorText(): string {
        if (this.errorText) return this.errorText
        if (!this.validity.valid) return this.validationMessage
        return ''
    }

    protected getInstructionText(): string {
        return this.localeController.format('otpInput', 'instruction', {
            count: this.length,
        })
    }

    protected override render(): TemplateResult {
        return html`
            <mdc-field
                class="field"
                part="field"
                exportparts="container: field-container, background: field-background, outline: field-outline, indicator: field-indicator, content: field-content, label, supporting-wrapper: field-supporting-wrapper, supporting-text, focus-ring"
                .variant=${this.variant}
                .label=${this.label}
                .supportingText=${this.supportingText}
                .errorText=${this.getErrorText()}
                .disabled=${this.disabled}
                .softDisabled=${this.softDisabled}
                .disabledCursor=${this.disabledCursor}
                .required=${this.required}
                .floatingLabelBehavior=${'always'}
                .populated=${(this.value ?? '').length > 0}
                .focused=${this.focused}
                .invalid=${this.isInvalid()}
            >
                <span class="container" part="container">
                    ${this.renderCells()}
                    ${this.renderInput()}
                </span>
                <slot name="supporting-text" slot="supporting-text"></slot>
            </mdc-field>
        `
    }

    protected renderCells(): TemplateResult {
        const value = this.value ?? ''
        const showCaret = this.focused && !this.disabled && !this.softDisabled && !this.readOnly
        return html`
            <div class=${classMap({ 'cells': true, 'focused': showCaret })} part="cells" aria-hidden="true">
                ${Array.from({ length: this.length }, (_, index) => {
                    const character = value[index] ?? ''
                    const isGroupEnd = this.groupSize > 0 &&
                        (index + 1) % this.groupSize === 0 &&
                        index !== this.length - 1
                    return html`
                        <span
                            class=${classMap({
                                'cell': true,
                                'active': index === this.activeCellIndex,
                                'group-end': isGroupEnd,
                            })}
                            part="cell"
                        >
                            ${this.masked && character ? '•' : character}
                        </span>
                    `
                })}
            </div>
        `
    }

    protected renderInput(): TemplateResult {
        const { ariaInvalid, ariaLabel } = this
        return html`
            <input
                id="input"
                class="input"
                part="input"
                type=${this.masked ? 'password' : 'text'}
                inputmode=${this.numeric ? 'numeric' : 'text'}
                .value=${live(this.value ?? '')}
                maxlength=${this.length}
                autocomplete=${this.autocomplete || nothing}
                ?disabled=${this.disabled}
                ?required=${this.required}
                ?readonly=${this.readOnly || this.softDisabled}
                aria-description=${this.getInstructionText()}
                aria-disabled=${this.softDisabled ? 'true' : nothing}
                aria-label=${ariaLabel || this.label || nothing}
                aria-invalid=${ariaInvalid || (this.isInvalid() ? 'true' : nothing)}
                @input=${this.handleInput}
                @change=${this.handleChange}
                @focus=${this.handleFocus}
                @blur=${this.handleBlur}
                @keyup=${this.handleCaretChange}
                @select=${this.handleCaretChange}
                @click=${this.handleCaretChange}
                @pointerdown=${this.handlePointerDown}
            />
        `
    }

    private getValidationState(): IOtpInputState {
        return {
            value: this.value ?? '',
            required: this.required,
            length: this.length,
            numeric: this.numeric,
        }
    }

    private handleInput(event: Event): void {
        const target = event.target as HTMLInputElement
        if (this.isDisabledOrSoftDisabled || this.readOnly) {
            event.preventDefault()
            event.stopPropagation()
            target.value = this.value
            return
        }

        const nextValue = sanitizeOtpValue({
            length: this.length,
            numeric: this.numeric,
        })(target.value)
        if (target.value !== nextValue) {
            const rawCaret = target.selectionStart ?? nextValue.length
            target.value = nextValue
            const clampedCaret = Math.max(0, Math.min(nextValue.length, rawCaret))
            target.setSelectionRange(clampedCaret, clampedCaret)
        }
        this.activeCellIndex = resolveOtpCaretIndex(this.length)(
            nextValue,
            target.selectionStart,
        )
        this.value = nextValue
        this.nativeError = !this.checkValidity()
    }

    private handleChange(event: Event): void {
        if (this.isDisabledOrSoftDisabled) {
            event.stopPropagation()
            return
        }
        this.nativeError = !this.checkValidity()
        redispatchEvent(this, event)
    }

    private handleFocus(): void {
        this.focused = true
    }

    private handleBlur(): void {
        this.focused = false
        this.nativeError = !this.checkValidity()
    }

    private handleCaretChange(event: Event): void {
        const target = event.target as HTMLInputElement
        this.activeCellIndex = resolveOtpCaretIndex(this.length)(
            this.value,
            target.selectionStart,
        )
    }

    private handlePointerDown(event: PointerEvent): void {
        if (this.isDisabledOrSoftDisabled) return
        const input = event.target as HTMLInputElement
        const rect = input.getBoundingClientRect()
        if (rect.width === 0) return
        event.preventDefault()
        this.focus()
        const isRtl = typeof getComputedStyle === 'function' && getComputedStyle(this).direction === 'rtl'
        const fraction = isRtl
            ? (rect.right - event.clientX) / rect.width
            : (event.clientX - rect.left) / rect.width
        const rawIndex = Math.max(0, Math.min(this.length - 1, Math.floor(fraction * this.length)))
        const clampedCaret = Math.min(this.value.length, rawIndex)
        input.setSelectionRange(clampedCaret, clampedCaret)
        this.activeCellIndex = resolveOtpCaretIndex(this.length)(this.value, clampedCaret)
    }
}
