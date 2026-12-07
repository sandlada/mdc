/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { PropertyValues } from 'lit'
import { html, isServer, LitElement, nothing } from 'lit'
import { property, query } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { styleMap } from 'lit/directives/style-map.js'
import { announce } from '../../../utils/aria'
import { mixinDisabledCursor, mixinSoftDisabled } from '../../../utils/behaviors'
import { composeMixin } from '../../../utils/compose-mixin'
import { getDayPeriods, is24HourLocale, LocaleController } from '../../../utils/i18n'
import { mixinElevationOptions } from '../../elevation/elevation-options.mixin'
import type {
    DayPeriod,
    ITimeOfDay,
    TimePickerOrientation,
    TimePickerVariant,
    TimeSelection,
    TimeValidationErrorReason,
} from '../time-picker.interface'
import { DialInteractionController, type IDialInteractionHost } from './dial-interaction-controller'
import { TimeStateController, type ITimeStateHost } from './time-state-controller'
import {
    angleForHour,
    angleForMinute,
    assertTimeOfDay,
    Hours12,
    hourOfPeriod,
    InnerHours24,
    OuterHours24,
    pad2,
    parseTimeValue,
    periodOf,
    positionOnDial,
    withHourOfPeriod,
} from './time-utils'
import '../../button/index'
import '../../icon-button/index'
import '../../ripple/index'

