/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
    applyRangeDaySelection,
    buildStackedMonthList,
    computeDayCellState,
    formatAnnouncementDate,
    formatDateHeadline,
    formatInputHeadline,
    formatLongMonthName,
    formatShortMonthName,
    normalizeDateRange,
    parseDateFormState,
    resolveGridNavigation,
    resolveVisibleMonthWeeks,
    serializeDateFormValue,
    shouldShowClearButton,
} from './date-picker-logic'
import { buildMonthGrid, MillisPerDay, toUTCMidnight } from './date-utils'

const DayMillisArb = fc.integer({ min: -30_000, max: 30_000 }).map((dayOffset) => dayOffset * MillisPerDay)

describe('date-picker-logic', () => {
    it('normalizes date ranges so start <= end when both bounds exist', () => {
        fc.assert(
            fc.property(DayMillisArb, DayMillisArb, (a, b) => {
                const normalized = normalizeDateRange(a, b)
                expect(normalized.start).toBe(Math.min(a, b))
                expect(normalized.end).toBe(Math.max(a, b))
                expect(normalizeDateRange(normalized.start, normalized.end)).toEqual(normalized)
            }),
        )
        expect(normalizeDateRange(null, 0)).toEqual({ start: null, end: 0 })
        expect(normalizeDateRange(0, null)).toEqual({ start: 0, end: null })
        expect(() => normalizeDateRange(1.5, null)).toThrowError('Range start must be an integer')
        expect(() => normalizeDateRange(null, 1.5)).toThrowError('Range end must be an integer')
    })

    it.each([
        [{ start: null, end: null }, 10, { start: 10, end: null }],
        [{ start: 10, end: 20 }, 30, { start: 30, end: null }],
        [{ start: 10, end: null }, 10, { start: null, end: null }],
        [{ start: 20, end: null }, 10, { start: 10, end: 20 }],
        [{ start: 10, end: null }, 25, { start: 10, end: 25 }],
    ])('transitions range selection %o on click %i -> %o', (current, clicked, expected) => {
        expect(applyRangeDaySelection(current)(clicked)).toEqual(expected)
    })

    it('always yields ordered ranges from applyRangeDaySelection', () => {
        fc.assert(
            fc.property(DayMillisArb, DayMillisArb, (first, second) => {
                const afterFirst = applyRangeDaySelection({ start: null, end: null })(first)
                expect(afterFirst).toEqual({ start: first, end: null })
                const afterSecond = applyRangeDaySelection(afterFirst)(second)
                if (first === second) {
                    expect(afterSecond).toEqual({ start: null, end: null })
                } else {
                    expect(afterSecond.start).toBe(Math.min(first, second))
                    expect(afterSecond.end).toBe(Math.max(first, second))
                }
            }),
        )
        expect(() => applyRangeDaySelection({ start: null, end: null })(1.5)).toThrowError('Millis must be an integer')
    })

    it('round-trips form serialization and restoration for single and range modes', () => {
        const BoundedDayArb = fc.integer({ min: 1970, max: 2099 }).chain((year) =>
            fc.integer({ min: 1, max: 12 }).chain((month) =>
                fc.integer({ min: 1, max: 28 }).map((day) => toUTCMidnight({ year, month, day })),
            ),
        )
        fc.assert(
            fc.property(BoundedDayArb, BoundedDayArb, (a, b) => {
                const singleVal = serializeDateFormValue('single')({ value: a, range: { start: null, end: null } })
                expect(singleVal).not.toBeNull()
                expect(parseDateFormState('single')(singleVal!)).toEqual({ value: a, range: { start: null, end: null } })

                const start = Math.min(a, b)
                const end = Math.max(a, b)
                const rangeVal = serializeDateFormValue('range')({ value: null, range: { start, end } })
                expect(rangeVal).not.toBeNull()
                expect(parseDateFormState('range')(rangeVal!)).toEqual({ value: null, range: { start, end } })
            }),
            { numRuns: 60 },
        )
        expect(serializeDateFormValue('range')({ value: null, range: { start: 0, end: null } })).toBeNull()
        expect(parseDateFormState('range')('2026-05-10,2026-05-01')).toBeNull()
        expect(parseDateFormState('single')('invalid')).toBeNull()
    })

    it('filters trailing outside-month weeks only when showOutsideDays is false', () => {
        // August 2025 starts on Friday -> 31 days fit in 6 weeks? Actually Aug 1 2025 is Friday (col 5), 31 days = 2 + 28 + 1 = 31 -> 6 rows, or May 2026 (Fri, 31 days -> 6 rows)
        // February 2026 starts on Sunday (col 0) and has 28 days -> exactly 4 weeks, rows 5 and 6 are all outside!
        const feb2026 = toUTCMidnight({ year: 2026, month: 2, day: 1 })
        const weeks = buildMonthGrid(feb2026)(0)(() => false)
        expect(resolveVisibleMonthWeeks(weeks, true).length).toBe(6)
        expect(resolveVisibleMonthWeeks(weeks, false).length).toBe(4)
    })

    it('builds stacked month lists with minimum count 1', () => {
        const jan = toUTCMidnight({ year: 2026, month: 1, day: 1 })
        expect(buildStackedMonthList(jan, 0)).toEqual([jan])
        expect(buildStackedMonthList(jan, 3.8)).toEqual([
            toUTCMidnight({ year: 2026, month: 1, day: 1 }),
            toUTCMidnight({ year: 2026, month: 2, day: 1 }),
            toUTCMidnight({ year: 2026, month: 3, day: 1 }),
        ])
        expect(() => buildStackedMonthList(1.5, 2)).toThrowError('Start month millis must be an integer')
        expect(() => buildStackedMonthList(jan, Number.NaN)).toThrowError('Month count must be finite')
    })

    it('computes day cell state for single and range selections', () => {
        const aug10 = toUTCMidnight({ year: 2025, month: 8, day: 10 })
        const aug12 = toUTCMidnight({ year: 2025, month: 8, day: 12 })
        const aug15 = toUTCMidnight({ year: 2025, month: 8, day: 15 })
        const singleState = computeDayCellState({
            cell: { millis: aug10, inMonth: true, disabled: false },
            selection: 'single',
            firstDayOfWeek: 0,
            todayMillis: aug12,
            pendingValue: aug10,
            pendingStart: null,
            pendingEnd: null,
        })
        expect(singleState.isSelected).toBe(true)
        expect(singleState.isToday).toBe(false)
        expect(singleState.isFocusable).toBe(true)
        expect(singleState.dayOfMonth).toBe(10)

        const midRangeState = computeDayCellState({
            cell: { millis: aug12, inMonth: true, disabled: false },
            selection: 'range',
            firstDayOfWeek: 1,
            todayMillis: aug10,
            pendingValue: null,
            pendingStart: aug10,
            pendingEnd: aug15,
        })
        expect(midRangeState.inRange).toBe(true)
        expect(midRangeState.isStart).toBe(false)
        expect(midRangeState.isEnd).toBe(false)
        expect(midRangeState.rangePending).toBe(false)
    })

    it.each([
        ['Enter', false, { type: 'select', millis: toUTCMidnight({ year: 2025, month: 8, day: 13 }) }],
        [' ', false, { type: 'select', millis: toUTCMidnight({ year: 2025, month: 8, day: 13 }) }],
        ['ArrowLeft', false, { type: 'move', targetMillis: toUTCMidnight({ year: 2025, month: 8, day: 12 }) }],
        ['ArrowRight', false, { type: 'move', targetMillis: toUTCMidnight({ year: 2025, month: 8, day: 14 }) }],
        ['ArrowUp', false, { type: 'move', targetMillis: toUTCMidnight({ year: 2025, month: 8, day: 6 }) }],
        ['ArrowDown', false, { type: 'move', targetMillis: toUTCMidnight({ year: 2025, month: 8, day: 20 }) }],
        ['Home', false, { type: 'move', targetMillis: toUTCMidnight({ year: 2025, month: 8, day: 10 }) }],
        ['End', false, { type: 'move', targetMillis: toUTCMidnight({ year: 2025, month: 8, day: 16 }) }],
        ['PageUp', false, { type: 'page', targetMillis: toUTCMidnight({ year: 2025, month: 7, day: 13 }), deltaMonths: -1 }],
        ['PageDown', false, { type: 'page', targetMillis: toUTCMidnight({ year: 2025, month: 9, day: 13 }), deltaMonths: 1 }],
        ['PageUp', true, { type: 'page', targetMillis: toUTCMidnight({ year: 2024, month: 8, day: 13 }), deltaMonths: -12 }],
        ['PageDown', true, { type: 'page', targetMillis: toUTCMidnight({ year: 2026, month: 8, day: 13 }), deltaMonths: 12 }],
        ['Escape', false, { type: 'none' }],
    ])('resolves grid key %s (shift=%s) deterministically', (key, shiftKey, expected) => {
        const aug13 = toUTCMidnight({ year: 2025, month: 8, day: 13 }) // Wednesday
        expect(resolveGridNavigation({
            currentMillis: aug13,
            key,
            shiftKey,
            firstDayOfWeek: 0,
            selectability: { bounds: { min: null, max: null } },
        })).toEqual(expected)
    })

    it('blocks Arrow navigation onto unselectable dates and validates grid arguments', () => {
        const aug13 = toUTCMidnight({ year: 2025, month: 8, day: 13 })
        expect(resolveGridNavigation({
            currentMillis: aug13,
            key: 'ArrowRight',
            shiftKey: false,
            firstDayOfWeek: 0,
            selectability: { bounds: { min: null, max: aug13 } },
        })).toEqual({ type: 'none' })
        expect(() => resolveGridNavigation({
            currentMillis: 1.5,
            key: 'ArrowRight',
            shiftKey: false,
            firstDayOfWeek: 0,
            selectability: { bounds: { min: null, max: null } },
        })).toThrowError('Current millis must be an integer')
        expect(() => resolveGridNavigation({
            currentMillis: aug13,
            key: 'ArrowRight',
            shiftKey: false,
            firstDayOfWeek: 7,
            selectability: { bounds: { min: null, max: null } },
        })).toThrowError('firstDayOfWeek must be 0..6')
    })

    it('formats announcements, month labels, headlines, and clear visibility', () => {
        const aug17 = toUTCMidnight({ year: 2025, month: 8, day: 17 })
        const aug1 = toUTCMidnight({ year: 2025, month: 8, day: 1 })
        expect(formatAnnouncementDate('en-US')(aug17)).toBe('August 17, 2025')
        expect(() => formatAnnouncementDate('en-US')(1.5)).toThrowError('Millis must be an integer')
        expect(formatShortMonthName('en-US')(aug1)).toBe('Aug')
        expect(formatLongMonthName('en-US')(aug1)).toBe('August 2025')

        expect(formatDateHeadline({
            headline: 'Custom',
            selection: 'single',
            locale: 'en-US',
            pendingValue: aug17,
            pendingStart: null,
            pendingEnd: null,
            pendingMonth: aug1,
        })).toBe('Custom')
        expect(formatDateHeadline({
            headline: '',
            selection: 'range',
            locale: 'en-US',
            pendingValue: null,
            pendingStart: aug17,
            pendingEnd: null,
            pendingMonth: aug1,
        })).toBe('Aug 17 – …')
        expect(formatDateHeadline({
            headline: '',
            selection: 'range',
            locale: 'en-US',
            pendingValue: null,
            pendingStart: null,
            pendingEnd: null,
            pendingMonth: aug1,
        })).toBe('2025')
        expect(formatInputHeadline({
            headline: 'Pick',
            selection: 'single',
            enterDateLabel: 'Enter date',
            enterDatesLabel: 'Enter dates',
        })).toBe('Pick')
        expect(shouldShowClearButton({ showClearButton: false, variant: 'modal', displayMode: 'calendar' })).toBe(false)
    })
})
