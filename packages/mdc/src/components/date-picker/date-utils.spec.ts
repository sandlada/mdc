/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
    addMonths,
    buildMonthGrid,
    buildYearList,
    buildYearRange,
    clampDateToBounds,
    clampDay,
    daysInMonth,
    firstDayOfMonthMillis,
    formatISODate,
    formatLocaleDate,
    fromUTCMidnight,
    isDateInBounds,
    isDateSelectable,
    isInRange,
    isLeapYear,
    isSameDay,
    isYearSelectable,
    MillisPerDay,
    parseDateInput,
    parseISODate,
    parseLocaleDate,
    resolveYearBounds,
    todayUTCMidnight,
    toUTCMidnight,
    validateDateInput,
    validateDateRangeInput,
} from './internal/date-utils'

const ValidDatePartsArb = fc.integer({ min: 1900, max: 2100 }).chain((year) =>
    fc.integer({ min: 1, max: 12 }).chain((month) =>
        fc.integer({ min: 1, max: daysInMonth(year)(month) }).map((day) => ({ year, month, day })),
    ),
)

describe('date-utils', () => {
    it.each([
        [1600, true],
        [1900, false],
        [2000, true],
        [2020, true],
        [2024, true],
        [2025, false],
        [2100, false],
    ])('detects leap year %i -> %s per Gregorian rules', (year, expected) => {
        expect(isLeapYear(year)).toBe(expected)
    })

    it.each([Number.NaN, 2024.5, Number.POSITIVE_INFINITY])('throws for non-integer leap year %s', (bad) => {
        expect(() => isLeapYear(bad)).toThrowError('Year must be an integer')
    })

    it.each([
        [2024, 1, 31],
        [2024, 2, 29],
        [2025, 2, 28],
        [2026, 4, 30],
        [2026, 9, 30],
        [2026, 10, 31],
        [2026, 12, 31],
    ])('computes daysInMonth(%i)(%i) = %i', (year, month, expected) => {
        expect(daysInMonth(year)(month)).toBe(expected)
    })

    it.each([
        [2024.5, 1, 'Year and month must be integers'],
        [2024, 1.5, 'Year and month must be integers'],
        [2024, 0, 'Month must be in 1..12'],
        [2024, 13, 'Month must be in 1..12'],
    ])('rejects invalid daysInMonth(%s)(%s)', (year, month, message) => {
        expect(() => daysInMonth(year)(month)).toThrowError(message)
    })

    it('round-trips UTC midnight millis, ISO dates, and locale dates via fast-check', () => {
        fc.assert(
            fc.property(ValidDatePartsArb, (parts) => {
                const millis = toUTCMidnight(parts)
                expect(fromUTCMidnight(millis)).toEqual(parts)
                const iso = formatISODate(millis)
                expect(parseISODate(iso)).toBe(millis)
                expect(parseDateInput(iso, 'en-US')).toBe(millis)
                const us = formatLocaleDate(millis, 'en-US')
                expect(parseLocaleDate(us, 'en-US')).toBe(millis)
                expect(parseDateInput(us, 'en-US')).toBe(millis)
            }),
        )
    })

    it.each(['en-US', 'en-GB', 'de-DE', 'ja-JP'])('round-trips localized formatting and parsing for %s', (locale) => {
        fc.assert(
            fc.property(ValidDatePartsArb, (parts) => {
                const millis = toUTCMidnight(parts)
                const formatted = formatLocaleDate(millis, locale)
                expect(parseLocaleDate(formatted, locale)).toBe(millis)
            }),
            { numRuns: 40 },
        )
    })

    it('rejects invalid dates and non-integer millis explicitly', () => {
        expect(() => toUTCMidnight({ year: 2026, month: 13, day: 1 })).toThrowError('Month must be in 1..12')
        expect(() => toUTCMidnight({ year: 2026, month: 2, day: 30 })).toThrowError('Day out of range for month')
        expect(() => toUTCMidnight({ year: 2026.5, month: 2, day: 1 })).toThrowError('Date parts must be integers')
        expect(() => fromUTCMidnight(123.4)).toThrowError('Millis must be an integer')
        expect(() => parseISODate('not-a-date')).toThrowError('Date must be YYYY-MM-DD')
        expect(() => addMonths(1.5)(1)).toThrowError('Millis and delta must be integers')
        expect(() => isSameDay(1.5)(2)).toThrowError('Millis must be integers')
        expect(() => isDateInBounds({ min: null, max: null })(1.5)).toThrowError('Millis must be an integer')
        expect(() => clampDateToBounds({ min: null, max: null })(1.5)).toThrowError('Millis must be an integer')
    })

    it('adds months with end-of-month clamping and preserves day <= 28 under +k / -k', () => {
        const jan31 = toUTCMidnight({ year: 2026, month: 1, day: 31 })
        expect(formatISODate(addMonths(jan31)(1))).toBe('2026-02-28')
        const jan31Leap = toUTCMidnight({ year: 2024, month: 1, day: 31 })
        expect(formatISODate(addMonths(jan31Leap)(1))).toBe('2024-02-29')
        const dec = toUTCMidnight({ year: 2026, month: 12, day: 15 })
        expect(formatISODate(addMonths(dec)(1))).toBe('2027-01-15')

        fc.assert(
            fc.property(
                fc.integer({ min: 1950, max: 2050 }),
                fc.integer({ min: 1, max: 12 }),
                fc.integer({ min: 1, max: 28 }),
                fc.integer({ min: -36, max: 36 }),
                (year, month, day, delta) => {
                    const start = toUTCMidnight({ year, month, day })
                    const shifted = addMonths(start)(delta)
                    expect(addMonths(shifted)(-delta)).toBe(start)
                },
            ),
        )
    })

    it('computes todayUTCMidnight, firstDayOfMonthMillis, and isSameDay', () => {
        const today = todayUTCMidnight()
        expect(today % MillisPerDay).toBe(0)
        const mid = toUTCMidnight({ year: 2026, month: 5, day: 19 })
        expect(firstDayOfMonthMillis(mid)).toBe(toUTCMidnight({ year: 2026, month: 5, day: 1 }))
        expect(isSameDay(mid)(mid)).toBe(true)
        expect(isSameDay(mid)(mid + MillisPerDay)).toBe(false)
    })

    it.each([0, 1, 2, 3, 4, 5, 6])('builds 6x7 grid starting on firstDayOfWeek=%i with contiguous days', (firstDayOfWeek) => {
        const oct2026 = toUTCMidnight({ year: 2026, month: 10, day: 1 })
        const grid = buildMonthGrid(oct2026)(firstDayOfWeek)((m) => new Date(m).getUTCDate() === 15)
        expect(grid.length).toBe(6)
        expect(grid.every((row) => row.length === 7)).toBe(true)
        const flat = grid.flat()
        expect(flat.filter((c) => c.inMonth).length).toBe(31)
        expect(new Date(flat[0]!.millis).getUTCDay()).toBe(firstDayOfWeek)
        for (let i = 1; i < flat.length; i++) {
            expect(flat[i]!.millis - flat[i - 1]!.millis).toBe(MillisPerDay)
        }
        expect(flat.some((c) => c.disabled)).toBe(true)
    })

    it('rejects invalid buildMonthGrid arguments', () => {
        expect(() => buildMonthGrid(1.5)(0)(() => false)).toThrowError('Displayed millis must be an integer')
        expect(() => buildMonthGrid(0)(-1)(() => false)).toThrowError('firstDayOfWeek must be 0..6')
        expect(() => buildMonthGrid(0)(7)(() => false)).toThrowError('firstDayOfWeek must be 0..6')
    })

    it('builds year list & year bounds inclusively and resolves bounds against min/max', () => {
        expect(buildYearList(2020)(2022)).toEqual([2020, 2021, 2022])
        expect(() => buildYearList(2025)(2020)).toThrowError('maxYear must be >= minYear')
        expect(() => buildYearRange({ minYear: 2020.5, maxYear: 2022 })).toThrowError('Years must be integers')

        const min = toUTCMidnight({ year: 2022, month: 3, day: 1 })
        const max = toUTCMidnight({ year: 2026, month: 8, day: 1 })
        expect(resolveYearBounds({ min, max })({ minYear: 1900, maxYear: 2100 })).toEqual({ minYear: 2022, maxYear: 2026 })
        expect(resolveYearBounds({ min: null, max: null })({ minYear: 2000, maxYear: 2005 })).toEqual({ minYear: 2000, maxYear: 2005 })
        // When user yearRange does not intersect date bounds, fallback to date bounds years
        expect(resolveYearBounds({ min, max })({ minYear: 2030, maxYear: 2040 })).toEqual({ minYear: 2022, maxYear: 2026 })
        expect(() => resolveYearBounds({ min: null, max: null })({ minYear: 2020.5, maxYear: 2025 })).toThrowError('Year range bounds must be integers')
        expect(() => resolveYearBounds({ min: null, max: null })({ minYear: 2025, maxYear: 2020 })).toThrowError('maxYear must be >= minYear')
    })

    it('enforces clampDateToBounds, clampDay, and isInRange invariants via fast-check', () => {
        fc.assert(
            fc.property(
                ValidDatePartsArb,
                ValidDatePartsArb,
                ValidDatePartsArb,
                (a, b, target) => {
                    const mA = toUTCMidnight(a)
                    const mB = toUTCMidnight(b)
                    const min = Math.min(mA, mB)
                    const max = Math.max(mA, mB)
                    const d = toUTCMidnight(target)
                    const clamped = clampDateToBounds({ min, max })(d)
                    expect(isDateInBounds({ min, max })(clamped)).toBe(true)
                    expect(clampDateToBounds({ min, max })(clamped)).toBe(clamped)
                    expect(clampDay(d)(min, max)).toBe(clamped)
                    expect(isInRange(clamped)(min, max)).toBe(true)
                },
            ),
        )
        const d = toUTCMidnight({ year: 2026, month: 6, day: 15 })
        expect(clampDateToBounds({ min: null, max: null })(d)).toBe(d)
        expect(isInRange(d)(null, null)).toBe(true)
        expect(isInRange(d)(d + 1, null)).toBe(false)
        expect(isInRange(d)(null, d - 1)).toBe(false)
    })

    it('evaluates isYearSelectable and isDateSelectable with bounds and predicates', () => {
        const min = toUTCMidnight({ year: 2024, month: 5, day: 10 })
        const max = toUTCMidnight({ year: 2026, month: 9, day: 20 })
        const ctx = {
            bounds: { min, max },
            selectableDates: {
                isSelectableYear: (y: number) => y !== 2025,
                isSelectableDate: (m: number) => new Date(m).getUTCDate() !== 13,
            },
        }
        expect(() => isYearSelectable(ctx)(2024.5)).toThrowError('Year must be an integer')
        expect(isYearSelectable(ctx)(2023)).toBe(false)
        expect(isYearSelectable(ctx)(2027)).toBe(false)
        expect(isYearSelectable(ctx)(2025)).toBe(false)
        expect(isYearSelectable(ctx)(2024)).toBe(true)

        expect(isDateSelectable(ctx)(toUTCMidnight({ year: 2024, month: 5, day: 9 }))).toBe(false)
        expect(isDateSelectable(ctx)(toUTCMidnight({ year: 2025, month: 6, day: 1 }))).toBe(false)
        expect(isDateSelectable(ctx)(toUTCMidnight({ year: 2024, month: 6, day: 13 }))).toBe(false)
        expect(isDateSelectable(ctx)(toUTCMidnight({ year: 2024, month: 6, day: 14 }))).toBe(true)
    })

    it('rejects invalid parseLocaleDate / parseDateInput inputs', () => {
        expect(() => parseLocaleDate('2025-08-17', 'en-US')).toThrowError()
        expect(() => parseLocaleDate('13/01/2025', 'en-US')).toThrowError()
        expect(() => parseDateInput('', 'en-US')).toThrowError('Date must not be empty')
        expect(() => parseDateInput('tomorrow', 'en-US')).toThrowError()
    })

    it('validates single and range date inputs into discriminated ADTs', () => {
        const min = toUTCMidnight({ year: 2025, month: 8, day: 1 })
        const max = toUTCMidnight({ year: 2025, month: 8, day: 31 })
        const blocked = toUTCMidnight({ year: 2025, month: 8, day: 13 })
        const ctx = {
            locale: 'en-US',
            bounds: { min, max },
            selectableDates: { isSelectableDate: (m: number) => m !== blocked },
        }

        expect(validateDateInput(ctx)('08/17/2025')).toEqual({ valid: true, value: toUTCMidnight({ year: 2025, month: 8, day: 17 }) })
        expect(validateDateInput(ctx)('')).toEqual({ valid: true, value: null })
        expect(validateDateInput(ctx)('not-a-date')).toEqual({ valid: false, reason: 'invalid-format' })
        expect(validateDateInput(ctx)('09/01/2025')).toEqual({ valid: false, reason: 'out-of-range' })
        expect(validateDateInput(ctx)('08/13/2025')).toEqual({ valid: false, reason: 'not-selectable' })

        const rangeOk = validateDateRangeInput(ctx)({ startText: '08/10/2025', endText: '08/20/2025' })
        expect(rangeOk).toEqual({
            valid: true,
            range: { start: toUTCMidnight({ year: 2025, month: 8, day: 10 }), end: toUTCMidnight({ year: 2025, month: 8, day: 20 }) },
        })
        expect(validateDateRangeInput(ctx)({ startText: 'bad', endText: '08/20/2025' })).toEqual({
            valid: false,
            reason: 'invalid-format',
            field: 'start',
        })
        expect(validateDateRangeInput(ctx)({ startText: '08/10/2025', endText: '09/01/2025' })).toEqual({
            valid: false,
            reason: 'out-of-range',
            field: 'end',
        })
        expect(validateDateRangeInput(ctx)({ startText: '08/20/2025', endText: '08/10/2025' })).toEqual({
            valid: false,
            reason: 'invalid-range',
            field: 'range',
        })
    })
})
