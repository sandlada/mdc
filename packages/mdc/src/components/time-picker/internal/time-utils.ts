/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * Pure time math and dial geometry for `mdc-time-picker`.
 * Hour always 0..23, minute 0..59. Data-last currying, zero data clumps.
 */
import { assertValidLocale, getDayPeriods } from '../../../utils/i18n'
import type { TimeValidationErrorReason } from '../time-picker.interface'

export type DayPeriod = 'am' | 'pm'

export interface ITimeOfDay {
    hour: number
    minute: number
}

export interface IDialPoint {
    x: number
    y: number
}

export interface IDialPolarPosition {
    angle: number
    radius: number
}

export interface IDialGeometry {
    readonly size: number
    readonly handleSize: number
    readonly outerRadius: number
    readonly innerRadius: number
    readonly innerThreshold: number
}

export interface ITimeInputContext {
    is24Hour: boolean
    period: DayPeriod
}

export interface ITimeInputValues {
    hourText: string
    minuteText: string
}

export type TimeInputValidationResult =
    | { valid: true, time: ITimeOfDay }
    | { valid: false, reason: TimeValidationErrorReason, field: 'hour' | 'minute' }

/**
 * Figma Material 3 256px clock face geometry.
 * Outer ring sits at 104px radius; 24h inner ring sits at 68px radius.
 */
export const DefaultDialGeometry: IDialGeometry = {
    size: 256,
    handleSize: 48,
    outerRadius: 104,
    innerRadius: 68,
    innerThreshold: 86,
}

export const OuterHours24 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const
export const InnerHours24 = [0, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23] as const
export const Hours12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const

export const assertTimeOfDay = (time: ITimeOfDay): ITimeOfDay => {
    if (!Number.isInteger(time.hour) || time.hour < 0 || time.hour > 23) throw new Error('Hour must be 0..23')
    if (!Number.isInteger(time.minute) || time.minute < 0 || time.minute > 59) throw new Error('Minute must be 0..59')
    return time
}

export const periodOf = (hour: number): DayPeriod => {
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) throw new Error('Hour must be 0..23')
    return hour < 12 ? 'am' : 'pm'
}

export const hourOfPeriod = (hour: number): number => {
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) throw new Error('Hour must be 0..23')
    const h = hour % 12
    return h === 0 ? 12 : h
}

/**
 * Per Figma M3 24-hour clock face:
 * Outer ring = 12, 1..11; Inner ring = 00 (midnight/24), 13..23.
 */
export const isInnerRing24Hour = (hour: number): boolean => {
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) throw new Error('Hour must be 0..23')
    return hour === 0 || hour >= 13
}

export const withPeriod = (time: ITimeOfDay) => (period: DayPeriod): ITimeOfDay => {
    assertTimeOfDay(time)
    if (period !== 'am' && period !== 'pm') throw new Error('Period must be am or pm')
    const base = time.hour % 12
    return { hour: period === 'am' ? base : base + 12, minute: time.minute }
}

export const withHourOfPeriod = (time: ITimeOfDay) => (hour12: number): ITimeOfDay => {
    assertTimeOfDay(time)
    if (!Number.isInteger(hour12) || hour12 < 1 || hour12 > 12) throw new Error('12h hour must be 1..12')
    const period = periodOf(time.hour)
    const normalized = hour12 % 12
    return { hour: period === 'am' ? normalized : normalized + 12, minute: time.minute }
}

/**
 * Clock angle in degrees, 0 at 12 o'clock, clockwise positive.
 */
export const angleForMinute = (minute: number): number => {
    if (!Number.isInteger(minute) || minute < 0 || minute > 59) throw new Error('Minute must be 0..59')
    return (minute * 6) % 360
}

export const angleForHour = (hour: number) => (is24Hour: boolean, _isInnerRing = false): number => {
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) throw new Error('Hour must be 0..23')
    if (!is24Hour) return ((hour % 12) * 30) % 360
    return ((hour % 12) * 30) % 360
}

export const minuteFromAngle = (angle: number): number => {
    if (!Number.isFinite(angle)) throw new Error('Angle must be finite')
    const normalized = ((angle % 360) + 360) % 360
    return Math.round(normalized / 6) % 60
}

/**
 * Maps dial angle to hour.
 * In 24h mode per Figma M3:
 * - Outer ring (`isInnerRing = false`): 12, 1..11
 * - Inner ring (`isInnerRing = true`): 0 (00), 13..23
 */
