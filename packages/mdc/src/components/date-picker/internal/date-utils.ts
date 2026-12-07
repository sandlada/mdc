/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * Pure date math and validation for `mdc-date-picker`.
 * UTC-midnight domain, data-last currying, zero data clumps.
 */
import { formatLocalizedDate, parseLocalizedDate } from '../../../utils/i18n'
import type { DateValidationErrorReason, IDateBounds, IDateRange, ISelectableDates, IYearBounds } from '../date-picker.interface'

export interface IDateParts {
    year: number
    month: number
    day: number
}

export interface ICalendarCell {
    millis: number
    inMonth: boolean
    disabled: boolean
}

export interface IDateSelectabilityContext {
    bounds: IDateBounds
    selectableDates?: ISelectableDates
}

export interface IDateValidationContext extends IDateSelectabilityContext {
    locale: string
}

export interface IDateRangeInput {
    startText: string
    endText: string
}

export type DateInputValidationResult =
    | { valid: true, value: number | null }
    | { valid: false, reason: DateValidationErrorReason }

export type DateRangeInputValidationResult =
    | { valid: true, range: IDateRange }
    | { valid: false, reason: DateValidationErrorReason, field: 'start' | 'end' | 'range' }

export const DefaultYearBounds: IYearBounds = {
    minYear: 1900,
    maxYear: 2100,
}

export const MillisPerDay = 86_400_000

export const todayUTCMidnight = (): number => {
    const now = new Date()
    return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
}

export const firstDayOfMonthMillis = (millis: number): number => {
    const parts = fromUTCMidnight(millis)
    return Date.UTC(parts.year, parts.month - 1, 1)
}

export const isLeapYear = (year: number): boolean => {
    if (!Number.isInteger(year)) throw new Error('Year must be an integer')
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

export const daysInMonth = (year: number) => (month: number): number => {
    if (!Number.isInteger(year) || !Number.isInteger(month)) throw new Error('Year and month must be integers')
    if (month < 1 || month > 12) throw new Error('Month must be in 1..12')
    return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export const toUTCMidnight = (parts: IDateParts): number => {
    if (!Number.isInteger(parts.year) || !Number.isInteger(parts.month) || !Number.isInteger(parts.day)) throw new Error('Date parts must be integers')
    if (parts.month < 1 || parts.month > 12) throw new Error('Month must be in 1..12')
    const dim = daysInMonth(parts.year)(parts.month)
    if (parts.day < 1 || parts.day > dim) throw new Error('Day out of range for month')
    return Date.UTC(parts.year, parts.month - 1, parts.day)
}

export const fromUTCMidnight = (millis: number): IDateParts => {
    if (!Number.isInteger(millis)) throw new Error('Millis must be an integer')
    const d = new Date(millis)
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }
}

export const addMonths = (millis: number) => (delta: number): number => {
    if (!Number.isInteger(millis) || !Number.isInteger(delta)) throw new Error('Millis and delta must be integers')
    const parts = fromUTCMidnight(millis)
    const total = (parts.year * 12 + (parts.month - 1)) + delta
    const year = Math.floor(total / 12)
    const month = (((total % 12) + 12) % 12) + 1
    const dim = daysInMonth(year)(month)
    return toUTCMidnight({ year, month, day: Math.min(parts.day, dim) })
}

export const isSameDay = (a: number) => (b: number): boolean => {
    if (!Number.isInteger(a) || !Number.isInteger(b)) throw new Error('Millis must be integers')
    return a === b
}

export const isDateInBounds = (bounds: IDateBounds) => (millis: number): boolean => {
    if (!Number.isInteger(millis)) throw new Error('Millis must be an integer')
    if (bounds.min !== null && millis < bounds.min) return false
    if (bounds.max !== null && millis > bounds.max) return false
    return true
}

export const isInRange = (millis: number) => (start: number | null, end: number | null): boolean =>
    isDateInBounds({ min: start, max: end })(millis)

export const clampDateToBounds = (bounds: IDateBounds) => (millis: number): number => {
    if (!Number.isInteger(millis)) throw new Error('Millis must be an integer')
    if (bounds.min !== null && millis < bounds.min) return bounds.min
    if (bounds.max !== null && millis > bounds.max) return bounds.max
    return millis
}

export const clampDay = (millis: number) => (min: number | null, max: number | null): number =>
    clampDateToBounds({ min, max })(millis)

export const isYearSelectable = (ctx: IDateSelectabilityContext) => (year: number): boolean => {
    if (!Number.isInteger(year)) throw new Error('Year must be an integer')
    if (ctx.bounds.min !== null && year < fromUTCMidnight(ctx.bounds.min).year) return false
    if (ctx.bounds.max !== null && year > fromUTCMidnight(ctx.bounds.max).year) return false
    if (ctx.selectableDates?.isSelectableYear && !ctx.selectableDates.isSelectableYear(year)) return false
    return true
}

export const isDateSelectable = (ctx: IDateSelectabilityContext) => (millis: number): boolean => {
    if (!isDateInBounds(ctx.bounds)(millis)) return false
    const parts = fromUTCMidnight(millis)
    if (ctx.selectableDates?.isSelectableYear && !ctx.selectableDates.isSelectableYear(parts.year)) return false
    if (ctx.selectableDates?.isSelectableDate && !ctx.selectableDates.isSelectableDate(millis)) return false
    return true
}

export const resolveYearBounds = (bounds: IDateBounds) => (yearRange: IYearBounds): IYearBounds => {
    if (!Number.isInteger(yearRange.minYear) || !Number.isInteger(yearRange.maxYear)) {
        throw new Error('Year range bounds must be integers')
    }
    if (yearRange.maxYear < yearRange.minYear) {
        throw new Error('maxYear must be >= minYear')
    }
    const minYear = bounds.min !== null ? Math.max(yearRange.minYear, fromUTCMidnight(bounds.min).year) : yearRange.minYear
    const maxYear = bounds.max !== null ? Math.min(yearRange.maxYear, fromUTCMidnight(bounds.max).year) : yearRange.maxYear
    if (maxYear < minYear) {
        return { minYear: bounds.min !== null ? fromUTCMidnight(bounds.min).year : yearRange.minYear, maxYear: bounds.max !== null ? fromUTCMidnight(bounds.max).year : yearRange.maxYear }
    }
    return { minYear, maxYear }
}

/**
 * Builds 6x7 calendar grid for the displayed month. Weeks start on
 * `firstDayOfWeek` (0 = Sunday .. 6 = Saturday, CLDR locale driven).
 */
export const buildMonthGrid = (displayedMillis: number) => (firstDayOfWeek: number) => (isDisabled: (millis: number) => boolean): ICalendarCell[][] => {
    if (!Number.isInteger(displayedMillis)) throw new Error('Displayed millis must be an integer')
    if (!Number.isInteger(firstDayOfWeek) || firstDayOfWeek < 0 || firstDayOfWeek > 6) throw new Error('firstDayOfWeek must be 0..6')
    const parts = fromUTCMidnight(displayedMillis)
    const firstOfMonth = toUTCMidnight({ year: parts.year, month: parts.month, day: 1 })
    const firstWeekday = new Date(firstOfMonth).getUTCDay()
    const lead = (firstWeekday - firstDayOfWeek + 7) % 7
    const startMillis = firstOfMonth - lead * MillisPerDay
    const weeks: ICalendarCell[][] = []
    for (let w = 0; w < 6; w++) {
        const row: ICalendarCell[] = []
        for (let d = 0; d < 7; d++) {
            const millis = startMillis + (w * 7 + d) * MillisPerDay
            const cellParts = fromUTCMidnight(millis)
            row.push({ millis, inMonth: cellParts.month === parts.month, disabled: isDisabled(millis) })
        }
        weeks.push(row)
    }
    return weeks
}

export const buildYearRange = (bounds: IYearBounds): number[] => {
    if (!Number.isInteger(bounds.minYear) || !Number.isInteger(bounds.maxYear)) throw new Error('Years must be integers')
    if (bounds.maxYear < bounds.minYear) throw new Error('maxYear must be >= minYear')
    const years: number[] = []
    for (let y = bounds.minYear; y <= bounds.maxYear; y++) years.push(y)
    return years
}

export const buildYearList = (minYear: number) => (maxYear: number): number[] =>
    buildYearRange({ minYear, maxYear })

export const formatISODate = (millis: number): string => {
    const parts = fromUTCMidnight(millis)
    const m = String(parts.month).padStart(2, '0')
    const d = String(parts.day).padStart(2, '0')
    return `${parts.year}-${m}-${d}`
}

export const parseISODate = (value: string): number => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
    if (!match) throw new Error('Date must be YYYY-MM-DD')
    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])
    return toUTCMidnight({ year, month, day })
}

