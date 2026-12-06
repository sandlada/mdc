/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, state } from 'lit/decorators.js'
import { live } from 'lit/directives/live.js'
import { styleMap } from 'lit/directives/style-map.js'
import { mixinDelegatesAria } from '../../../utils/aria'
import {
    CreateValidator,
    GetValidityAnchor,
    mixinConstraintValidation,
    mixinDisabledCursor,
    mixinElementInternals,
    mixinSoftDisabled,
} from '../../../utils/behaviors'
import {
    type InputState,
    type TextAreaState,
    TextFieldValidator,
} from '../../../utils/behaviors/validators/text-field-validator'
import { composeMixin } from '../../../utils/compose-mixin'
import { mixinContextDefaults } from '../../../utils/context-provider'
import { redispatchEvent } from '../../../utils/event'
import {
    GetFormState,
    GetFormValue,
    mixinFormAssociated,
} from '../../../utils/form'
import { LocaleController } from '../../../utils/i18n'
import { mixinFocusRingOptions } from '../../focus-ring/focus-ring-options.mixin'
import type { MDCField } from '../../field/field'
import '../../field/field'
import '../../icon/icon'
import '../../icon-button/icon-button'
import {
    type FieldVariant,
    type FloatingLabelBehavior,
    type IMDCTextField,
    type TextFieldType,
} from '../text-field.interface'
import { TextFieldStyles } from '../text-field.style'

/**
 * Abstract base for `mdc-text-field`.
 *
 * Implements full form-association, constraint validation, standard input
 * properties, methods, and renders native `<input>` or `<textarea>` inside
 * `mdc-field` chrome.
 *
 * Mixin composition (abstract -> concrete):
 * - `mixinDelegatesAria`
 * - `mixinConstraintValidation`
 * - `mixinFormAssociated`
 * - `mixinElementInternals`
 * - `mixinFocusRingOptions`
 *
 * @version
 * Material Design 3
 *
 * @link
 * https://m3.material.io/components/text-fields/overview
 */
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