export const hourFromAngle = (angle: number) => (is24Hour: boolean, isInnerRing: boolean): number => {
    if (!Number.isFinite(angle)) throw new Error('Angle must be finite')
    const normalized = ((angle % 360) + 360) % 360
    const slot = Math.round(normalized / 30) % 12
    if (!is24Hour) {
        return Hours12[slot] ?? 12
    }
    return isInnerRing ? (InnerHours24[slot] ?? 0) : (OuterHours24[slot] ?? 12)
}

/**
 * Computes pointer angle from dial center. `x` right-positive, `y` down-positive.
 */
export const angleFromOffset = (x: number) => (y: number): number => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Offset must be finite')
    const rad = Math.atan2(x, -y)
    return ((rad * 180) / Math.PI + 360) % 360
}

export const positionOnDial = (polar: IDialPolarPosition): IDialPoint => {
    if (!Number.isFinite(polar.angle) || !Number.isFinite(polar.radius)) throw new Error('Polar coordinates must be finite')
    const theta = (polar.angle * Math.PI) / 180
    const x = Math.sin(theta) * polar.radius
    const y = -Math.cos(theta) * polar.radius
    return {
        x: Math.abs(x) < 1e-10 ? 0 : x,
        y: Math.abs(y) < 1e-10 ? 0 : y,
    }
}

export const isValidHourInput = (value: number) => (is24Hour: boolean): boolean => {
    if (!Number.isInteger(value)) return false
    return is24Hour ? value >= 0 && value <= 23 : value >= 1 && value <= 12
}

export const isValidMinuteInput = (value: number): boolean => {
    return Number.isInteger(value) && value >= 0 && value <= 59
}

export const pad2 = (value: number): string => {
    if (!Number.isInteger(value) || value < 0 || value > 99) throw new Error('Value must be 0..99')
    return String(value).padStart(2, '0')
}

export const parseTimeValue = (raw: string): ITimeOfDay => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(raw.trim())
    if (!match || match[1] === undefined || match[2] === undefined) {
        throw new Error('Time value must be HH:MM')
    }
    return assertTimeOfDay({ hour: Number(match[1]), minute: Number(match[2]) })
}

export const validateTimeInputs = (ctx: ITimeInputContext) => (values: ITimeInputValues): TimeInputValidationResult => {
    const hourTrimmed = values.hourText.trim()
    const minuteTrimmed = values.minuteText.trim()
    if (!/^\d{1,2}$/.test(hourTrimmed)) return { valid: false, reason: 'invalid-hour', field: 'hour' }
    const hourNum = Number(hourTrimmed)
    if (!isValidHourInput(hourNum)(ctx.is24Hour)) return { valid: false, reason: 'invalid-hour', field: 'hour' }

    if (!/^\d{1,2}$/.test(minuteTrimmed)) return { valid: false, reason: 'invalid-minute', field: 'minute' }
    const minuteNum = Number(minuteTrimmed)
    if (!isValidMinuteInput(minuteNum)) return { valid: false, reason: 'invalid-minute', field: 'minute' }

    const hour24 = ctx.is24Hour
        ? hourNum
        : withPeriod(withHourOfPeriod({ hour: 0, minute: minuteNum })(hourNum))(ctx.period).hour
    return { valid: true, time: { hour: hour24, minute: minuteNum } }
}

export const formatTimeOfDay = (time: ITimeOfDay) => (is24Hour: boolean): string => {
    assertTimeOfDay(time)
    if (is24Hour) return `${pad2(time.hour)}:${pad2(time.minute)}`
    return `${hourOfPeriod(time.hour)}:${pad2(time.minute)} ${periodOf(time.hour).toUpperCase()}`
}

export const formatLocalizedTimeOfDay = (locale: string) => (time: ITimeOfDay) => (is24Hour: boolean): string => {
    assertValidLocale(locale)
    assertTimeOfDay(time)
    if (is24Hour) return `${pad2(time.hour)}:${pad2(time.minute)}`
    const periods = getDayPeriods(locale)
    const periodLabel = periodOf(time.hour) === 'am' ? periods.am : periods.pm
    return `${hourOfPeriod(time.hour)}:${pad2(time.minute)} ${periodLabel}`
}