/**
 * Formats UTC-midnight millis using `Intl.DateTimeFormat` for the given `locale`
 * (defaults to `'en-US'` zero-padded `MM/DD/YYYY`; submit values stay ISO via `formatISODate`).
 */
export const formatLocaleDate = (millis: number, locale = 'en-US'): string => {
    return formatLocalizedDate(locale)(millis)
}

export const parseLocaleDate = (value: string, locale = 'en-US'): number => {
    return parseLocalizedDate(locale)(value)
}

/**
 * Accepts locale-formatted input first, then ISO `YYYY-MM-DD`
 * so programmatic ISO strings work across locales.
 */
export const parseDateInput = (value: string, locale = 'en-US'): number => {
    const trimmed = value.trim()
    if (trimmed === '') throw new Error('Date must not be empty')
    try {
        return parseLocalizedDate(locale)(trimmed)
    } catch (localeError) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
            return parseISODate(trimmed)
        }
        throw localeError
    }
}

export const validateDateInput = (ctx: IDateValidationContext) => (raw: string): DateInputValidationResult => {
    const trimmed = raw.trim()
    if (trimmed === '') return { valid: true, value: null }
    let millis: number
    try {
        millis = parseDateInput(trimmed, ctx.locale)
    } catch {
        return { valid: false, reason: 'invalid-format' }
    }
    if (!isDateInBounds(ctx.bounds)(millis)) return { valid: false, reason: 'out-of-range' }
    if (!isDateSelectable(ctx)(millis)) return { valid: false, reason: 'not-selectable' }
    return { valid: true, value: millis }
}

export const validateDateRangeInput = (ctx: IDateValidationContext) => (input: IDateRangeInput): DateRangeInputValidationResult => {
    const startResult = validateDateInput(ctx)(input.startText)
    if (!startResult.valid) return { valid: false, reason: startResult.reason, field: 'start' }
    const endResult = validateDateInput(ctx)(input.endText)
    if (!endResult.valid) return { valid: false, reason: endResult.reason, field: 'end' }
    if (startResult.value !== null && endResult.value !== null && startResult.value > endResult.value) {
        return { valid: false, reason: 'invalid-range', field: 'range' }
    }
    return { valid: true, range: { start: startResult.value, end: endResult.value } }
}