const KeyboardIcon = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 5H4c-1.1 0-1.99.9-1.99 2L2 17c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm-9 3h2v2h-2V8zm0 3h2v2h-2v-2zM8 8h2v2H8V8zm0 3h2v2H8v-2zm-1 2H5v-2h2v2zm0-3H5V8h2v2zm9 7H8v-2h8v2zm0-4h-2v-2h2v2zm0-3h-2V8h2v2zm3 3h-2v-2h2v2zm0-3h-2V8h2v2z"/></svg>`
const ClockIcon = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/></svg>`

export abstract class BaseTimePicker extends composeMixin(
    mixinElevationOptions,
    mixinSoftDisabled,
    mixinDisabledCursor,
)(LitElement) implements ITimeStateHost, IDialInteractionHost {
    public static readonly formAssociated = true

    @property({ type: String, reflect: true })
    public variant: TimePickerVariant = 'dial'

    @property({ type: String, reflect: true })
    public orientation: TimePickerOrientation = 'vertical'

    @property({ type: Boolean, reflect: true })
    public open = false

    @property({ type: Boolean })
    public quick = false

    @property({ type: String })
    public locale = ''

    @property({ type: Number })
    public hour = 12

    @property({ type: Number })
    public minute = 0

    @property({ type: String })
    public selection: TimeSelection = 'hour'

    @property({ type: String })
    public period: DayPeriod = 'am'

    @property({ type: Boolean, attribute: 'show-mode-toggle' })
    public showModeToggle = true

    @property({ type: Boolean, attribute: 'auto-switch-to-minute' })
    public autoSwitchToMinute = true

    @property({ type: Boolean, reflect: true })
    public override disabled = false

    @property({ type: String, reflect: true })
    public name = ''

    @property({ type: Boolean, attribute: 'no-focus-trap', reflect: true })
    public noFocusTrap = false

    @query('dialog')
    protected declare readonly dialog: HTMLDialogElement | null

    @query('.dial')
    protected declare readonly dial: HTMLElement | null

    protected readonly localeController = new LocaleController(this, {
        onChange: () => {
            this.stateController.syncTexts()
        },
    })

    protected readonly stateController = new TimeStateController(this)
    protected readonly dialController = new DialInteractionController(this)

    private _headline?: string
    private _confirmLabel?: string
    private _dismissLabel?: string
    private _is24Hour?: boolean
    private isSyncing24HourAttr = false
    private formInternals: ElementInternals | null = null

    @property({
        type: String,
        converter: { fromAttribute: (v: string | null) => (v === null ? undefined : v) },
    })
    public get headline(): string {
        if (this._headline !== undefined) return this._headline
        return this.variant === 'input'
            ? this.localeController.message('timePicker', 'inputHeadline')
            : this.localeController.message('timePicker', 'headline')
    }
    public set headline(value: string | undefined) {
        const old = this._headline
        this._headline = value
        this.requestUpdate('headline', old)
    }

    @property({
        type: String,
        attribute: 'confirm-label',
        converter: { fromAttribute: (v: string | null) => (v === null ? undefined : v) },
    })
    public get confirmLabel(): string {
        return this._confirmLabel ?? this.localeController.message('common', 'ok')
    }
    public set confirmLabel(value: string | undefined) {
        const old = this._confirmLabel
        this._confirmLabel = value
        this.requestUpdate('confirmLabel', old)
    }

    @property({
        type: String,
        attribute: 'dismiss-label',
        converter: { fromAttribute: (v: string | null) => (v === null ? undefined : v) },
    })
    public get dismissLabel(): string {
        return this._dismissLabel ?? this.localeController.message('common', 'cancel')
    }
    public set dismissLabel(value: string | undefined) {
        const old = this._dismissLabel
        this._dismissLabel = value
        this.requestUpdate('dismissLabel', old)
    }

    @property({
        type: Boolean,
        attribute: 'is-24-hour',
        converter: { fromAttribute: (v: string | null) => (v === null ? undefined : v !== 'false') },
    })
    public get is24Hour(): boolean {
        return this._is24Hour ?? is24HourLocale(this.effectiveLocale)
    }
    public set is24Hour(value: boolean | undefined) {
        const old = this._is24Hour
        this._is24Hour = value
        this.requestUpdate('is24Hour', old)
    }

    public get value(): string {
        return this.stateController.serializeFormValue({ hour: this.hour, minute: this.minute })
    }
    public set value(raw: string) {
        const parsed = parseTimeValue(raw)
        this.setTime(parsed.hour, parsed.minute)
    }

    public get errorText(): string {
        return this.stateController.errorText
    }

    public get pendingTime(): ITimeOfDay {
        return { hour: this.stateController.pendingHour, minute: this.stateController.pendingMinute }
    }

    protected get effectiveLocale(): string {
        return this.localeController.locale
    }

    public getDialElement(): HTMLElement | null {
        return this.dial
    }

    public formatValidationError(reason: TimeValidationErrorReason): string {
        return reason === 'invalid-hour'
            ? this.localeController.message('timePicker', 'invalidHourError')
            : this.localeController.message('timePicker', 'invalidMinuteError')
    }

    public onDialTimeChange(time: ITimeOfDay): void {
        this.stateController.setPendingTime(time)
        this.dispatchEvent(new CustomEvent('time-change', { detail: { hour: time.hour, minute: time.minute }, bubbles: true, composed: true }))
    }

    public onDialAutoAdvance(): void {
        this.setSelection('minute')
    }

    public setTime(hour: number, minute: number): void {
        const validated = assertTimeOfDay({ hour, minute })
        this.hour = validated.hour
        this.minute = validated.minute
        this.stateController.setPendingTime(validated)
        this.syncFormValue()
    }

    protected ensureFormInternals(): ElementInternals | null {
        if (isServer) return null
        if (this.formInternals) return this.formInternals
        try {
            this.formInternals = this.attachInternals()
        } catch {
            this.formInternals = null
        }
        return this.formInternals
    }

    protected getSubmitValue(): string {
        return this.stateController.serializeFormValue({ hour: this.hour, minute: this.minute })
    }

    protected syncFormValue(): void {
        const internals = this.ensureFormInternals()
        if (!internals) return
        internals.setFormValue(this.getSubmitValue())
        internals.setValidity({})
    }

    public formResetCallback(): void {
        this.setTime(12, 0)
    }

    public formStateRestoreCallback(state: string | File | FormData | null): void {
        if (typeof state !== 'string') return
        const restored = this.stateController.restoreFormState(state)
        if (!restored) return
        this.hour = restored.hour
        this.minute = restored.minute
        this.syncFormValue()
    }

    public override attributeChangedCallback(name: string, old: string | null, value: string | null): void {
        if (name === 'is-24-hour' && this.isSyncing24HourAttr) {
            return
        }
        super.attributeChangedCallback(name, old, value)
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        this.stateController.initialize({ hour: this.hour, minute: this.minute })
        this.syncFormValue()
    }

    protected override willUpdate(changed: PropertyValues): void {
        super.willUpdate(changed)
        if (changed.has('hour') || changed.has('minute')) {
            this.stateController.initialize({ hour: this.hour, minute: this.minute })
        }
        if (changed.has('locale') || changed.has('is24Hour')) {
            this.stateController.syncTexts()
        }
    }

    protected override updated(changed: PropertyValues): void {
        super.updated(changed)
        if (changed.has('hour') || changed.has('minute')) this.syncFormValue()
        const resolved24Hour = this.is24Hour
        if (!isServer && this.hasAttribute('is-24-hour') !== resolved24Hour) {
            this.isSyncing24HourAttr = true
            try {
                this.toggleAttribute('is-24-hour', resolved24Hour)
            } finally {
                this.isSyncing24HourAttr = false
            }
        }
    }

    protected getRenderClasses(): Record<string, boolean> {
        return {
            'container': true,
            'disabled': this.disabled,
            'soft-disabled': this.softDisabled,
        }
    }

    public async show(): Promise<void> {
        if (this.open || this.isDisabledOrSoftDisabled) return
        const event = new CustomEvent('open', { cancelable: true, bubbles: true, composed: true })
        this.dispatchEvent(event)
        if (event.defaultPrevented) return
        this.open = true
        this.stateController.syncTexts()
        await this.updateComplete
        if (this.dialog && !this.dialog.open) this.dialog.showModal()
        this.dispatchEvent(new CustomEvent('opened', { bubbles: true, composed: true }))
    }

    public async close(returnValue?: string): Promise<void> {
        if (!this.open) return
        const event = new CustomEvent('close', { cancelable: true, bubbles: true, composed: true })
        this.dispatchEvent(event)
        if (event.defaultPrevented) return
        if (this.dialog?.open) {
            if (returnValue !== undefined) this.dialog.returnValue = returnValue
            this.dialog.close(returnValue)
        }
        this.open = false
        await this.updateComplete
        this.dispatchEvent(new CustomEvent('closed', { bubbles: true, composed: true }))
    }

    public async confirm(): Promise<void> {
        if (this.isDisabledOrSoftDisabled) throw new Error('Time picker is disabled')
        if (this.variant === 'input') this.stateController.commitInputsOrThrow()
        const { hour, minute } = this.pendingTime
        this.hour = hour
        this.minute = minute
        this.syncFormValue()
        this.dispatchEvent(new CustomEvent('time-change', { detail: { hour, minute }, bubbles: true, composed: true }))
        this.dispatchEvent(new CustomEvent('confirm', { detail: { hour, minute }, bubbles: true, composed: true }))
        await this.close('confirmed')
    }

    protected setSelection(selection: TimeSelection): void {
        if (this.selection === selection) return
        this.selection = selection
        this.dispatchEvent(new CustomEvent('selection-change', { detail: { selection }, bubbles: true, composed: true }))
        announce(selection === 'minute'
            ? this.localeController.message('timePicker', 'selectMinutes')
            : this.localeController.message('timePicker', 'selectHours'))
    }

    protected handlePeriodClick(period: DayPeriod): void {
        if (this.is24Hour || this.isDisabledOrSoftDisabled) return
        this.stateController.setPeriod(period)
        this.dispatchEvent(new CustomEvent('period-change', { detail: { period }, bubbles: true, composed: true }))
        const { hour, minute } = this.pendingTime
        this.dispatchEvent(new CustomEvent('time-change', { detail: { hour, minute }, bubbles: true, composed: true }))
    }

    protected handleSelectionClick(selection: TimeSelection): void {
        if (this.isDisabledOrSoftDisabled) return
        this.setSelection(selection)
    }

    protected handleToggleEntry(): void {
        if (this.isDisabledOrSoftDisabled) return
        if (this.variant === 'dial') {
            this.stateController.syncTexts()
            this.variant = 'input'
        } else {
            this.stateController.clearError()
            this.variant = 'dial'
        }
        this.dispatchEvent(new CustomEvent('entry-mode-change', { detail: { variant: this.variant }, bubbles: true, composed: true }))
    }

    protected handleConfirmClick(): void {
        if (this.variant === 'input' && !this.stateController.validateAndApplyInputs()) {
            return
        }
        void this.confirm()
    }

    protected handleDismiss(): void {
        this.stateController.clearError()
        this.dispatchEvent(new CustomEvent('dismiss', { bubbles: true, composed: true }))
        void this.close('dismissed')
    }

    protected handleDialogCancel(event: Event): void {
        event.preventDefault()
        this.handleDismiss()
    }

    protected handleDialogKeydown(event: KeyboardEvent): void {
        if (this.noFocusTrap) return
        if (event.key !== 'Tab' || !this.dialog) return
        const candidates = Array.from(this.dialog.querySelectorAll<HTMLElement>(
            'mdc-button, mdc-icon-button, button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        )).filter((el) => el.offsetParent !== null)
        if (candidates.length === 0) return
        const first = candidates[0]
        const last = candidates[candidates.length - 1]
        if (first === undefined || last === undefined) return
        const active = this.shadowRoot?.activeElement as HTMLElement | null
        if (event.shiftKey && (active === first || active === null)) {
            last.focus()
            event.preventDefault()
        } else if (!event.shiftKey && active === last) {
            first.focus()
            event.preventDefault()
        }
    }

    private formatMinuteDialAria(minute: number): string {
        if (this.localeController.hasOverride('timePicker', 'minuteOptionLabel')) {
            return this.localeController.format('timePicker', 'minuteOptionLabel', { minute })
        }
        return new Intl.NumberFormat(this.effectiveLocale, { style: 'unit', unit: 'minute', unitDisplay: 'long' }).format(minute)
    }

    private formatHour24DialAria(hour: number): string {
        if (this.localeController.hasOverride('timePicker', 'hourOptionLabel')) {
            return this.localeController.format('timePicker', 'hourOptionLabel', { hour })
        }
        return new Intl.NumberFormat(this.effectiveLocale, { style: 'unit', unit: 'hour', unitDisplay: 'long' }).format(hour)
    }

    private formatHour12DialAria(hour: number): string {
        if (this.localeController.hasOverride('timePicker', 'oclockOptionLabel')) {
            return this.localeController.format('timePicker', 'oclockOptionLabel', { hour })
        }
        if (this.effectiveLocale.toLowerCase().startsWith('en')) {
            return `${hour} o'clock`
        }
        return new Intl.NumberFormat(this.effectiveLocale, { style: 'unit', unit: 'hour', unitDisplay: 'long' }).format(hour)
    }

    private handleDialHourClick(nextHour24: number): void {
        if (this.isDisabledOrSoftDisabled) return
        this.onDialTimeChange({ hour: nextHour24, minute: this.stateController.pendingMinute })
        if (this.autoSwitchToMinute) this.setSelection('minute')
    }

    private handleDialMinuteClick(nextMinute: number): void {
        if (this.isDisabledOrSoftDisabled) return
        this.onDialTimeChange({ hour: this.stateController.pendingHour, minute: nextMinute })
    }

    protected renderDialLabels(): unknown {
        const { handleSize, outerRadius, innerRadius } = this.dialController.geometry
        const { hour: pendingHour, minute: pendingMinute } = this.pendingTime

        if (this.selection === 'minute') {
            const labels = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]
            return labels.map((m) => {
                const pos = positionOnDial({ angle: angleForMinute(m), radius: outerRadius })
                const selected = m === pendingMinute
                return html`
                    <button class=${classMap({ 'dial-label': true, 'selected': selected })} part="option" style=${styleMap({ left: `calc(50% + ${pos.x}px - ${handleSize / 2}px)`, top: `calc(50% + ${pos.y}px - ${handleSize / 2}px)` })} @click=${() => this.handleDialMinuteClick(m)} aria-label=${this.formatMinuteDialAria(m)} aria-pressed=${selected ? 'true' : 'false'}>
                        <mdc-ripple part="ripple" exportparts="surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer"></mdc-ripple>
                        ${pad2(m)}
                    </button>
                `
            })
        }

        if (this.is24Hour) {
            return html`
                ${OuterHours24.map((h) => {
                    const pos = positionOnDial({ angle: angleForHour(h)(true, false), radius: outerRadius })
                    const selected = h === pendingHour
                    return html`
                        <button class=${classMap({ 'dial-label': true, 'selected': selected })} part="option" style=${styleMap({ left: `calc(50% + ${pos.x}px - ${handleSize / 2}px)`, top: `calc(50% + ${pos.y}px - ${handleSize / 2}px)` })} @click=${() => this.handleDialHourClick(h)} aria-label=${this.formatHour24DialAria(h)} aria-pressed=${selected ? 'true' : 'false'}>
                            <mdc-ripple part="ripple" exportparts="surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer"></mdc-ripple>
                            ${h}
                        </button>
                    `
                })}
                ${InnerHours24.map((h) => {
                    const pos = positionOnDial({ angle: angleForHour(h)(true, true), radius: innerRadius })
                    const selected = h === pendingHour
                    return html`
                        <button class=${classMap({ 'dial-label': true, 'inner': true, 'selected': selected })} part="option" style=${styleMap({ left: `calc(50% + ${pos.x}px - ${handleSize / 2}px)`, top: `calc(50% + ${pos.y}px - ${handleSize / 2}px)` })} @click=${() => this.handleDialHourClick(h)} aria-label=${this.formatHour24DialAria(h)} aria-pressed=${selected ? 'true' : 'false'}>
                            <mdc-ripple part="ripple" exportparts="surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer"></mdc-ripple>
                            ${h === 0 ? '00' : h}
                        </button>
                    `
                })}
            `
        }

        return Hours12.map((h) => {
            const pos = positionOnDial({ angle: angleForHour(h)(false), radius: outerRadius })
            const selected = hourOfPeriod(pendingHour) === h
            const targetHour24 = withHourOfPeriod(this.pendingTime)(h).hour
            return html`
                <button class=${classMap({ 'dial-label': true, 'selected': selected })} part="option" style=${styleMap({ left: `calc(50% + ${pos.x}px - ${handleSize / 2}px)`, top: `calc(50% + ${pos.y}px - ${handleSize / 2}px)` })} @click=${() => this.handleDialHourClick(targetHour24)} aria-label=${this.formatHour12DialAria(h)} aria-pressed=${selected ? 'true' : 'false'}>
                    <mdc-ripple part="ripple" exportparts="surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer"></mdc-ripple>
                    ${h}
                </button>
            `
        })
    }

    protected renderDial(): unknown {
        const hand = this.dialController.resolveHandAngle()
        const trackLength = this.dialController.resolveTrackLength()
        return html`
            <div
                class=${classMap({ 'dial': true, 'dragging': this.dialController.dragging })}
                part="dial"
                role="radiogroup"
                aria-label=${this.selection === 'minute' ? this.localeController.message('timePicker', 'selectMinutes') : this.localeController.message('timePicker', 'selectHours')}
                tabindex="0"
                @pointerdown=${(e: PointerEvent) => this.dialController.handlePointerDown(e)}
                @pointermove=${(e: PointerEvent) => this.dialController.handlePointerMove(e)}
                @pointerup=${() => this.dialController.handlePointerUp()}
                @keydown=${(e: KeyboardEvent) => this.dialController.handleKeydown(e)}
            >
                <div class="dial-track" part="track" style=${styleMap({ height: `${trackLength}px`, transform: `translateX(-50%) rotate(${hand + 180}deg)` })}>
                    <span class="dial-handle" part="handle" aria-hidden="true" style=${styleMap({ transform: `translateX(-50%) rotate(${-(hand + 180)}deg)` })}></span>
                </div>
                ${this.renderDialLabels()}
                <div class="dial-center" part="indicator"></div>
            </div>
        `
    }

    protected renderPeriodSelector(): unknown {
        if (this.is24Hour) return nothing
        const periods = getDayPeriods(this.effectiveLocale)
        return html`
            <div class="period" part="period" role="group" aria-label=${this.localeController.message('timePicker', 'selectPeriod')}>
                <button class=${classMap({ 'period-button': true, 'selected': this.period === 'am' })} part="period-button" @click=${() => this.handlePeriodClick('am')} aria-pressed=${this.period === 'am' ? 'true' : 'false'}>
                    <mdc-ripple part="ripple" exportparts="surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer"></mdc-ripple>
                    ${periods.am}
                </button>
                <button class=${classMap({ 'period-button': true, 'selected': this.period === 'pm' })} part="period-button" @click=${() => this.handlePeriodClick('pm')} aria-pressed=${this.period === 'pm' ? 'true' : 'false'}>
                    <mdc-ripple part="ripple" exportparts="surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer"></mdc-ripple>
                    ${periods.pm}
                </button>
            </div>
        `
    }

    protected renderSelectors(): unknown {
        const { hour, minute } = this.pendingTime
        const hourLabel = this.is24Hour ? pad2(hour) : pad2(hourOfPeriod(hour))
        const minuteLabel = pad2(minute)
        return html`
            <div class="selectors" part="selectors">
                <div class="time-selectors">
                    <button class=${classMap({ 'time-cell': true, 'selected': this.selection === 'hour' })} part="control" @click=${() => this.handleSelectionClick('hour')} aria-label=${this.localeController.message('timePicker', 'selectHour')} aria-pressed=${this.selection === 'hour' ? 'true' : 'false'}>
                        <mdc-ripple part="ripple" exportparts="surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer"></mdc-ripple>
                        ${hourLabel}
                    </button>
                    <span class="separator" aria-hidden="true">:</span>
                    <button class=${classMap({ 'time-cell': true, 'selected': this.selection === 'minute' })} part="control" @click=${() => this.handleSelectionClick('minute')} aria-label=${this.localeController.message('timePicker', 'selectMinute')} aria-pressed=${this.selection === 'minute' ? 'true' : 'false'}>
                        <mdc-ripple part="ripple" exportparts="surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer"></mdc-ripple>
                        ${minuteLabel}
                    </button>
                </div>
                ${this.renderPeriodSelector()}
            </div>
        `
    }

    protected renderInputs(): unknown {
        const hourLabel = this.localeController.message('timePicker', 'hour')
        const minuteLabel = this.localeController.message('timePicker', 'minute')
        const hourInvalid = this.stateController.errorField === 'hour'
        const minuteInvalid = this.stateController.errorField === 'minute'
        return html`
            <div class="inputs-wrap">
                <div class="inputs">
                    <div class="input-field" part="field">
                        <input
                            class=${classMap({ 'input-cell': true, 'invalid': hourInvalid })}
                            part="input"
                            .value=${this.stateController.hourText}
                            @input=${(e: Event) => this.stateController.setInputText('hour', (e.target as HTMLInputElement).value)}
                            @change=${() => this.stateController.validateAndApplyInputs()}
                            inputmode="numeric"
                            maxlength="2"
                            aria-label=${hourLabel}
                            aria-invalid=${hourInvalid ? 'true' : 'false'}
                        />
                        <span class="input-label" part="label">${hourLabel}</span>
                    </div>
                    <span class="separator" aria-hidden="true">:</span>
                    <div class="input-field" part="field">
                        <input
                            class=${classMap({ 'input-cell': true, 'invalid': minuteInvalid })}
                            part="input"
                            .value=${this.stateController.minuteText}
                            @input=${(e: Event) => this.stateController.setInputText('minute', (e.target as HTMLInputElement).value)}
                            @change=${() => this.stateController.validateAndApplyInputs()}
                            inputmode="numeric"
                            maxlength="2"
                            aria-label=${minuteLabel}
                            aria-invalid=${minuteInvalid ? 'true' : 'false'}
                        />
                        <span class="input-label" part="label">${minuteLabel}</span>
                    </div>
                    ${this.renderPeriodSelector()}
                </div>
                ${this.stateController.errorText !== ''
                    ? html`<p class="input-error" part="error-text" role="alert">${this.stateController.errorText}</p>`
                    : nothing}
            </div>
        `
    }

    protected override render(): unknown {
        return html`
            <span aria-hidden="true" class="scrim" part="scrim"></span>
            <dialog part="dialog" @cancel=${this.handleDialogCancel} @keydown=${this.handleDialogKeydown} aria-label=${this.headline}>
                <div class=${classMap(this.getRenderClasses())} part="surface" aria-disabled=${this.isDisabledOrSoftDisabled ? 'true' : nothing}>
                    ${this.renderElevation()}
                    <h2 class="headline" part="headline">${this.headline}</h2>
                    <div class="body" part="body">
                        <div class="selectors-column">
                            ${this.variant === 'input' ? this.renderInputs() : this.renderSelectors()}
                        </div>
                        ${this.variant === 'dial' ? this.renderDial() : nothing}
                    </div>
                    <div class="actions" part="actions">
                        ${this.showModeToggle ? html`
                            <mdc-icon-button class="entry-toggle" part="mode-button" exportparts="container: mode-button-container" variant="standard" @click=${this.handleToggleEntry} aria-label=${this.variant === 'dial' ? this.localeController.message('timePicker', 'switchToInput') : this.localeController.message('timePicker', 'switchToDial')}>
                                ${this.variant === 'dial' ? KeyboardIcon : ClockIcon}
                            </mdc-icon-button>
                        ` : nothing}
                        <span class="actions-spacer"></span>
                        <mdc-button part="action-button" exportparts="container: action-button-container, label: action-button-label" variant="text" @click=${this.handleDismiss}><span>${this.dismissLabel}</span></mdc-button>
                        <mdc-button part="action-button" exportparts="container: action-button-container, label: action-button-label" variant="text" @click=${this.handleConfirmClick}><span>${this.confirmLabel}</span></mdc-button>
                    </div>
                </div>
            </dialog>
        `
    }
}
