/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Headless OTP input base class. Uses a single transparent native input
 * overlay for WebOTP, autofill, paste, selection, and form validation while
 * projecting per-slot state onto developer-provided slotted UI.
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
import type {
    IMDCOtpInput,
    IMDCOtpInputCompleteDetail,
    IMDCOtpInputStateDetail,
    IOtpSlotState,
} from '../otp-input.interface'
import {
    compileOtpPattern,
    computeOtpSlots,
    isOtpComplete,
    resolveOtpSelection,
    resolveSlotIndexFromPoint,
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

    @property({ type: String })
    public value: string = ''

    @property({ type: Number })
    public length: number = 6

    @property({ type: Boolean })
    public numeric: boolean = true

    @property({ type: String })
    public pattern: string = ''

    @property({ type: String, attribute: 'inputmode' })
    public override inputMode: string = ''

    @property({ type: Boolean, reflect: true })
    public masked: boolean = false

    @property({ type: String, attribute: 'mask-char' })
    public maskChar: string = '•'

    @property({ type: Boolean, reflect: true })
    public error: boolean = false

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
    protected selectionStart: number = 0

    @state()
    protected selectionEnd: number = 0

    @state()
    protected nativeError: boolean = false

    protected readonly localeController = new LocaleController(this, {
        getExplicitLocale: () => this.locale,
    })

    @query('.input')
    protected readonly inputElement!: HTMLInputElement | null

    @query('slot')
    protected readonly defaultSlotElement!: HTMLSlotElement | null

    private slotElements: HTMLElement[] = []
    private cachedSlots: readonly IOtpSlotState[] = []
    private lastEmittedStateKey = ''

    public static override shadowRootOptions: ShadowRootInit = {
        mode: 'open',
        delegatesFocus: true,
    }

    public get isComplete(): boolean {
        return isOtpComplete(this.length)(this.value ?? '')
    }

    public get activeIndex(): number {
        if (!this.focused) return -1
        return resolveOtpSelection(this.length)(
            this.value ?? '',
            this.selectionStart,
            this.selectionEnd,
        ).activeIndex
    }

    public get slots(): readonly IOtpSlotState[] {
        return this.cachedSlots
    }

    public override focus(options?: FocusOptions): void {
        this.inputElement?.focus(options)
    }

    public override blur(): void {
        this.inputElement?.blur()
    }

    public select(): void {
        const input = this.inputElement
        if (!input) return
        input.focus()
        input.select()
        this.syncSelectionFromInput(input)
    }

    public reset(): void {
        this.value = this.getAttribute('value') ?? ''
        const caret = this.value.length
        this.selectionStart = caret
        this.selectionEnd = caret
        this.nativeError = false
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        if (this.hasAttribute('value') && !this.value) {
            this.value = this.getAttribute('value') ?? ''
        }
        document.addEventListener('selectionchange', this.handleDocumentSelectionChange)
    }

    public override disconnectedCallback(): void {
        document.removeEventListener('selectionchange', this.handleDocumentSelectionChange)
        super.disconnectedCallback()
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        if (!Number.isInteger(this.length) || this.length <= 0) {
            throw new Error('length must be a positive integer')
        }
        if (!this.maskChar) {
            throw new Error('maskChar must be a non-empty string')
        }
        compileOtpPattern(this.pattern)

        if (
            changedProperties.has('value') ||
            changedProperties.has('length') ||
            changedProperties.has('numeric') ||
            changedProperties.has('pattern')
        ) {
            const sanitized = sanitizeOtpValue({
                length: this.length,
                numeric: this.numeric,
                pattern: this.pattern,
            })(this.value ?? '')
            if (sanitized !== this.value) {
                this.value = sanitized
            }
            const selection = resolveOtpSelection(this.length)(
                sanitized,
                changedProperties.has('value') && !this.focused ? sanitized.length : this.selectionStart,
                changedProperties.has('value') && !this.focused ? sanitized.length : this.selectionEnd,
            )
            this.selectionStart = selection.selectionStart
            this.selectionEnd = selection.selectionEnd
        }

        this.cachedSlots = computeOtpSlots({
            length: this.length,
            focused: this.focused,
            editable: !this.disabled && !this.softDisabled && !this.readOnly,
            masked: this.masked,
            maskChar: this.maskChar,
            selectionStart: this.selectionStart,
            selectionEnd: this.selectionEnd,
        })(this.value ?? '')
    }

    protected override update(changedProperties: PropertyValues<this>): void {
        if (changedProperties.has('value') && this.inputElement) {
            if (this.inputElement.value !== this.value) {
                this.inputElement.value = this.value
            }
        }
        super.update(changedProperties)
    }

    protected override updated(changedProperties: PropertyValues<this>): void {
        super.updated(changedProperties)
        this.collectSlotElements()
        this.syncHostStateAttributes()
        this.projectSlotsToLightDom()
        this.emitStateChangeIfNeeded()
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

    protected getInstructionText(): string {
        return this.localeController.format('otpInput', 'instruction', {
            count: this.length,
        })
    }

    protected override render(): TemplateResult {
        return html`
            <span class="container" part="container">
                <slot @slotchange=${this.handleSlotChange}></slot>
                ${this.renderInput()}
            </span>
        `
    }

    protected renderInput(): TemplateResult {
        const { ariaInvalid, ariaLabel } = this
        const resolvedInputMode = this.inputMode || (this.numeric ? 'numeric' : 'text')
        return html`
            <input
                id="input"
                class="input"
                part="input"
                type=${this.masked ? 'password' : 'text'}
                inputmode=${resolvedInputMode}
                .value=${live(this.value ?? '')}
                maxlength=${this.length}
                autocomplete=${this.autocomplete || nothing}
                ?disabled=${this.disabled}
                ?required=${this.required}
                ?readonly=${this.readOnly || this.softDisabled}
                aria-description=${this.getInstructionText()}
                aria-disabled=${this.softDisabled ? 'true' : nothing}
                aria-label=${ariaLabel || nothing}
                aria-invalid=${ariaInvalid || (this.isInvalid() ? 'true' : nothing)}
                @input=${this.handleInput}
                @change=${this.handleChange}
                @focus=${this.handleFocus}
                @blur=${this.handleBlur}
                @keyup=${this.handleCaretEvent}
                @select=${this.handleCaretEvent}
                @click=${this.handleCaretEvent}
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
            pattern: this.pattern,
        }
    }

    private handleSlotChange(): void {
        this.collectSlotElements()
        this.projectSlotsToLightDom()
    }

    private collectSlotElements(): void {
        const slotEl = this.defaultSlotElement
        const assigned = slotEl
            ? slotEl.assignedElements({ flatten: true })
            : Array.from(this.children)

        const collected: HTMLElement[] = []
        for (const node of assigned) {
            if (!(node instanceof HTMLElement)) continue
            if (node.hasAttribute('data-otp-slot')) {
                collected.push(node)
            }
            const nested = node.querySelectorAll<HTMLElement>('[data-otp-slot]')
            for (const item of nested) {
                collected.push(item)
            }
        }
        this.slotElements = collected
    }

    private syncHostStateAttributes(): void {
        const invalid = this.isInvalid()
        const complete = this.isComplete
        this.toggleAttribute('data-focused', this.focused)
        this.toggleAttribute('data-invalid', invalid)
        this.toggleAttribute('data-complete', complete)
    }

    private projectSlotsToLightDom(): void {
        const invalid = this.isInvalid()
        const disabled = this.disabled || this.softDisabled
        const readOnly = this.readOnly
        const slots = this.cachedSlots

        for (let i = 0; i < this.slotElements.length; i++) {
            const el = this.slotElements[i]
            const state = slots[i]
            if (!el.hasAttribute('aria-hidden')) {
                el.setAttribute('aria-hidden', 'true')
            }
            el.setAttribute('data-index', String(i))
            if (!state) {
                el.removeAttribute('data-char')
                el.removeAttribute('data-filled')
                el.removeAttribute('data-active')
                el.removeAttribute('data-caret')
                el.removeAttribute('data-selected')
                el.removeAttribute('data-focused')
                el.removeAttribute('data-invalid')
                el.removeAttribute('data-disabled')
                el.removeAttribute('data-readonly')
                continue
            }

            el.setAttribute('data-char', state.displayChar)
            el.toggleAttribute('data-filled', state.isFilled)
            el.toggleAttribute('data-active', state.isActive)
            el.toggleAttribute('data-caret', state.hasFakeCaret)
            el.toggleAttribute('data-selected', state.isSelected)
            el.toggleAttribute('data-focused', this.focused)
            el.toggleAttribute('data-invalid', invalid)
            el.toggleAttribute('data-disabled', disabled)
            el.toggleAttribute('data-readonly', readOnly)

            if (!el.hasAttribute('data-otp-manual')) {
                const charTarget = el.querySelector<HTMLElement>('[data-otp-char]')
                if (charTarget) {
                    if (charTarget.textContent !== state.displayChar) {
                        charTarget.textContent = state.displayChar
                    }
                } else if (el.children.length === 0) {
                    if (el.textContent !== state.displayChar) {
                        el.textContent = state.displayChar
                    }
                }
            }
        }
    }

    private emitStateChangeIfNeeded(): void {
        const invalid = this.isInvalid()
        const activeIndex = this.activeIndex
        const stateKey = [
            this.value,
            this.focused ? '1' : '0',
            invalid ? '1' : '0',
            this.masked ? '1' : '0',
            this.maskChar,
            this.disabled ? '1' : '0',
            this.softDisabled ? '1' : '0',
            this.readOnly ? '1' : '0',
            String(this.length),
            String(this.selectionStart),
            String(this.selectionEnd),
            String(activeIndex),
        ].join('|')

        if (stateKey === this.lastEmittedStateKey) return
        this.lastEmittedStateKey = stateKey

        const detail: IMDCOtpInputStateDetail = {
            value: this.value ?? '',
            isComplete: this.isComplete,
            isFocused: this.focused,
            isInvalid: invalid,
            activeIndex,
            selectionStart: this.selectionStart,
            selectionEnd: this.selectionEnd,
            slots: this.cachedSlots,
        }
        this.dispatchEvent(
            new CustomEvent<IMDCOtpInputStateDetail>('otp-state-change', {
                detail,
                bubbles: false,
                composed: false,
            }),
        )
    }

    private syncSelectionFromInput(input: HTMLInputElement): void {
        const selection = resolveOtpSelection(this.length)(
            this.value ?? '',
            input.selectionStart,
            input.selectionEnd,
        )
        this.selectionStart = selection.selectionStart
        this.selectionEnd = selection.selectionEnd
    }

    private handleInput(event: Event): void {
        const target = event.target as HTMLInputElement
        if (this.isDisabledOrSoftDisabled || this.readOnly) {
            event.preventDefault()
            event.stopPropagation()
            target.value = this.value
            return
        }

        const prevValue = this.value ?? ''
        const nextValue = sanitizeOtpValue({
            length: this.length,
            numeric: this.numeric,
            pattern: this.pattern,
        })(target.value)

        if (target.value !== nextValue) {
            const rawCaret = target.selectionStart ?? nextValue.length
            target.value = nextValue
            const clampedCaret = Math.max(0, Math.min(nextValue.length, rawCaret))
            target.setSelectionRange(clampedCaret, clampedCaret)
        }

        const selection = resolveOtpSelection(this.length)(
            nextValue,
            target.selectionStart,
            target.selectionEnd,
        )
        this.selectionStart = selection.selectionStart
        this.selectionEnd = selection.selectionEnd
        this.value = nextValue
        this.nativeError = !this.checkValidity()

        if (nextValue.length === this.length && nextValue !== prevValue) {
            this.dispatchEvent(
                new CustomEvent<IMDCOtpInputCompleteDetail>('complete', {
                    detail: { value: nextValue },
                    bubbles: true,
                    composed: true,
                }),
            )
        }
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
        if (this.inputElement) {
            this.syncSelectionFromInput(this.inputElement)
        }
    }

    private handleBlur(): void {
        this.focused = false
        this.nativeError = !this.checkValidity()
    }

    private handleCaretEvent(event: Event): void {
        const target = event.target as HTMLInputElement
        this.syncSelectionFromInput(target)
    }

    private readonly handleDocumentSelectionChange = (): void => {
        if (!this.focused || !this.inputElement) return
        if (this.shadowRoot?.activeElement !== this.inputElement) return
        this.syncSelectionFromInput(this.inputElement)
    }

    private handlePointerDown(event: PointerEvent): void {
        if (this.isDisabledOrSoftDisabled) return
        const input = event.target as HTMLInputElement
        this.collectSlotElements()

        let rawIndex: number | null = null
        if (this.slotElements.length > 0) {
            const rects = this.slotElements
                .slice(0, this.length)
                .map((el) => el.getBoundingClientRect())
            const hasMeasuredRect = rects.some((rect) => rect.width > 0 && rect.height > 0)
            if (hasMeasuredRect) {
                rawIndex = resolveSlotIndexFromPoint(rects, {
                    x: event.clientX,
                    y: event.clientY,
                })
            }
        }

        if (rawIndex === null) {
            const rect = input.getBoundingClientRect()
            if (rect.width === 0) return
            const isRtl =
                typeof getComputedStyle === 'function' &&
                getComputedStyle(this).direction === 'rtl'
            const fraction = isRtl
                ? (rect.right - event.clientX) / rect.width
                : (event.clientX - rect.left) / rect.width
            rawIndex = Math.max(0, Math.min(this.length - 1, Math.floor(fraction * this.length)))
        }

        event.preventDefault()
        this.focus()
        const clampedCaret = Math.min((this.value ?? '').length, rawIndex)
        input.setSelectionRange(clampedCaret, clampedCaret)
        this.selectionStart = clampedCaret
        this.selectionEnd = clampedCaret
    }
}
