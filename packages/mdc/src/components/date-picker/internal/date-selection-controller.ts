/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import type { DateSelectionMode, DateValidationErrorReason, IDateBounds, IDateRange, ISelectableDates } from '../date-picker.interface'
import {
    firstDayOfMonthMillis,
    formatISODate,
    formatLocaleDate,
    isDateSelectable,
    parseISODate,
    todayUTCMidnight,
    validateDateInput,
    validateDateRangeInput,
    type IDateValidationContext,
} from './date-utils'

export interface IDateSelectionHost extends ReactiveControllerHost {
    readonly selection: DateSelectionMode
    readonly bounds: IDateBounds
    readonly selectableDates?: ISelectableDates
    readonly effectiveLocale: string
    readonly isDisabledOrSoftDisabled: boolean
    formatValidationError(reason: DateValidationErrorReason): string
}

export type InputFieldErrorTarget = 'start' | 'end' | 'range' | null

/**
 * Owns pending/committed date selection state, range transitions,
 * text-input synchronization, inline validation, and form serialization.
 */
export class DateSelectionController implements ReactiveController {
    public pendingValue: number | null = null
    public pendingStart: number | null = null
    public pendingEnd: number | null = null
    public pendingMonth: number = firstDayOfMonthMillis(todayUTCMidnight())
    public inputText = ''
    public inputEndText = ''
    public errorText = ''
    public errorField: InputFieldErrorTarget = null
    private readonly host: IDateSelectionHost

    public constructor(host: IDateSelectionHost) {
        this.host = host
        host.addController(this)
    }

    public hostConnected(): void {
        // Lifecycle hook required by ReactiveController
    }

    public isDayDisabled(millis: number): boolean {
        if (this.host.isDisabledOrSoftDisabled) return true
        return !isDateSelectable({
            bounds: this.host.bounds,
            selectableDates: this.host.selectableDates,
        })(millis)
    }

    public initializeFromCommitted(committed: { value: number | null, range: IDateRange, displayedMonth: number | null }): void {
        if (committed.value !== null) this.pendingValue = committed.value
        if (committed.range.start !== null) this.pendingStart = committed.range.start
        if (committed.range.end !== null) this.pendingEnd = committed.range.end
        const anchor = committed.displayedMonth ?? committed.value ?? committed.range.start ?? todayUTCMidnight()
        this.pendingMonth = firstDayOfMonthMillis(anchor)
        this.syncInputText()
    }

    public syncInputText(): void {
        const locale = this.host.effectiveLocale
        if (this.host.selection === 'range') {
            this.inputText = this.pendingStart !== null ? formatLocaleDate(this.pendingStart, locale) : ''
            this.inputEndText = this.pendingEnd !== null ? formatLocaleDate(this.pendingEnd, locale) : ''
        } else {
            this.inputText = this.pendingValue !== null ? formatLocaleDate(this.pendingValue, locale) : ''
            this.inputEndText = ''
        }
        this.clearError()
    }

    public clearError(): void {
        this.errorText = ''
        this.errorField = null
    }

    public setInputText(field: 'start' | 'end', raw: string): void {
        if (field === 'start') this.inputText = raw
        else this.inputEndText = raw
        if (this.errorText !== '') this.clearError()
        this.host.requestUpdate()
    }

    public selectDay(millis: number): 'single' | 'range' | null {
        if (this.isDayDisabled(millis)) return null
        this.clearError()
        if (this.host.selection === 'range') {
            if (this.pendingStart === null || (this.pendingStart !== null && this.pendingEnd !== null)) {
                this.pendingStart = millis
                this.pendingEnd = null
            } else if (millis === this.pendingStart) {
                this.pendingStart = null
            } else if (millis < this.pendingStart) {
                this.pendingEnd = this.pendingStart
                this.pendingStart = millis
            } else {
                this.pendingEnd = millis
            }
            this.syncInputText()
            this.host.requestUpdate()
            return 'range'
        }
        this.pendingValue = millis
        this.syncInputText()
        this.host.requestUpdate()
        return 'single'
    }

    public clearSelection(): void {
        if (this.host.selection === 'range') {
            this.pendingStart = null
            this.pendingEnd = null
        } else {
            this.pendingValue = null
        }
        this.syncInputText()
        this.host.requestUpdate()
    }

    /**
     * Validates current `inputText` / `inputEndText` without throwing,
     * updating inline `errorText` and `errorField` on failure.
     * Returns `true` when valid (and updates pending selection).
     */
    public validateAndApplyInputs(): boolean {
        const ctx: IDateValidationContext = {
            locale: this.host.effectiveLocale,
            bounds: this.host.bounds,
            selectableDates: this.host.selectableDates,
        }
        if (this.host.selection === 'range') {
            const result = validateDateRangeInput(ctx)({ startText: this.inputText, endText: this.inputEndText })
            if (!result.valid) {
                this.errorField = result.field
                this.errorText = this.host.formatValidationError(result.reason)
                this.host.requestUpdate()
                return false
            }
            this.pendingStart = result.range.start
            this.pendingEnd = result.range.end
            if (result.range.start !== null) this.pendingMonth = firstDayOfMonthMillis(result.range.start)
            this.clearError()
            this.host.requestUpdate()
            return true
        }
        const result = validateDateInput(ctx)(this.inputText)
        if (!result.valid) {
            this.errorField = 'start'
            this.errorText = this.host.formatValidationError(result.reason)
            this.host.requestUpdate()
            return false
        }
        this.pendingValue = result.value
        if (result.value !== null) this.pendingMonth = firstDayOfMonthMillis(result.value)
        this.clearError()
        this.host.requestUpdate()
        return true
    }

    /**
     * Fail-fast variant used by programmatic `confirm()`.
     */
    public commitInputsOrThrow(): void {
        if (!this.validateAndApplyInputs()) {
            throw new Error(this.errorText || 'Invalid date input')
        }
    }

    public serializeFormValue(committed: { value: number | null, range: IDateRange }): string | null {
        if (this.host.selection === 'range') {
            if (committed.range.start !== null && committed.range.end !== null) {
                return `${formatISODate(committed.range.start)},${formatISODate(committed.range.end)}`
            }
            return null
        }
        return committed.value !== null ? formatISODate(committed.value) : null
    }

    public restoreFormState(state: string): { value: number | null, range: IDateRange } | null {
        try {
            const parts = state.split(',')
            if (this.host.selection === 'range' && parts.length === 2 && parts[0] !== undefined && parts[1] !== undefined) {
                const start = parseISODate(parts[0])
                const end = parseISODate(parts[1])
                if (start > end) return null
                this.pendingStart = start
                this.pendingEnd = end
                this.syncInputText()
                return { value: null, range: { start, end } }
            }
            const millis = parseISODate(parts[0] ?? '')
            this.pendingValue = millis
            this.syncInputText()
            return { value: millis, range: { start: null, end: null } }
        } catch {
            return null
        }
    }
}
