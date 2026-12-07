/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { PropertyValues } from 'lit'
import { html, isServer, LitElement, nothing } from 'lit'
import { property, query, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { announce } from '../../../utils/aria'
import { mixinDisabledCursor, mixinSoftDisabled } from '../../../utils/behaviors'
import { composeMixin } from '../../../utils/compose-mixin'
import {
    getDateInputPlaceholder,
    getFirstDayOfWeek,
    getMonthNames,
    getWeekdayNames,
    LocaleController,
} from '../../../utils/i18n'
import { mixinElevationOptions } from '../../elevation/elevation-options.mixin'
import type {
    DateDisplayMode,
    DatePickerVariant,
    DateSelectionMode,
    DateValidationErrorReason,
    IDateBounds,
    ISelectableDates,
    IYearBounds,
} from '../date-picker.interface'
import { DateSelectionController, type IDateSelectionHost } from './date-selection-controller'
import {
    addMonths,
    buildMonthGrid,
    buildYearRange,
    clampDateToBounds,
    DefaultYearBounds,
    firstDayOfMonthMillis,
    fromUTCMidnight,
    isDateSelectable,
    isYearSelectable,
    MillisPerDay,
    resolveYearBounds,
    todayUTCMidnight,
    toUTCMidnight,
} from './date-utils'
import { DockedPositionController, type IDockedPositionHost } from './docked-position-controller'
import '../../button/index'
import '../../icon-button/index'
import '../../ripple/index'

const CalendarIcon = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 3h-1V1h-2v2H8V1H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H5V8h14zM7 10h5v5H7z"/></svg>`
const EditIcon = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75z"/></svg>`
const CloseIcon = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>`
const ChevronLeftIcon = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>`
const ChevronRightIcon = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.59 16.59 10 18l6-6-6-6-1.41 1.41L13.17 12z"/></svg>`
const ArrowDropDownIcon = html`<svg slot="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z"/></svg>`
const ArrowDropUpIcon = html`<svg slot="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14l5-5 5 5z"/></svg>`
const CheckIcon = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>`

export abstract class BaseDatePicker extends composeMixin(
    mixinElevationOptions,
    mixinSoftDisabled,
    mixinDisabledCursor,
)(LitElement) implements IDateSelectionHost, IDockedPositionHost {
    public static readonly formAssociated = true

    @property({ type: String, reflect: true })
    public variant: DatePickerVariant = 'modal'

    @property({ type: String, reflect: true })
    public selection: DateSelectionMode = 'single'

    @property({ type: String, reflect: true, attribute: 'display-mode' })
    public displayMode: DateDisplayMode = 'calendar'

    @property({ type: Boolean, reflect: true })
    public open = false

    @property({ type: Boolean })
    public quick = false

    @property({ type: String })
    public locale = ''

    @property({ type: String })
    public headline = ''

    @property({ type: Number })
    public value: number | null = null

    @property({ type: Number, attribute: 'range-start' })
    public rangeStart: number | null = null

    @property({ type: Number, attribute: 'range-end' })
    public rangeEnd: number | null = null

    @property({ type: Number, attribute: 'displayed-month' })
    public displayedMonth: number | null = null

    @property({ type: Number })
    public min: number | null = null

    @property({ type: Number })
    public max: number | null = null

    @property({ attribute: false })
    public yearRange: IYearBounds = { ...DefaultYearBounds }

    @property({ attribute: false })
    public selectableDates?: ISelectableDates

    @property({ type: Boolean, reflect: true })
    public override disabled = false

    @property({ type: Boolean, reflect: true })
    public required = false

    @property({ type: String, reflect: true })
    public name = ''

    @property({ type: Boolean, attribute: 'show-mode-toggle' })
    public showModeToggle = true

    @property({ type: Boolean, attribute: 'show-clear-button' })
    public showClearButton = true

    @property({ type: Number, attribute: 'stacked-month-count' })
    public stackedMonthCount = 12

    @property({ type: Boolean, attribute: 'no-focus-trap', reflect: true })
    public noFocusTrap = false

    @state()
    protected openSubMenu: 'month' | 'year' | null = null

    @query('dialog')
    protected declare readonly dialog: HTMLDialogElement | null

    @query('.docked-field')
    protected declare readonly dockedField: HTMLElement | null

    @query('.docked-menu')
    protected declare readonly dockedMenu: HTMLElement | null

    protected readonly localeController = new LocaleController(this, {
        onChange: () => {
            if (this.displayMode !== 'input') {
                this.selectionController.syncInputText()
            }
        },
    })

    protected readonly selectionController = new DateSelectionController(this)
    protected readonly dockedPositionController = new DockedPositionController(this)

    private _supportingText?: string
    private _confirmLabel?: string
    private _dismissLabel?: string
    private _clearLabel?: string
    private _firstDayOfWeek?: number
    private formInternals: ElementInternals | null = null
    private hasCompletedFirstUpdate = false
    private hasExplicitDisplayMode = false
    private lastAnnouncedMonth: number | null = null

    @property({
        type: String,
        attribute: 'supporting-text',
        converter: { fromAttribute: (v: string | null) => (v === null ? undefined : v) },
    })
    public get supportingText(): string {
        return this._supportingText ?? this.localeController.message('datePicker', 'supportingText')
    }
    public set supportingText(value: string | undefined) {
        const old = this._supportingText
        this._supportingText = value
        this.requestUpdate('supportingText', old)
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
        type: String,
        attribute: 'clear-label',
        converter: { fromAttribute: (v: string | null) => (v === null ? undefined : v) },
    })
    public get clearLabel(): string {
        return this._clearLabel ?? this.localeController.message('common', 'clear')
    }
    public set clearLabel(value: string | undefined) {
        const old = this._clearLabel
        this._clearLabel = value
        this.requestUpdate('clearLabel', old)
    }

    @property({
        type: Number,
        attribute: 'first-day-of-week',
        converter: { fromAttribute: (v: string | null) => (v === null ? undefined : Number(v)) },
    })
    public get firstDayOfWeek(): number {
        return this._firstDayOfWeek ?? getFirstDayOfWeek(this.effectiveLocale)
    }
    public set firstDayOfWeek(value: number | undefined) {
        const old = this._firstDayOfWeek
        this._firstDayOfWeek = value
        this.requestUpdate('firstDayOfWeek', old)
    }

    public get errorText(): string {
        return this.selectionController.errorText
    }

    public get effectiveLocale(): string {
        return this.localeController.locale
    }

    public get bounds(): IDateBounds {
        return { min: this.min, max: this.max }
    }

    public get isDockedOpen(): boolean {
        return this.open && this.variant === 'docked'
    }

    public get hasOpenSubMenu(): boolean {
        return this.openSubMenu !== null
    }

    protected get pendingValue(): number | null {
        return this.selectionController.pendingValue
    }
    protected set pendingValue(v: number | null) {
        this.selectionController.pendingValue = v
    }

    protected get pendingStart(): number | null {
        return this.selectionController.pendingStart
    }
    protected set pendingStart(v: number | null) {
        this.selectionController.pendingStart = v
    }

    protected get pendingEnd(): number | null {
        return this.selectionController.pendingEnd
    }
    protected set pendingEnd(v: number | null) {
        this.selectionController.pendingEnd = v
    }

    protected get pendingMonth(): number {
        return this.selectionController.pendingMonth
    }
    protected set pendingMonth(v: number) {
        this.selectionController.pendingMonth = v
    }

    public getDockedAnchor(): HTMLElement | null {
        return this.dockedField
    }

    public getDockedMenu(): HTMLElement | null {
        return this.dockedMenu
    }

    public onDockedEscapeSubMenu(): void {
        this.openSubMenu = null
    }

    public onDockedDismiss(): void {
        void this.close('dismissed')
    }

    public formatValidationError(reason: DateValidationErrorReason): string {
        const pattern = getDateInputPlaceholder(this.effectiveLocale).toUpperCase()
        switch (reason) {
            case 'invalid-format':
                return this.localeController.format('datePicker', 'invalidFormatError', { pattern })
            case 'out-of-range':
                return this.localeController.message('datePicker', 'outOfRangeError')
            case 'not-selectable':
                return this.localeController.message('datePicker', 'notSelectableError')
            case 'invalid-range':
                return this.localeController.message('datePicker', 'invalidRangeError')
        }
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

    protected getSubmitValue(): string | null {
        return this.selectionController.serializeFormValue({
            value: this.value,
            range: { start: this.rangeStart, end: this.rangeEnd },
        })
    }

    protected syncFormValue(): void {
        const internals = this.ensureFormInternals()
        if (!internals) return
        const submit = this.getSubmitValue()
        internals.setFormValue(submit)
        if (this.required && (submit === null || submit === '')) {
            internals.setValidity({ valueMissing: true }, this.localeController.message('datePicker', 'requiredError'))
        } else {
            internals.setValidity({})
        }
    }

    public formResetCallback(): void {
        this.value = null
        this.rangeStart = null
        this.rangeEnd = null
        this.selectionController.clearSelection()
        this.syncFormValue()
    }

    public formStateRestoreCallback(state: string | File | FormData | null): void {
        if (typeof state !== 'string' || state === '') {
            this.formResetCallback()
            return
        }
        const restored = this.selectionController.restoreFormState(state)
        if (!restored) return
        this.value = restored.value
        this.rangeStart = restored.range.start
        this.rangeEnd = restored.range.end
        this.syncFormValue()
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        if (this.hasAttribute('display-mode')) this.hasExplicitDisplayMode = true
        if (this.variant === 'modal-input' && !this.hasExplicitDisplayMode) {
            this.displayMode = 'input'
        }
        this.selectionController.initializeFromCommitted({
            value: this.value,
            range: { start: this.rangeStart, end: this.rangeEnd },
            displayedMonth: this.displayedMonth,
        })
        this.lastAnnouncedMonth = this.selectionController.pendingMonth
        this.syncFormValue()
    }

    protected override willUpdate(changed: PropertyValues): void {
        super.willUpdate(changed)
        if (changed.has('variant') && this.variant === 'modal-input' && !this.hasExplicitDisplayMode) {
            this.displayMode = 'input'
        }
        if (changed.has('displayedMonth') && this.displayedMonth !== null) {
            this.selectionController.pendingMonth = firstDayOfMonthMillis(this.displayedMonth)
        }
        if (changed.has('value') && this.value !== null) {
            this.selectionController.pendingValue = this.value
            this.selectionController.syncInputText()
        }
        if (changed.has('rangeStart')) this.selectionController.pendingStart = this.rangeStart
        if (changed.has('rangeEnd')) this.selectionController.pendingEnd = this.rangeEnd
        if (changed.has('locale') && this.displayMode !== 'input') {
            this.selectionController.syncInputText()
        }
    }

    protected override firstUpdated(changed: PropertyValues): void {
        super.firstUpdated(changed)
        this.hasCompletedFirstUpdate = true
    }

    protected override updated(changed: PropertyValues): void {
        super.updated(changed)
        if (changed.has('value') || changed.has('rangeStart') || changed.has('rangeEnd') || changed.has('required')) {
            this.syncFormValue()
        }
        const currentMonth = this.selectionController.pendingMonth
        if (this.hasCompletedFirstUpdate && this.open && this.lastAnnouncedMonth !== currentMonth) {
            this.lastAnnouncedMonth = currentMonth
            const month = this.longMonthName(currentMonth)
            announce(this.localeController.format('datePicker', 'displayedMonth', { month }))
        }
    }

    protected getRenderClasses(): Record<string, boolean> {
        return {
            'container': true,
        }
    }

    public async show(): Promise<void> {
        if (this.open || this.isDisabledOrSoftDisabled) return
        const event = new CustomEvent('open', { cancelable: true, bubbles: true, composed: true })
        this.dispatchEvent(event)
        if (event.defaultPrevented) return
        this.open = true
        this.selectionController.syncInputText()
        await this.updateComplete
        if (this.variant === 'docked') this.dockedPositionController.start()
        else if (this.dialog && !this.dialog.open) this.dialog.showModal()
        this.dispatchEvent(new CustomEvent('opened', { bubbles: true, composed: true }))
    }

    public async close(returnValue?: string): Promise<void> {
        if (!this.open) return
        const event = new CustomEvent('close', { cancelable: true, bubbles: true, composed: true })
        this.dispatchEvent(event)
        if (event.defaultPrevented) return
        if (this.variant === 'docked') this.dockedPositionController.stop()
        else if (this.dialog?.open) {
            if (returnValue !== undefined) this.dialog.returnValue = returnValue
            this.dialog.close(returnValue)
        }
        this.openSubMenu = null
        this.open = false
        await this.updateComplete
        this.dispatchEvent(new CustomEvent('closed', { bubbles: true, composed: true }))
    }

    public async confirm(): Promise<void> {
        if (this.isDisabledOrSoftDisabled) throw new Error('Date picker is disabled')
        if (this.displayMode === 'input') {
            this.selectionController.commitInputsOrThrow()
            this.announcePendingSelection()
        }
        if (this.selection === 'range') {
            const start = this.selectionController.pendingStart
            const end = this.selectionController.pendingEnd
            if (this.required && (start === null || end === null)) throw new Error('Range start and end are required')
            this.rangeStart = start
            this.rangeEnd = end
            this.dispatchEvent(new CustomEvent('range-change', { detail: { start, end }, bubbles: true, composed: true }))
            this.dispatchEvent(new CustomEvent('confirm', { detail: { value: null, start, end }, bubbles: true, composed: true }))
        } else {
            const val = this.selectionController.pendingValue
            if (this.required && val === null) throw new Error('Date value is required')
            this.value = val
            this.dispatchEvent(new CustomEvent('date-change', { detail: { value: val }, bubbles: true, composed: true }))
            this.dispatchEvent(new CustomEvent('confirm', { detail: { value: val, start: null, end: null }, bubbles: true, composed: true }))
        }
        this.syncFormValue()
        await this.close('confirmed')
    }

    public clear(): void {
        this.handleClear()
    }

    public goToToday(): void {
        this.setDisplayedMonth(todayUTCMidnight())
    }

    public setDisplayedMonth(millis: number): void {
        const clamped = clampDateToBounds(this.bounds)(millis)
        const monthStart = firstDayOfMonthMillis(clamped)
        if (monthStart === this.selectionController.pendingMonth) return
        this.selectionController.pendingMonth = monthStart
        this.displayedMonth = monthStart
        this.dispatchEvent(new CustomEvent('displayed-month-change', { detail: { displayedMonth: monthStart }, bubbles: true, composed: true }))
        this.requestUpdate()
    }

    public handleDayClick(millis: number): void {
        const kind = this.selectionController.selectDay(millis)
        if (kind === null) return
        if (kind === 'single') {
            this.dispatchEvent(new CustomEvent('date-change', { detail: { value: millis }, bubbles: true, composed: true }))
        }
        this.announcePendingSelection()
    }

    protected handlePrevMonth(): void {
        this.setDisplayedMonth(addMonths(this.selectionController.pendingMonth)(-1))
    }

    protected handleNextMonth(): void {
        this.setDisplayedMonth(addMonths(this.selectionController.pendingMonth)(1))
    }

    protected handlePrevYear(): void {
        this.setDisplayedMonth(addMonths(this.selectionController.pendingMonth)(-12))
    }

    protected handleNextYear(): void {
        this.setDisplayedMonth(addMonths(this.selectionController.pendingMonth)(12))
    }

    protected setDisplayMode(mode: DateDisplayMode): void {
        if (this.displayMode === mode) return
        this.hasExplicitDisplayMode = true
        this.displayMode = mode
        this.dispatchEvent(new CustomEvent('display-mode-change', { detail: { displayMode: mode }, bubbles: true, composed: true }))
    }

    protected handleToggleMode(): void {
        const next: DateDisplayMode = this.displayMode === 'input' ? 'calendar' : 'input'
        this.setDisplayMode(next)
        this.selectionController.syncInputText()
    }

    protected handleShowYear(): void {
        this.setDisplayMode('year')
        this.scrollSelectedIntoView()
    }

    protected handleShowCalendar(): void {
        this.setDisplayMode('calendar')
    }

    protected scrollSelectedIntoView(): void {
        if (isServer) return
        void this.updateComplete.then(() => {
            this.shadowRoot?.querySelector('.menu-item.selected, .year.selected')?.scrollIntoView({ block: 'center' })
        })
    }

    protected handleClear(): void {
        if (this.isDisabledOrSoftDisabled) return
        this.selectionController.clearSelection()
        if (this.selection === 'range') {
            this.dispatchEvent(new CustomEvent('range-change', { detail: { start: null, end: null }, bubbles: true, composed: true }))
        } else {
            this.dispatchEvent(new CustomEvent('date-change', { detail: { value: null }, bubbles: true, composed: true }))
        }
        this.dispatchEvent(new CustomEvent('clear', { bubbles: true, composed: true }))
        announce(this.localeController.message('datePicker', 'selectionCleared'))
    }

    protected handleDockedMonthClick(month: number): void {
        const parts = fromUTCMidnight(this.selectionController.pendingMonth)
        this.setDisplayedMonth(toUTCMidnight({ year: parts.year, month, day: 1 }))
        this.openSubMenu = null
    }

    protected handleDockedYearClick(year: number): void {
        const parts = fromUTCMidnight(this.selectionController.pendingMonth)
        this.setDisplayedMonth(toUTCMidnight({ year, month: parts.month, day: 1 }))
        this.openSubMenu = null
    }

    protected toggleSubMenu(which: 'month' | 'year'): void {
        this.openSubMenu = this.openSubMenu === which ? null : which
        if (this.openSubMenu !== null) this.scrollSelectedIntoView()
    }

    protected handleYearClick(year: number): void {
        const parts = fromUTCMidnight(this.selectionController.pendingMonth)
        this.setDisplayedMonth(toUTCMidnight({ year, month: parts.month, day: 1 }))
        this.setDisplayMode('calendar')
    }

    protected handleDismiss(): void {
        this.selectionController.clearError()
        this.dispatchEvent(new CustomEvent('dismiss', { bubbles: true, composed: true }))
        void this.close('dismissed')
    }

    protected handleDialogCancel(event: Event): void {
        event.preventDefault()
        this.handleDismiss()
    }

    protected handleTriggerClick(): void {
        if (this.isDisabledOrSoftDisabled) return
        if (this.open) {
            this.openSubMenu = null
            void this.close('dismissed')
        } else {
            void this.show()
        }
    }

    protected handleDockedInputChange(): void {
        if (this.isDisabledOrSoftDisabled) return
        if (!this.selectionController.validateAndApplyInputs()) return
        if (this.selection === 'single') {
            this.value = this.selectionController.pendingValue
            this.dispatchEvent(new CustomEvent('date-change', { detail: { value: this.value }, bubbles: true, composed: true }))
            this.syncFormValue()
        }
    }

    protected handleModalInputChange(): void {
        this.selectionController.validateAndApplyInputs()
    }

    protected handleConfirmClick(): void {
        if (this.displayMode === 'input' && !this.selectionController.validateAndApplyInputs()) {
            return
        }
        void this.confirm()
    }

    protected handleDialogKeydown(event: KeyboardEvent): void {
        if (this.noFocusTrap) return
        if (event.key !== 'Tab' || !this.dialog) return
        const candidates = Array.from(this.dialog.querySelectorAll<HTMLElement>(
            'mdc-button, mdc-icon-button, button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        )).filter((el) => el.offsetParent !== null || el === this.dialog?.querySelector('.grid'))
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

    protected handleGridKeydown(event: KeyboardEvent): void {
        const target = event.target as HTMLElement | null
        const millisAttr = target?.closest?.('[data-millis]')?.getAttribute('data-millis')
        if (millisAttr === null || millisAttr === undefined) return
        const current = Number(millisAttr)
        if (!Number.isInteger(current)) return

        if (event.key === 'Enter' || event.key === ' ') {
            this.handleDayClick(current)
            event.preventDefault()
            return
        }

        if (event.key === 'PageUp' || event.key === 'PageDown') {
            const delta = (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1)
            const targetMillis = addMonths(current)(delta)
            this.setDisplayedMonth(targetMillis)
            event.preventDefault()
            void this.updateComplete.then(() => {
                const cell = this.shadowRoot?.querySelector<HTMLElement>(`[data-millis="${targetMillis}"]:not([disabled])`)
                    ?? this.shadowRoot?.querySelector<HTMLElement>('.day:not([disabled])')
                cell?.focus()
            })
            return
        }

        const dayOfWeekOffset = (new Date(current).getUTCDay() - this.firstDayOfWeek + 7) % 7
        let next: number | null = null
        switch (event.key) {
            case 'ArrowLeft': next = current - MillisPerDay; break
            case 'ArrowRight': next = current + MillisPerDay; break
            case 'ArrowUp': next = current - 7 * MillisPerDay; break
            case 'ArrowDown': next = current + 7 * MillisPerDay; break
            case 'Home': next = current - dayOfWeekOffset * MillisPerDay; break
            case 'End': next = current + (6 - dayOfWeekOffset) * MillisPerDay; break
            default: return
        }

        if (!isDateSelectable({ bounds: this.bounds, selectableDates: this.selectableDates })(next)) return
        event.preventDefault()

        const nextMonthStart = firstDayOfMonthMillis(next)
        if (nextMonthStart !== this.selectionController.pendingMonth && this.variant !== 'fullscreen') {
            this.setDisplayedMonth(nextMonthStart)
        }
        void this.updateComplete.then(() => {
            this.shadowRoot?.querySelector<HTMLElement>(`[data-millis="${next}"]`)?.focus()
        })
    }

    private formatAnnouncementDate(millis: number): string {
        return new Intl.DateTimeFormat(this.effectiveLocale, {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            timeZone: 'UTC',
        }).format(new Date(millis))
    }

    private announcePendingSelection(): void {
        if (this.selection === 'range') {
            const start = this.selectionController.pendingStart
            const end = this.selectionController.pendingEnd
            if (start !== null && end !== null) {
                announce(this.localeController.format('datePicker', 'rangeSelected', {
                    start: this.formatAnnouncementDate(start),
                    end: this.formatAnnouncementDate(end),
                }))
                return
            }
            if (start !== null) {
                announce(this.localeController.format('datePicker', 'rangeStartSelected', {
                    date: this.formatAnnouncementDate(start),
                }))
                return
            }
            announce(this.localeController.message('datePicker', 'selectionCleared'))
            return
        }
        const val = this.selectionController.pendingValue
        if (val !== null) {
            announce(this.localeController.format('datePicker', 'selectedDate', {
                date: this.formatAnnouncementDate(val),
            }))
            return
        }
        announce(this.localeController.message('datePicker', 'selectionCleared'))
    }

    protected shortMonthName(monthMillis: number): string {
        const parts = fromUTCMidnight(monthMillis)
        return new Date(Date.UTC(parts.year, parts.month - 1, 1)).toLocaleDateString(this.effectiveLocale, { month: 'short', timeZone: 'UTC' })
    }

    protected longMonthName(monthMillis: number): string {
        const parts = fromUTCMidnight(monthMillis)
        return new Date(Date.UTC(parts.year, parts.month - 1, 1)).toLocaleDateString(this.effectiveLocale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
    }

    protected renderHeadlineText(): string {
        if (this.headline !== '') return this.headline
        const locale = this.effectiveLocale
        if (this.selection === 'range') {
            const short = (millis: number): string => new Date(millis).toLocaleDateString(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' })
            const start = this.selectionController.pendingStart
            const end = this.selectionController.pendingEnd
            if (start !== null && end !== null) return `${short(start)} – ${short(end)}`
            if (start !== null) return `${short(start)} – …`
            return fromUTCMidnight(this.selectionController.pendingMonth).year.toString()
        }
        const val = this.selectionController.pendingValue
        if (val !== null) {
            return new Date(val).toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })
        }
        const monthParts = fromUTCMidnight(this.selectionController.pendingMonth)
        return new Date(Date.UTC(monthParts.year, monthParts.month - 1, 1)).toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
    }

    protected renderInputHeadlineText(): string {
        if (this.headline !== '') return this.headline
        return this.selection === 'range'
            ? this.localeController.message('datePicker', 'enterDates')
            : this.localeController.message('datePicker', 'enterDate')
    }

    protected shouldShowClear(): boolean {
        return this.showClearButton && this.variant !== 'docked' && this.displayMode !== 'input'
    }

    protected renderModalNav(): unknown {
        return html`
            <div class="nav-row" part="nav">
                <mdc-button class="menu-button" part="menu-button" exportparts="container: menu-button-container, label: menu-button-label, icon: menu-button-icon" variant="text" trailing-icon @click=${this.handleShowYear} aria-label=${this.localeController.message('datePicker', 'selectYear')} aria-haspopup="listbox">
                    <span>${this.longMonthName(this.selectionController.pendingMonth)}</span>
                    ${ArrowDropDownIcon}
                </mdc-button>
                <div class="nav-buttons">
                    <mdc-icon-button part="nav-button" exportparts="container: nav-button-container" variant="standard" @click=${this.handlePrevMonth} aria-label=${this.localeController.message('datePicker', 'previousMonth')}>
                        ${ChevronLeftIcon}
                    </mdc-icon-button>
                    <mdc-icon-button part="nav-button" exportparts="container: nav-button-container" variant="standard" @click=${this.handleNextMonth} aria-label=${this.localeController.message('datePicker', 'nextMonth')}>
                        ${ChevronRightIcon}
                    </mdc-icon-button>
                </div>
            </div>
        `
    }

    protected renderDockedNav(): unknown {
        const parts = fromUTCMidnight(this.selectionController.pendingMonth)
        const isOpen = this.openSubMenu !== null
        const monthActive = this.openSubMenu === 'month'
        const yearActive = this.openSubMenu === 'year'
        const selectMonthLabel = this.localeController.message('datePicker', 'selectMonth')
        const selectYearLabel = this.localeController.message('datePicker', 'selectYear')
        const monthGroup = monthActive || !isOpen
            ? html`
                <mdc-button class="menu-button" part="menu-button" exportparts="container: menu-button-container, label: menu-button-label, icon: menu-button-icon" variant="text" trailing-icon @click=${() => this.toggleSubMenu('month')} aria-label=${selectMonthLabel} aria-haspopup="listbox" aria-expanded=${monthActive ? 'true' : 'false'}>
                    <span>${this.shortMonthName(this.selectionController.pendingMonth)}</span>
                    ${monthActive ? ArrowDropUpIcon : ArrowDropDownIcon}
                </mdc-button>
            `
            : html`<span class="menu-group-label">${this.shortMonthName(this.selectionController.pendingMonth)}</span>`
        const yearGroup = yearActive || !isOpen
            ? html`
                <mdc-button class="menu-button" part="menu-button" exportparts="container: menu-button-container, label: menu-button-label, icon: menu-button-icon" variant="text" trailing-icon @click=${() => this.toggleSubMenu('year')} aria-label=${selectYearLabel} aria-haspopup="listbox" aria-expanded=${yearActive ? 'true' : 'false'}>
                    <span>${parts.year}</span>
                    ${yearActive ? ArrowDropUpIcon : ArrowDropDownIcon}
                </mdc-button>
            `
            : html`<span class="menu-group-label">${parts.year}</span>`
        return html`
            <div class="nav-row docked-nav" part="nav">
                <div class="menu-group">
                    ${isOpen ? nothing : html`
                        <mdc-icon-button part="nav-button" exportparts="container: nav-button-container" variant="standard" @click=${this.handlePrevMonth} aria-label=${this.localeController.message('datePicker', 'previousMonth')}>
                            ${ChevronLeftIcon}
                        </mdc-icon-button>
                    `}
                    ${monthGroup}
                    ${isOpen ? nothing : html`
                        <mdc-icon-button part="nav-button" exportparts="container: nav-button-container" variant="standard" @click=${this.handleNextMonth} aria-label=${this.localeController.message('datePicker', 'nextMonth')}>
                            ${ChevronRightIcon}
                        </mdc-icon-button>
                    `}
                </div>
                <div class="menu-group">
                    ${isOpen ? nothing : html`
                        <mdc-icon-button part="nav-button" exportparts="container: nav-button-container" variant="standard" @click=${this.handlePrevYear} aria-label=${this.localeController.message('datePicker', 'previousYear')}>
                            ${ChevronLeftIcon}
                        </mdc-icon-button>
                    `}
                    ${yearGroup}
                    ${isOpen ? nothing : html`
                        <mdc-icon-button part="nav-button" exportparts="container: nav-button-container" variant="standard" @click=${this.handleNextYear} aria-label=${this.localeController.message('datePicker', 'nextYear')}>
                            ${ChevronRightIcon}
                        </mdc-icon-button>
                    `}
                </div>
            </div>
        `
    }

    protected renderDockedSubMenu(): unknown {
        if (this.openSubMenu === null) return nothing
        const parts = fromUTCMidnight(this.selectionController.pendingMonth)
        const monthActive = this.openSubMenu === 'month'
        const months = getMonthNames(this.effectiveLocale, 'long')
        const yearBounds = resolveYearBounds(this.bounds)(this.yearRange)
        const years = buildYearRange(yearBounds)
        const selectabilityCtx = { bounds: this.bounds, selectableDates: this.selectableDates }
        const label = monthActive
            ? this.localeController.message('datePicker', 'selectMonth')
            : this.localeController.message('datePicker', 'selectYear')
        return html`
            <div class="docked-submenu" part="listbox" role="listbox" aria-label=${label}>
                ${monthActive
                    ? months.map((name, index) => {
                        const selected = parts.month === index + 1
                        return html`
                            <button class=${classMap({ 'menu-item': true, 'selected': selected })} part="option" @click=${() => this.handleDockedMonthClick(index + 1)} role="option" aria-selected=${selected ? 'true' : 'false'}>
                                <mdc-ripple part="ripple" exportparts="surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer"></mdc-ripple>
                                ${CheckIcon}
                                <span>${name}</span>
                            </button>
                        `
                    })
                    : years.map((year) => {
                        const selected = parts.year === year
                        const yearDisabled = !isYearSelectable(selectabilityCtx)(year)
                        return html`
                            <button class=${classMap({ 'menu-item': true, 'selected': selected })} part="option" ?disabled=${yearDisabled} @click=${() => this.handleDockedYearClick(year)} role="option" aria-selected=${selected ? 'true' : 'false'}>
                                <mdc-ripple part="ripple" exportparts="surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer"></mdc-ripple>
                                ${CheckIcon}
                                <span>${year}</span>
                            </button>
                        `
                    })}
            </div>
        `
    }

    protected renderWeekdays(): unknown {
        const weekdayNames = getWeekdayNames(this.effectiveLocale, {
            style: 'narrow',
            firstDayOfWeek: this.firstDayOfWeek,
        })
        return html`<div class="weekdays" part="weekdays" role="row">${weekdayNames.map((name) => html`<span class="weekday" role="columnheader">${name}</span>`)}</div>`
    }

    protected renderDayGrid(monthMillis: number, showOutsideDays: boolean): unknown {
        const locale = this.effectiveLocale
        const dayAriaFormatter = new Intl.DateTimeFormat(locale, {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            timeZone: 'UTC',
        })
        const weeks = buildMonthGrid(monthMillis)(this.firstDayOfWeek)((millis) => this.selectionController.isDayDisabled(millis))
        const label = this.longMonthName(monthMillis)
        const todayMillis = todayUTCMidnight()
        const pendingValue = this.selectionController.pendingValue
        const pendingStart = this.selectionController.pendingStart
        const pendingEnd = this.selectionController.pendingEnd

        // Drop trailing all-outside week in modal/fullscreen so 5-week months match Figma's exact height.
        const visibleWeeks = showOutsideDays
            ? weeks
            : weeks.filter((week) => week.some((cell) => cell.inMonth))

        return html`
            <div class="grid" part="grid" role="grid" aria-label=${label} @keydown=${this.handleGridKeydown}>
                ${visibleWeeks.map((week) => week.map((cell) => {
                    if (!cell.inMonth && !showOutsideDays) {
                        return html`<span class="day-null" aria-hidden="true"></span>`
                    }
                    const parts = fromUTCMidnight(cell.millis)
                    const column = (new Date(cell.millis).getUTCDay() - this.firstDayOfWeek + 7) % 7
                    const isSelected = this.selection === 'single'
                        ? pendingValue === cell.millis
                        : cell.millis === pendingStart || cell.millis === pendingEnd
                    const inRange = this.selection === 'range' && pendingStart !== null && pendingEnd !== null && cell.millis > pendingStart && cell.millis < pendingEnd
                    const isStart = this.selection === 'range' && cell.millis === pendingStart
                    const isEnd = this.selection === 'range' && cell.millis === pendingEnd
                    const rangePending = this.selection === 'range' && pendingStart !== null && pendingEnd === null
                    const isFocusable = isSelected || cell.millis === todayMillis || (cell.inMonth && parts.day === 1)
                    const classes = {
                        'day': true,
                        'outside': !cell.inMonth,
                        'selected': isSelected,
                        'today': cell.millis === todayMillis,
                        'in-range': inRange,
                        'range-start': isStart,
                        'range-end': isEnd,
                        'range-pending': rangePending,
                        'col-first': column === 0,
                        'col-last': column === 6,
                    }
                    return html`
                        <button class=${classMap(classes)} part="day" data-millis=${cell.millis} ?disabled=${cell.disabled} @click=${() => this.handleDayClick(cell.millis)} role="gridcell" aria-selected=${isSelected ? 'true' : 'false'} aria-label=${dayAriaFormatter.format(new Date(cell.millis))} tabindex=${isFocusable ? '0' : '-1'}>
                            <mdc-ripple part="ripple" exportparts="surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer"></mdc-ripple>
                            <span class="day-inner">${parts.day}</span>
                        </button>
                    `
                }))}
            </div>
        `
    }

    protected renderCalendar(mode: 'modal' | 'docked' = 'modal'): unknown {
        if (mode === 'docked') {
            return html`
                ${this.renderDockedNav()}
                ${this.openSubMenu !== null
                    ? this.renderDockedSubMenu()
                    : html`
                        ${this.renderWeekdays()}
                        ${this.renderDayGrid(this.selectionController.pendingMonth, true)}
                    `}
            `
        }
        return html`
            ${this.renderModalNav()}
            ${this.renderWeekdays()}
            ${this.renderDayGrid(this.selectionController.pendingMonth, false)}
        `
    }

    protected renderStackedMonths(): unknown {
        const count = Math.max(1, Math.floor(this.stackedMonthCount))
        const months: number[] = []
        for (let i = 0; i < count; i++) months.push(addMonths(this.selectionController.pendingMonth)(i))
        return html`
            ${months.map((month) => html`
                <p class="stack-month-label">${this.longMonthName(month)}</p>
                ${this.renderDayGrid(month, false)}
            `)}
        `
    }

    protected renderYears(): unknown {
        const currentYear = new Date().getUTCFullYear()
        const yearBounds = resolveYearBounds(this.bounds)(this.yearRange)
        const years = buildYearRange(yearBounds)
        const selectabilityCtx = { bounds: this.bounds, selectableDates: this.selectableDates }
        return html`
            <div class="nav-row" part="nav">
                <mdc-button class="menu-button" part="menu-button" exportparts="container: menu-button-container, label: menu-button-label, icon: menu-button-icon" variant="text" trailing-icon @click=${this.handleShowCalendar} aria-label=${this.localeController.message('datePicker', 'backToCalendar')}>
                    <span>${this.longMonthName(this.selectionController.pendingMonth)}</span>
                    ${ArrowDropUpIcon}
                </mdc-button>
            </div>
            <div class="years" part="years" role="listbox" aria-label=${this.localeController.message('datePicker', 'selectYear')}>
                ${years.map((year) => {
                    const selected = fromUTCMidnight(this.selectionController.pendingMonth).year === year
                    const yearDisabled = !isYearSelectable(selectabilityCtx)(year)
                    return html`
                        <button class=${classMap({ 'year': true, 'selected': selected, 'today': year === currentYear })} part="year" ?disabled=${yearDisabled} @click=${() => this.handleYearClick(year)} role="option" aria-selected=${selected ? 'true' : 'false'}>
                            <mdc-ripple part="ripple" exportparts="surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer"></mdc-ripple>
                            <span class="year-inner">${year}</span>
                        </button>
                    `
                })}
            </div>
        `
    }

    protected renderInputField(label: string, field: 'start' | 'end'): unknown {
        const text = field === 'start' ? this.selectionController.inputText : this.selectionController.inputEndText
        const placeholder = getDateInputPlaceholder(this.effectiveLocale)
        const isInvalid = this.selectionController.errorText !== ''
            && (this.selectionController.errorField === field || this.selectionController.errorField === 'range')
        return html`
            <label class=${classMap({ 'input-field': true, 'invalid': isInvalid })} part="field">
                <span class="input-label" part="label">${label}</span>
                <input
                    part="input"
                    .value=${text}
                    @input=${(e: Event) => this.selectionController.setInputText(field, (e.target as HTMLInputElement).value)}
                    @change=${this.handleModalInputChange}
                    placeholder=${placeholder}
                    aria-label=${label}
                    aria-invalid=${isInvalid ? 'true' : 'false'}
                    inputmode="numeric"
                />
            </label>
        `
    }

    protected renderInputs(): unknown {
        const startLabel = this.localeController.message('datePicker', 'fieldLabel')
        const endLabel = this.localeController.message('datePicker', 'endDateLabel')
        return html`
            <div class="input-section">
                <div class="input-row">
                    ${this.renderInputField(startLabel, 'start')}
                    ${this.selection === 'range' ? this.renderInputField(endLabel, 'end') : nothing}
                </div>
                ${this.selectionController.errorText !== ''
                    ? html`<p class="input-error" part="error-text" role="alert">${this.selectionController.errorText}</p>`
                    : nothing}
            </div>
        `
    }

    protected renderActions(bordered = false): unknown {
        const end = html`
            <span class="actions-end">
                <mdc-button part="action-button" exportparts="container: action-button-container, label: action-button-label" variant="text" @click=${this.handleDismiss}><span>${this.dismissLabel}</span></mdc-button>
                <mdc-button part="action-button" exportparts="container: action-button-container, label: action-button-label" variant="text" @click=${this.handleConfirmClick}><span>${this.confirmLabel}</span></mdc-button>
            </span>
        `
        const split = this.shouldShowClear()
        const classes = {
            'actions': true,
            'actions-split': split,
            'actions-bordered': bordered,
        }
        return html`
            <div class=${classMap(classes)} part="actions">
                ${split ? html`<mdc-button part="action-button" exportparts="container: action-button-container, label: action-button-label" variant="text" @click=${this.handleClear}><span>${this.clearLabel}</span></mdc-button>` : nothing}
                ${end}
            </div>
        `
    }

    protected renderDocked(): unknown {
        const placeholder = getDateInputPlaceholder(this.effectiveLocale).toUpperCase()
        const hasError = this.selectionController.errorText !== ''
        const fieldClasses = {
            'docked-field': true,
            'disabled': this.disabled,
            'soft-disabled': this.softDisabled,
            'invalid': hasError,
        }
        return html`
            <div class="docked-wrap" part="container">
                <div class=${classMap(fieldClasses)} part="control" aria-disabled=${this.isDisabledOrSoftDisabled ? 'true' : nothing}>
                    <span class="field-notch" part="label">${this.localeController.message('datePicker', 'fieldLabel')}</span>
                    <input
                        part="input"
                        .value=${this.selectionController.inputText}
                        placeholder=${placeholder}
                        ?disabled=${this.disabled}
                        ?readonly=${this.softDisabled}
                        aria-disabled=${this.isDisabledOrSoftDisabled ? 'true' : nothing}
                        aria-invalid=${hasError ? 'true' : 'false'}
                        aria-label=${this.localeController.message('datePicker', 'fieldLabel')}
                        inputmode="numeric"
                        @input=${(e: Event) => this.selectionController.setInputText('start', (e.target as HTMLInputElement).value)}
                        @change=${this.handleDockedInputChange}
                    />
                    <mdc-icon-button
                        part="trailing-icon"
                        exportparts="container: trailing-icon-container"
                        variant="standard"
                        ?disabled=${this.disabled}
                        ?soft-disabled=${this.softDisabled}
                        aria-label=${this.localeController.message('datePicker', 'openCalendar')}
                        aria-haspopup="dialog"
                        aria-expanded=${this.open ? 'true' : 'false'}
                        @click=${this.handleTriggerClick}
                    >
                        ${CalendarIcon}
                    </mdc-icon-button>
                </div>
                <span class=${classMap({ 'field-supporting': true, 'invalid': hasError })} part="supporting-text" role=${hasError ? 'alert' : nothing}>
                    ${hasError ? this.selectionController.errorText : placeholder}
                </span>
            </div>
            <div class="docked-menu" part="menu" ?hidden=${!this.open}>
                <div class=${classMap({ ...this.getRenderClasses(), 'docked': true })} part="surface" role="dialog" aria-label=${this.supportingText}>
                    ${this.renderElevation()}
                    ${this.renderCalendar('docked')}
                    ${this.openSubMenu === null ? this.renderActions() : nothing}
                </div>
            </div>
        `
    }

    protected renderDialogBody(): unknown {
        if (this.displayMode === 'year') return this.renderYears()
        if (this.displayMode === 'input') return this.renderInputs()
        return this.renderCalendar('modal')
    }

    protected renderFullscreen(headlineText: string): unknown {
        return html`
            <span aria-hidden="true" class="scrim" part="scrim"></span>
            <dialog class="fullscreen" part="dialog" @cancel=${this.handleDialogCancel} @keydown=${this.handleDialogKeydown} aria-label=${this.supportingText}>
                <div class=${classMap({ ...this.getRenderClasses(), 'fullscreen': true })} part="surface">
                    ${this.renderElevation()}
                    <div class="top-bar" part="header">
                        <mdc-icon-button part="close-button" exportparts="container: close-button-container" variant="standard" @click=${this.handleDismiss} aria-label=${this.localeController.message('common', 'close')}>
                            ${CloseIcon}
                        </mdc-icon-button>
                        <mdc-button part="action-button" exportparts="container: action-button-container, label: action-button-label" variant="text" @click=${this.handleConfirmClick}><span>${this._confirmLabel ?? this.localeController.message('common', 'save')}</span></mdc-button>
                    </div>
                    <div class="header header-fullscreen" part="header">
                        <div class="header-text">
                            <p class="supporting-text" part="supporting-text">${this.supportingText}</p>
                            <h2 class="headline" part="headline">${headlineText}</h2>
                        </div>
                        ${this.showModeToggle ? html`
                            <mdc-icon-button part="mode-button" exportparts="container: mode-button-container" variant="standard" @click=${this.handleToggleMode} aria-label=${this.displayMode === 'input' ? this.localeController.message('datePicker', 'switchToCalendar') : this.localeController.message('datePicker', 'switchToInput')}>
                                ${this.displayMode === 'input' ? CalendarIcon : EditIcon}
                            </mdc-icon-button>
                        ` : nothing}
                    </div>
                    <div class="divider" part="divider" role="separator"></div>
                    ${this.displayMode === 'input'
                        ? this.renderInputs()
                        : html`
                            <div class="sticky-weekdays">${this.renderWeekdays()}</div>
                            <div class="months" part="body">${this.renderStackedMonths()}</div>
                        `}
                    <div class="divider" part="divider" role="separator"></div>
                    ${this.renderActions()}
                </div>
            </dialog>
        `
    }

    protected override render(): unknown {
        if (this.variant === 'docked') return this.renderDocked()
        const isInput = this.displayMode === 'input'
        const headlineText = isInput ? this.renderInputHeadlineText() : this.renderHeadlineText()
        if (this.variant === 'fullscreen') return this.renderFullscreen(headlineText)
        return html`
            <span aria-hidden="true" class="scrim" part="scrim"></span>
            <dialog part="dialog" @cancel=${this.handleDialogCancel} @keydown=${this.handleDialogKeydown} aria-label=${this.supportingText}>
                <div class=${classMap(this.getRenderClasses())} part="surface">
                    ${this.renderElevation()}
                    <div class="header" part="header">
                        <div class="header-text">
                            <p class="supporting-text" part="supporting-text">${this.supportingText}</p>
                            <h2 class="headline" part="headline">${headlineText}</h2>
                        </div>
                        ${this.showModeToggle ? html`
                            <mdc-icon-button part="mode-button" exportparts="container: mode-button-container" variant="standard" @click=${this.handleToggleMode} aria-label=${isInput ? this.localeController.message('datePicker', 'switchToCalendar') : this.localeController.message('datePicker', 'switchToInput')}>
                                ${isInput ? CalendarIcon : EditIcon}
                            </mdc-icon-button>
                        ` : nothing}
                    </div>
                    <div class="divider" part="divider" role="separator"></div>
                    ${this.renderDialogBody()}
                    ${this.renderActions(this.displayMode === 'year')}
                </div>
            </dialog>
        `
    }
}
