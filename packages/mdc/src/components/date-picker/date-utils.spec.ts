/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import {
    addMonths,
    buildMonthGrid,
    buildYearList,
    buildYearRange,
    clampDateToBounds,
    daysInMonth,
    formatISODate,
    formatLocaleDate,
    fromUTCMidnight,
    isDateInBounds,
    isDateSelectable,
    isInRange,
    isLeapYear,
    parseDateInput,
    parseISODate,
    parseLocaleDate,
    toUTCMidnight,
    validateDateInput,
    validateDateRangeInput,
} from './internal/date-utils'

describe('date-utils', () => {
    it('detects leap years per Gregorian rules', () => {
        expect(isLeapYear(2024)).toBe(true)
        expect(isLeapYear(1900)).toBe(false)
        expect(isLeapYear(2000)).toBe(true)
        expect(isLeapYear(2025)).toBe(false)
    })

    it('computes days in month including February leap', () => {
        expect(daysInMonth(2024)(2)).toBe(29)
        expect(daysInMonth(2025)(2)).toBe(28)
        expect(daysInMonth(2026)(10)).toBe(31)
        expect(daysInMonth(2026)(9)).toBe(30)
    })

    it('round-trips UTC midnight millis', () => {
        const millis = toUTCMidnight({ year: 2026, month: 10, day: 5 })
        expect(millis).toBe(Date.UTC(2026, 9, 5))
        expect(fromUTCMidnight(millis)).toEqual({ year: 2026, month: 10, day: 5 })
    })

    it('rejects invalid dates explicitly', () => {
        expect(() => toUTCMidnight({ year: 2026, month: 13, day: 1 })).toThrowError()
        expect(() => toUTCMidnight({ year: 2026, month: 2, day: 30 })).toThrowError()
        expect(() => parseISODate('not-a-date')).toThrowError()
    })

    it('adds months with end-of-month clamping', () => {
        const jan31 = toUTCMidnight({ year: 2026, month: 1, day: 31 })
        expect(formatISODate(addMonths(jan31)(1))).toBe('2026-02-28')
        const dec = toUTCMidnight({ year: 2026, month: 12, day: 15 })
        expect(formatISODate(addMonths(dec)(1))).toBe('2027-01-15')
    })

    it('builds 6x7 grid starting on firstDayOfWeek', () => {
        const oct2026 = toUTCMidnight({ year: 2026, month: 10, day: 1 })
        const grid = buildMonthGrid(oct2026)(0)(() => false)
        expect(grid.length).toBe(6)
        expect(grid[0]?.length).toBe(7)
        const flat = grid.flat()
        expect(flat.filter((c) => c.inMonth).length).toBe(31)
    })

    it('builds year list inclusively', () => {
        expect(buildYearList(2020)(2022)).toEqual([2020, 2021, 2022])
        expect(() => buildYearList(2025)(2020)).toThrowError()
    })

    it('checks range inclusion with null bounds', () => {
        const day = toUTCMidnight({ year: 2026, month: 6, day: 15 })
        expect(isInRange(day)(null, null)).toBe(true)
        expect(isInRange(day)(day, day)).toBe(true)
        expect(isInRange(day)(day + 1, null)).toBe(false)
    })

    it('formats and parses ISO dates', () => {
        const millis = toUTCMidnight({ year: 2026, month: 1, day: 9 })
        expect(formatISODate(millis)).toBe('2026-01-09')
        expect(parseISODate('2026-01-09')).toBe(millis)
    })

    it('formats zero-padded locale dates for MD3E fields', () => {
        const millis = toUTCMidnight({ year: 2025, month: 8, day: 17 })
        expect(formatLocaleDate(millis)).toBe('08/17/2025')
        expect(parseLocaleDate('08/17/2025')).toBe(millis)
        expect(() => parseLocaleDate('2025-08-17')).toThrowError()
        expect(() => parseLocaleDate('13/01/2025')).toThrowError()
    })

    it('accepts locale input with ISO fallback', () => {
        const millis = toUTCMidnight({ year: 2025, month: 8, day: 17 })
        expect(parseDateInput('08/17/2025')).toBe(millis)
        expect(parseDateInput('2025-08-17')).toBe(millis)
        expect(() => parseDateInput('')).toThrowError()
        expect(() => parseDateInput('tomorrow')).toThrowError()
    })

    it('evaluates IDateBounds, IYearBounds, and ISelectableDates without data clumps', () => {
        const d1 = toUTCMidnight({ year: 2025, month: 8, day: 10 })
        const d2 = toUTCMidnight({ year: 2025, month: 8, day: 15 })
        const d3 = toUTCMidnight({ year: 2025, month: 8, day: 20 })
        expect(isDateInBounds({ min: d1, max: d3 })(d2)).toBe(true)
        expect(isDateInBounds({ min: d2, max: d3 })(d1)).toBe(false)
        expect(clampDateToBounds({ min: d2, max: d3 })(d1)).toBe(d2)
        expect(buildYearRange({ minYear: 2024, maxYear: 2026 })).toEqual([2024, 2025, 2026])
        expect(() => buildYearRange({ minYear: 2026, maxYear: 2024 })).toThrowError()

        // Weekends disabled via selectableDates
        const sat = toUTCMidnight({ year: 2025, month: 8, day: 16 })
        const mon = toUTCMidnight({ year: 2025, month: 8, day: 18 })
        const weekdaysOnly = {
            isSelectableDate: (millis: number) => {
                const dow = new Date(millis).getUTCDay()
                return dow !== 0 && dow !== 6
            },
        }
        expect(isDateSelectable({ bounds: { min: null, max: null }, selectableDates: weekdaysOnly })(sat)).toBe(false)
        expect(isDateSelectable({ bounds: { min: null, max: null }, selectableDates: weekdaysOnly })(mon)).toBe(true)
    })

    it('validates single and range date inputs into discriminated ADTs', () => {
        const min = toUTCMidnight({ year: 2025, month: 8, day: 1 })
        const max = toUTCMidnight({ year: 2025, month: 8, day: 31 })
        const ctx = { locale: 'en-US', bounds: { min, max } }

        expect(validateDateInput(ctx)('08/17/2025')).toEqual({ valid: true, value: toUTCMidnight({ year: 2025, month: 8, day: 17 }) })
        expect(validateDateInput(ctx)('')).toEqual({ valid: true, value: null })
        expect(validateDateInput(ctx)('not-a-date')).toMatchObject({ valid: false, reason: 'invalid-format' })
        expect(validateDateInput(ctx)('09/01/2025')).toMatchObject({ valid: false, reason: 'out-of-range' })

        const rangeOk = validateDateRangeInput(ctx)({ startText: '08/10/2025', endText: '08/20/2025' })
        expect(rangeOk).toEqual({
            valid: true,
            range: { start: toUTCMidnight({ year: 2025, month: 8, day: 10 }), end: toUTCMidnight({ year: 2025, month: 8, day: 20 }) },
        })
        const rangeOrderErr = validateDateRangeInput(ctx)({ startText: '08/20/2025', endText: '08/10/2025' })
        expect(rangeOrderErr).toMatchObject({ valid: false, reason: 'invalid-range' })
    })
})