export abstract class BaseTextField extends composeMixin(
    mixinContextDefaults,
    mixinDelegatesAria,
    mixinConstraintValidation,
    mixinFormAssociated,
    mixinElementInternals,
    mixinFocusRingOptions,
    mixinSoftDisabled,
    mixinDisabledCursor,
)(LitElement) implements IMDCTextField {

    public static override styles = TextFieldStyles

    public static override shadowRootOptions: ShadowRootInit = {
        mode: 'open',
        delegatesFocus: true,
    }

    declare name: string
    declare disabled: boolean

    @property({ type: String, reflect: true })
    public variant: FieldVariant = 'filled'

    @property({ type: String })
    public value: string = ''

    @property({ type: String, reflect: true })
    public type: TextFieldType = 'text'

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

    @property({ type: Boolean, attribute: 'no-asterisk', reflect: true })
    public noAsterisk: boolean = false

    @property({ type: Boolean, attribute: 'readonly', reflect: true })
    public readOnly: boolean = false

    @property({ type: String })
    public min: string = ''

    @property({ type: String })
    public max: string = ''

    @property({ type: String })
    public step: string = ''

    @property({ type: String })
    public pattern: string = ''

    @property({ type: Number, attribute: 'minlength' })
    public minLength: number = -1

    @property({ type: Number, attribute: 'maxlength' })
    public maxLength: number = -1

    @property({ type: String })
    public autocomplete: string = ''

    @property({ type: Boolean, reflect: true })
    public override autofocus: boolean = false

    @property({ type: String, attribute: 'inputmode' })
    public override inputMode: string = ''

    @property({ type: Number })
    public rows: number = 2

    @property({ type: Number })
    public cols: number = 20

    @property({ type: Boolean, reflect: true })
    public clearable: boolean = false

    @property({ type: Boolean, reflect: true })
    public counter: boolean = false

    @property({ type: String, attribute: 'counter-text' })
    public counterText: string = ''

    @property({ type: String, attribute: 'floating-label-behavior' })
    public floatingLabelBehavior: FloatingLabelBehavior = 'auto'

    @property({ type: Boolean, attribute: 'align-end', reflect: true })
    public alignEnd: boolean = false

    @property({ type: Boolean, attribute: 'auto-validate' })
    public autoValidate: boolean = false

    @property({ type: Boolean, attribute: 'toggle-password', reflect: true })
    public togglePassword: boolean = false

    @property({ type: Boolean, reflect: true })
    public autosize: boolean = false

    @property({ type: Number, attribute: 'min-rows' })
    public minRows: number = 0

    @property({ type: Number, attribute: 'max-rows' })
    public maxRows: number = 0

    @property({ type: String })
    public locale: string = ''

    @property({ type: String, attribute: 'clear-label' })
    public clearLabel: string = ''

    @property({ type: String, attribute: 'show-password-label' })
    public showPasswordLabel: string = ''

    @property({ type: String, attribute: 'hide-password-label' })
    public hidePasswordLabel: string = ''

    @state()
    protected focused: boolean = false

    @state()
    protected nativeError: boolean = false

    @state()
    protected passwordVisible: boolean = false

    protected readonly localeController = new LocaleController(this, {
        getExplicitLocale: () => this.locale,
    })

    @query('.input')
    protected readonly inputElement!: HTMLInputElement | HTMLTextAreaElement | null

    @query('.field')
    protected readonly fieldElement!: MDCField | null

    public override get focusRingControl(): HTMLElement | null {
        return this.inputElement ?? null
    }

    public override focus(options?: FocusOptions): void {
        this.inputElement?.focus(options)
    }

    public override blur(): void {
        this.inputElement?.blur()
    }

    public select(): void {
        this.inputElement?.select()
    }

    public setSelectionRange(
        start: number,
        end: number,
        direction?: 'forward' | 'backward' | 'none',
    ): void {
        this.inputElement?.setSelectionRange(start, end, direction)
    }

    public setRangeText(
        replacement: string,
        start?: number,
        end?: number,
        selectionMode?: 'select' | 'start' | 'end' | 'preserve',
    ): void {
        if (!this.inputElement) return
        if (start !== undefined && end !== undefined && selectionMode !== undefined) {
            this.inputElement.setRangeText(replacement, start, end, selectionMode)
        } else if (start !== undefined && end !== undefined) {
            this.inputElement.setRangeText(replacement, start, end)
        } else {
            this.inputElement.setRangeText(replacement)
        }
        this.value = this.inputElement.value
    }

    public stepUp(n?: number): void {
        if (this.inputElement instanceof HTMLInputElement) {
            this.inputElement.stepUp(n)
            this.value = this.inputElement.value
        }
    }

    public stepDown(n?: number): void {
        if (this.inputElement instanceof HTMLInputElement) {
            this.inputElement.stepDown(n)
            this.value = this.inputElement.value
        }
    }

    public showPicker(): void {
        if (this.inputElement instanceof HTMLInputElement && 'showPicker' in this.inputElement) {
            (this.inputElement as HTMLInputElement).showPicker()
        }
    }

    public reset(): void {
        this.value = this.getAttribute('value') ?? ''
        this.nativeError = false
        this.passwordVisible = false
    }

    public get selectionStart(): number | null {
        return this.inputElement?.selectionStart ?? null
    }
    public set selectionStart(value: number | null) {
        if (this.inputElement) {
            this.inputElement.selectionStart = value
        }
    }

    public get selectionEnd(): number | null {
        return this.inputElement?.selectionEnd ?? null
    }
    public set selectionEnd(value: number | null) {
        if (this.inputElement) {
            this.inputElement.selectionEnd = value
        }
    }

    public get selectionDirection(): 'forward' | 'backward' | 'none' | null {
        return (this.inputElement?.selectionDirection as 'forward' | 'backward' | 'none') ?? null
    }
    public set selectionDirection(value: 'forward' | 'backward' | 'none' | null) {
        if (this.inputElement && value) {
            this.inputElement.selectionDirection = value
        }
    }

    public get valueAsNumber(): number {
        if (this.inputElement instanceof HTMLInputElement) {
            return this.inputElement.valueAsNumber
        }
        return Number(this.value)
    }
    public set valueAsNumber(value: number) {
        if (this.inputElement instanceof HTMLInputElement) {
            this.inputElement.valueAsNumber = value
            this.value = this.inputElement.value
        }
    }

    public get valueAsDate(): Date | null {
        if (this.inputElement instanceof HTMLInputElement) {
            return this.inputElement.valueAsDate
        }
        return null
    }
    public set valueAsDate(value: Date | null) {
        if (this.inputElement instanceof HTMLInputElement) {
            this.inputElement.valueAsDate = value
            this.value = this.inputElement.value
        }
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        if (this.hasAttribute('value') && !this.value) {
            this.value = this.getAttribute('value') ?? ''
        }
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        if (changedProperties.has('type') && this.type !== 'password' && this.passwordVisible) {
            this.passwordVisible = false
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

    // ── Form Association ────────────────────────────────────────────────────

    public override [GetFormValue](): string | null {
        return this.value
    }

    public override [GetFormState](): string {
        return this.value
    }

    public override formResetCallback(): void {
        this.reset()
    }

    public override formStateRestoreCallback(state: string): void {
        this.value = state
    }

    public override formDisabledCallback(disabled: boolean): void {
        this.disabled = disabled
    }

    // ── Constraint Validation ───────────────────────────────────────────────

    public override [CreateValidator](): TextFieldValidator {
        return new TextFieldValidator(() => ({
            state: this.getValidationState(),
            renderedControl: this.inputElement,
        }))
    }

    public override [GetValidityAnchor](): HTMLElement | null {
        return this.inputElement
    }

    private getValidationState(): InputState | TextAreaState {
        if (this.type === 'textarea') {
            return {
                type: 'textarea',
                value: this.value ?? '',
                required: this.required ?? false,
                minLength: this.minLength ?? -1,
                maxLength: this.maxLength ?? -1,
            }
        }

        return {
            type: this.type ?? 'text',
            value: this.value ?? '',
            required: this.required ?? false,
            pattern: this.pattern ?? '',
            min: this.min ?? '',
            max: this.max ?? '',
            step: this.step ?? '',
            minLength: this.minLength ?? -1,
            maxLength: this.maxLength ?? -1,
        }
    }

    // ── Computed Helpers ───────────────────────────────────────────────────

    public isPopulated(): boolean {
        return this.value.length > 0 || (this.inputElement?.value?.length ?? 0) > 0
    }

    public isInvalid(): boolean {
        return this.error || this.nativeError || (this.autoValidate && !this.validity.valid)
    }

    public getErrorText(): string {
        if (this.errorText) return this.errorText
        if (!this.validity.valid) return this.validationMessage
        return ''
    }

    public getComputedCounterText(): string {
        if (this.counterText) return this.counterText
        if (this.counter && this.maxLength > 0) {
            return `${this.value.length} / ${this.maxLength}`
        }
        if (this.counter) {
            return `${this.value.length}`
        }
        return ''
    }

    protected getResolvedClearLabel(): string {
        return this.localeController.message(
            'textField',
            'clear',
            'common',
            'clear',
            this.clearLabel || undefined,
        )
    }

    protected getResolvedPasswordToggleLabel(): string {
        return this.passwordVisible
            ? this.localeController.message(
                'textField',
                'hidePassword',
                undefined,
                undefined,
                this.hidePasswordLabel || undefined,
            )
            : this.localeController.message(
                'textField',
                'showPassword',
                undefined,
                undefined,
                this.showPasswordLabel || undefined,
            )
    }

    // ── Render ─────────────────────────────────────────────────────────────

    protected override render(): TemplateResult {
        const showPasswordToggle = this.type === 'password' && this.togglePassword
        return html`
            <mdc-field
                class="field"
                part="field"
                exportparts="container: field-container, background: field-background, outline: field-outline, indicator: field-indicator, leading-icon, content: field-content, prefix, input: field-input, suffix, trailing-icon, label, supporting-wrapper: field-supporting-wrapper, supporting-text, counter, focus-ring"
                .variant=${this.variant}
                .label=${this.label}
                .supportingText=${this.supportingText}
                .errorText=${this.getErrorText()}
                .prefixText=${this.prefixText}
                .suffixText=${this.suffixText}
                .counterText=${this.getComputedCounterText()}
                .disabled=${this.disabled}
                .softDisabled=${this.softDisabled}
                .disabledCursor=${this.disabledCursor}
                .required=${this.required}
                .noAsterisk=${this.noAsterisk}
                .populated=${this.isPopulated()}
                .focused=${this.focused}
                .invalid=${this.isInvalid()}
                .floatingLabelBehavior=${this.floatingLabelBehavior}
                .alignEnd=${this.alignEnd}
                .multiline=${this.type === 'textarea'}
                .resizable=${this.type === 'textarea' && !this.autosize}
            >
                <slot name="leading-icon" slot="leading-icon"></slot>
                <slot name="prefix" slot="prefix"></slot>

                ${this.renderInputOrTextarea()}

                ${this.clearable && this.value.length > 0 && !this.isDisabledOrSoftDisabled && !this.readOnly ? html`
                    <span class="clear-button-wrapper" slot="trailing-icon">
                        <button
                            type="button"
                            class="clear-button"
                            part="clear-button"
                            aria-label=${this.getResolvedClearLabel()}
                            tabindex="-1"
                            @click=${this.handleClearClick}
                        >
                            <svg class="clear-icon" viewBox="0 0 24 24">
                                <path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                            </svg>
                        </button>
                    </span>
                ` : nothing}

                ${showPasswordToggle ? html`
                    <span class="password-toggle-wrapper" slot="trailing-icon">
                        <mdc-icon-button
                            class="password-toggle"
                            part="password-toggle"
                            exportparts="container: password-toggle-container"
                            variant="standard"
                            size="small"
                            ?disabled=${this.disabled}
                            .softDisabled=${this.softDisabled}
                            .disabledCursor=${this.disabledCursor}
                            aria-label=${this.getResolvedPasswordToggleLabel()}
                            aria-pressed=${this.passwordVisible ? 'true' : 'false'}
                            @click=${this.handlePasswordToggleClick}
                        >
                            <mdc-icon>${this.passwordVisible ? 'visibility_off' : 'visibility'}</mdc-icon>
                        </mdc-icon-button>
                    </span>
                ` : nothing}

                <slot name="trailing-icon" slot="trailing-icon"></slot>
                <slot name="supporting-text" slot="supporting-text"></slot>
                <slot name="counter" slot="counter"></slot>
            </mdc-field>
        `
    }

    protected get shouldHidePlaceholder(): boolean {
        return this.label.length > 0
            && this.floatingLabelBehavior === 'auto'
            && !this.focused
            && !this.isPopulated()
    }

    protected renderInputOrTextarea(): TemplateResult {
        const { ariaInvalid, ariaLabel, ariaAutoComplete } = this
        const inputClass = this.shouldHidePlaceholder ? 'input hide-placeholder' : 'input'

        if (this.type === 'textarea') {
            const effectiveMinRows = this.minRows > 0 ? this.minRows : Math.max(1, this.rows)
            const textareaStyle = this.autosize
                ? {
                      'min-height': `calc(${effectiveMinRows} * var(--_input-text-leading))`,
                      ...(this.maxRows > 0 ? { 'max-height': `calc(${this.maxRows} * var(--_input-text-leading))` } : {}),
                  }
                : {}
            const textareaClass = this.autosize ? `${inputClass} autosize` : inputClass

            return html`
                <textarea
                    id="input"
                    class=${textareaClass}
                    part="input"
                    style=${styleMap(textareaStyle)}
                    .value=${live(this.value)}
                    ?disabled=${this.disabled}
                    ?required=${this.required}
                    ?readonly=${this.readOnly || this.softDisabled}
                    placeholder=${this.placeholder || nothing}
                    minlength=${this.minLength > -1 ? this.minLength : nothing}
                    maxlength=${this.maxLength > -1 ? this.maxLength : nothing}
                    autocomplete=${this.autocomplete || nothing}
                    inputmode=${this.inputMode || nothing}
                    rows=${this.autosize ? effectiveMinRows : this.rows}
                    cols=${this.cols}
                    aria-disabled=${this.softDisabled ? 'true' : nothing}
                    aria-label=${ariaLabel || this.label || nothing}
                    aria-invalid=${ariaInvalid || (this.isInvalid() ? 'true' : nothing)}
                    @input=${this.handleInput}
                    @change=${this.handleChange}
                    @keydown=${this.handleKeyDown}
                    @focus=${this.handleFocus}
                    @blur=${this.handleBlur}
                    @select=${this.handleSelect}
                ></textarea>
            `
        }

        const effectiveType = this.type === 'password' && this.passwordVisible ? 'text' : this.type

        return html`
            <input
                id="input"
                class=${inputClass}
                part="input"
                type=${effectiveType}
                .value=${live(this.value)}
                ?disabled=${this.disabled}
                ?required=${this.required}
                ?readonly=${this.readOnly || this.softDisabled}
                placeholder=${this.placeholder || nothing}
                min=${this.min || nothing}
                max=${this.max || nothing}
                step=${this.step || nothing}
                pattern=${this.pattern || nothing}
                minlength=${this.minLength > -1 ? this.minLength : nothing}
                maxlength=${this.maxLength > -1 ? this.maxLength : nothing}
                autocomplete=${this.autocomplete || nothing}
                ?autofocus=${this.autofocus}
                inputmode=${this.inputMode || nothing}
                aria-disabled=${this.softDisabled ? 'true' : nothing}
                aria-label=${ariaLabel || this.label || nothing}
                aria-invalid=${ariaInvalid || (this.isInvalid() ? 'true' : nothing)}
                aria-autocomplete=${ariaAutoComplete || nothing}
                @input=${this.handleInput}
                @change=${this.handleChange}
                @keydown=${this.handleKeyDown}
                @focus=${this.handleFocus}
                @blur=${this.handleBlur}
                @select=${this.handleSelect}
            />
        `
    }

    // ── Event Handlers ─────────────────────────────────────────────────────

    protected handleKeyDown(event: KeyboardEvent): void {
        if (!this.isDisabledOrSoftDisabled) return
        if (!NavigationKeys.has(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
            event.preventDefault()
        }
    }

    protected handleInput(event: Event): void {
        const target = event.target as HTMLInputElement | HTMLTextAreaElement
        if (this.isDisabledOrSoftDisabled) {
            event.preventDefault()
            event.stopPropagation()
            target.value = this.value
            return
        }
        this.value = target.value
        this.nativeError = !this.checkValidity()
    }

    protected handleChange(event: Event): void {
        if (this.isDisabledOrSoftDisabled) {
            event.stopPropagation()
            return
        }
        const target = event.target as HTMLInputElement | HTMLTextAreaElement
        this.value = target.value
        this.nativeError = !this.checkValidity()
        redispatchEvent(this, event)
    }

    protected handleFocus(): void {
        this.focused = true
    }

    protected handleBlur(): void {
        this.focused = false
        if (this.autoValidate) {
            this.nativeError = !this.reportValidity()
        }
    }

    protected handleSelect(event: Event): void {
        redispatchEvent(this, event)
    }

    protected handleClearClick(event: MouseEvent): void {
        if (this.isDisabledOrSoftDisabled) {
            event.preventDefault()
            event.stopPropagation()
            return
        }
        event.preventDefault()
        event.stopPropagation()
        this.value = ''
        this.nativeError = false
        this.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        this.dispatchEvent(new Event('change', { bubbles: true }))
        this.focus()
    }

    protected handlePasswordToggleClick(event: MouseEvent): void {
        if (this.isDisabledOrSoftDisabled) {
            event.preventDefault()
            event.stopPropagation()
            return
        }
        event.preventDefault()
        event.stopPropagation()
        this.passwordVisible = !this.passwordVisible
    }
}
