/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
    buildDialOptions,
    formatDefaultDialUnitAria,
    formatTimeInputTexts,
    formatTimeSelectorLabels,
    resolveDialPointerTime,
    resolveDialTrackLength,
    resolveShortestHandAngle,
    resolveTargetHandAngle,
    resolveTimeHeadline,
    restoreTimeFormState,
    serializeTimeFormValue,
    stepDialTime,
} from './time-picker-logic'
import {
    angleForHour,
    angleForMinute,
    DefaultDialGeometry,
    hourOfPeriod,
    isInnerRing24Hour,
    positionOnDial,
} from './time-utils'

const HourArb = fc.integer({ min: 0, max: 23 })
const MinuteArb = fc.integer({ min: 0, max: 59 })
const TimeArb = fc.record({ hour: HourArb, minute: MinuteArb })

describe('time-picker-logic', () => {
    it('maintains shortest-arc hand continuity (|delta| <= 180 and congruent mod 360) via fast-check', () => {
        fc.assert(
            fc.property(
                fc.double({ min: -1080, max: 1080, noNaN: true, noDefaultInfinity: true }),
                fc.integer({ min: 0, max: 359 }),
                (prev, target) => {
                    const next = resolveShortestHandAngle(prev, target)
                    expect(Math.abs(next - prev)).toBeLessThanOrEqual(180 + 1e-9)
                    const modDiff = (((next - target) % 360) + 360) % 360
                    expect(Math.min(modDiff, 360 - modDiff)).toBeCloseTo(0, 8)
                },
            ),
        )
        expect(resolveShortestHandAngle(null, 90)).toBe(90)
        expect(resolveShortestHandAngle(330, 30)).toBe(390)
        expect(resolveShortestHandAngle(30, 330)).toBe(-30)
        expect(() => resolveShortestHandAngle(null, Number.NaN)).toThrowError('Target angle must be finite')
        expect(() => resolveShortestHandAngle(Number.POSITIVE_INFINITY, 0)).toThrowError('Previous angle must be finite')
    })

    it('resolves target hand angle and track length across 12h/24h and hour/minute modes', () => {
        expect(resolveTargetHandAngle({ time: { hour: 15, minute: 45 }, selection: 'hour', is24Hour: false })).toBe(90)
        expect(resolveTargetHandAngle({ time: { hour: 15, minute: 45 }, selection: 'minute', is24Hour: true })).toBe(270)

        expect(resolveDialTrackLength({ geometry: DefaultDialGeometry, is24Hour: true, selection: 'hour', hour: 0 })).toBe(DefaultDialGeometry.innerRadius)
        expect(resolveDialTrackLength({ geometry: DefaultDialGeometry, is24Hour: true, selection: 'hour', hour: 15 })).toBe(DefaultDialGeometry.innerRadius)
        expect(resolveDialTrackLength({ geometry: DefaultDialGeometry, is24Hour: true, selection: 'hour', hour: 12 })).toBe(DefaultDialGeometry.outerRadius)
        expect(resolveDialTrackLength({ geometry: DefaultDialGeometry, is24Hour: false, selection: 'hour', hour: 15 })).toBe(DefaultDialGeometry.outerRadius)
        expect(resolveDialTrackLength({ geometry: DefaultDialGeometry, is24Hour: true, selection: 'minute', hour: 15 })).toBe(DefaultDialGeometry.outerRadius)
        expect(() => resolveDialTrackLength({ geometry: DefaultDialGeometry, is24Hour: true, selection: 'hour', hour: 24 })).toThrowError('Hour must be 0..23')
    })

    it('inverts dial positions back to exact hours/minutes via resolveDialPointerTime', () => {
        fc.assert(
            fc.property(HourArb, MinuteArb, (hour, minute) => {
                // Minute selection
                const minPt = positionOnDial({ angle: angleForMinute(minute), radius: DefaultDialGeometry.outerRadius })
                expect(resolveDialPointerTime({
                    offsetX: minPt.x,
                    offsetY: minPt.y,
                    geometry: DefaultDialGeometry,
                    is24Hour: true,
                    selection: 'minute',
                    currentTime: { hour, minute: 0 },
                })).toEqual({ hour, minute })

                // 24h hour selection (inner vs outer radius)
                const inner = isInnerRing24Hour(hour)
                const radius = inner ? DefaultDialGeometry.innerRadius : DefaultDialGeometry.outerRadius
                const h24Pt = positionOnDial({ angle: angleForHour(hour)(true, inner), radius })
                expect(resolveDialPointerTime({
                    offsetX: h24Pt.x,
                    offsetY: h24Pt.y,
                    geometry: DefaultDialGeometry,
                    is24Hour: true,
                    selection: 'hour',
                    currentTime: { hour: 0, minute },
                })).toEqual({ hour, minute })

                // 12h hour selection preserves period
                const h12Pt = positionOnDial({ angle: angleForHour(hour)(false), radius: DefaultDialGeometry.outerRadius })
                const basePeriodHour = hour >= 12 ? 12 : 0
                expect(resolveDialPointerTime({
                    offsetX: h12Pt.x,
                    offsetY: h12Pt.y,
                    geometry: DefaultDialGeometry,
                    is24Hour: false,
                    selection: 'hour',
                    currentTime: { hour: basePeriodHour, minute },
                })).toEqual({ hour, minute })
            }),
        )
    })

    it.each([
        [{ hour: 23, minute: 15 }, 'hour' as const, 'ArrowUp', false, { hour: 0, minute: 15 }],
        [{ hour: 0, minute: 15 }, 'hour' as const, 'ArrowDown', false, { hour: 23, minute: 15 }],
        [{ hour: 5, minute: 15 }, 'hour' as const, 'ArrowRight', false, { hour: 6, minute: 15 }],
        [{ hour: 5, minute: 15 }, 'hour' as const, 'ArrowLeft', false, { hour: 4, minute: 15 }],
        [{ hour: 5, minute: 58 }, 'minute' as const, 'ArrowUp', true, { hour: 5, minute: 3 }],
        [{ hour: 5, minute: 2 }, 'minute' as const, 'ArrowDown', true, { hour: 5, minute: 57 }],
        [{ hour: 5, minute: 10 }, 'minute' as const, 'ArrowRight', false, { hour: 5, minute: 11 }],
        [{ hour: 5, minute: 10 }, 'minute' as const, 'ArrowLeft', false, { hour: 5, minute: 9 }],
        [{ hour: 5, minute: 10 }, 'hour' as const, 'Enter', false, null],
        [{ hour: 5, minute: 10 }, 'minute' as const, 'Escape', false, null],
    ])('steps dial time %o (%s, %s, shift=%s) -> %o', (currentTime, selection, key, shiftKey, expected) => {
        expect(stepDialTime({ currentTime, selection, key, shiftKey })).toEqual(expected)
    })

    it('round-trips form serialization and restoration via fast-check', () => {
        fc.assert(
            fc.property(TimeArb, (time) => {
                const serialized = serializeTimeFormValue(time)
                expect(serialized).toMatch(/^\d{2}:\d{2}$/)
                expect(restoreTimeFormState(serialized)).toEqual(time)
            }),
        )
        expect(restoreTimeFormState('invalid')).toBeNull()
        expect(restoreTimeFormState('24:00')).toBeNull()
    })

    it('formats selector/input texts, headlines, dial option lists, and aria labels', () => {
        expect(formatTimeInputTexts({ hour: 0, minute: 5 })(false)).toEqual({ hourText: '12', minuteText: '05' })
        expect(formatTimeInputTexts({ hour: 0, minute: 5 })(true)).toEqual({ hourText: '00', minuteText: '05' })
        expect(formatTimeSelectorLabels({ hour: 15, minute: 9 })(false)).toEqual({ hourLabel: '03', minuteLabel: '09' })
        expect(formatTimeSelectorLabels({ hour: 15, minute: 9 })(true)).toEqual({ hourLabel: '15', minuteLabel: '09' })

        expect(resolveTimeHeadline({ customHeadline: 'Custom', variant: 'dial', dialHeadline: 'D', inputHeadline: 'I' })).toBe('Custom')
        expect(resolveTimeHeadline({ customHeadline: undefined, variant: 'dial', dialHeadline: 'D', inputHeadline: 'I' })).toBe('D')
        expect(resolveTimeHeadline({ customHeadline: undefined, variant: 'input', dialHeadline: 'D', inputHeadline: 'I' })).toBe('I')

        const minOpts = buildDialOptions({
            selection: 'minute',
            is24Hour: false,
            geometry: DefaultDialGeometry,
            pendingTime: { hour: 9, minute: 15 },
        })
        expect(minOpts.length).toBe(12)
        expect(minOpts.filter((o) => o.selected).map((o) => o.value)).toEqual([15])

        const h24Opts = buildDialOptions({
            selection: 'hour',
            is24Hour: true,
            geometry: DefaultDialGeometry,
            pendingTime: { hour: 0, minute: 0 },
        })
        expect(h24Opts.length).toBe(24)
        expect(h24Opts.filter((o) => o.isInner).length).toBe(12)
        expect(h24Opts.find((o) => o.value === 0)?.label).toBe('00')
        expect(h24Opts.filter((o) => o.selected).map((o) => o.value)).toEqual([0])

        const h12Opts = buildDialOptions({
            selection: 'hour',
            is24Hour: false,
            geometry: DefaultDialGeometry,
            pendingTime: { hour: 15, minute: 0 },
        })
        expect(h12Opts.length).toBe(12)
        expect(h12Opts.filter((o) => o.selected).map((o) => hourOfPeriod(o.value))).toEqual([3])
        expect(h12Opts.find((o) => o.displayValue === 3)?.value).toBe(15)

        expect(formatDefaultDialUnitAria({ locale: 'en-US', unit: 'hour', value: 3, is12HourOclock: true })).toBe("3 o'clock")
        expect(formatDefaultDialUnitAria({ locale: 'de-DE', unit: 'hour', value: 3, is12HourOclock: true })).toContain('3')
        expect(formatDefaultDialUnitAria({ locale: 'en-US', unit: 'minute', value: 15 })).toContain('15')
    })
})
