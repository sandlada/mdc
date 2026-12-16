/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import type { DayPeriod, ITimeOfDay, TimeValidationErrorReason } from '../time-picker.interface'
import {
    formatTimeInputTexts,
    restoreTimeFormState,
    serializeTimeFormValue,
} from './time-picker-logic'
import {
    assertTimeOfDay,
    periodOf,
    validateTimeInputs,
    withPeriod,
} from './time-utils'

export interface ITimeStateHost extends ReactiveControllerHost {
    readonly is24Hour: boolean
    period: DayPeriod
    formatValidationError(reason: TimeValidationErrorReason): string
}

/**
 * Owns pending time-of-day state, keyboard input text buffers,
 * inline validation ADTs, and form serialization/restoration.
 */
export class TimeStateController implements ReactiveController {
    public pendingHour = 12
    public pendingMinute = 0
    public hourText = '12'
    public minuteText = '00'
    public errorText = ''
    public errorField: 'hour' | 'minute' | null = null
    private readonly host: ITimeStateHost

    public constructor(host: ITimeStateHost) {
        this.host = host
        host.addController(this)
    }

    public hostConnected(): void {
        // Lifecycle hook required by ReactiveController
    }

    public initialize(time: ITimeOfDay): void {
        assertTimeOfDay(time)
        this.pendingHour = time.hour
        this.pendingMinute = time.minute
        this.host.period = periodOf(time.hour)
        this.syncTexts()
    }

    public syncTexts(): void {
        const texts = formatTimeInputTexts({ hour: this.pendingHour, minute: this.pendingMinute })(this.host.is24Hour)
        this.hourText = texts.hourText
        this.minuteText = texts.minuteText
        this.clearError()
    }

    public clearError(): void {
        this.errorText = ''
        this.errorField = null
    }

    public setPendingTime(time: ITimeOfDay): void {
        assertTimeOfDay(time)
        this.pendingHour = time.hour
        this.pendingMinute = time.minute
        this.host.period = periodOf(time.hour)
        this.syncTexts()
        this.host.requestUpdate()
    }

    public setPeriod(period: DayPeriod): void {
        if (this.host.is24Hour) return
        this.host.period = period
        this.pendingHour = withPeriod({ hour: this.pendingHour, minute: this.pendingMinute })(period).hour
        this.syncTexts()
        this.host.requestUpdate()
    }

    public setInputText(field: 'hour' | 'minute', raw: string): void {
        if (field === 'hour') this.hourText = raw
        else this.minuteText = raw
        if (this.errorText !== '') this.clearError()
        this.host.requestUpdate()
    }

    public validateAndApplyInputs(): boolean {
        const result = validateTimeInputs({
            is24Hour: this.host.is24Hour,
            period: this.host.period,
        })({
            hourText: this.hourText,
            minuteText: this.minuteText,
        })
        if (!result.valid) {
            this.errorField = result.field
            this.errorText = this.host.formatValidationError(result.reason)
            this.host.requestUpdate()
            return false
        }
        this.pendingHour = result.time.hour
        this.pendingMinute = result.time.minute
        this.host.period = periodOf(result.time.hour)
        this.clearError()
        this.host.requestUpdate()
        return true
    }

    public commitInputsOrThrow(): void {
        if (!this.validateAndApplyInputs()) {
            throw new Error(this.errorText || 'Invalid time input')
        }
    }

    public serializeFormValue(time: ITimeOfDay): string {
        return serializeTimeFormValue(time)
    }

    public restoreFormState(state: string): ITimeOfDay | null {
        const parsed = restoreTimeFormState(state)
        if (!parsed) return null
        this.initialize(parsed)
        return parsed
    }
}
