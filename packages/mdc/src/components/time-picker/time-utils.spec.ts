/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
    angleForHour,
    angleForMinute,
    angleFromOffset,
    assertTimeOfDay,
    DefaultDialGeometry,
    formatLocalizedTimeOfDay,
    formatTimeOfDay,
    hourFromAngle,
    hourOfPeriod,
    isInnerRing24Hour,
    isValidHourInput,
    isValidMinuteInput,
    minuteFromAngle,
    pad2,
    parseTimeValue,
    periodOf,
    positionOnDial,
    validateTimeInputs,
    withHourOfPeriod,
    withPeriod,
} from './internal/time-utils'

const HourArb = fc.integer({ min: 0, max: 23 })
const MinuteArb = fc.integer({ min: 0, max: 59 })
const TimeArb = fc.record({ hour: HourArb, minute: MinuteArb })

describe('time-utils', () => {
    it.each([
        [0, 'am', 12, true],
        [1, 'am', 1, false],
        [11, 'am', 11, false],
        [12, 'pm', 12, false],
        [13, 'pm', 1, true],
        [23, 'pm', 11, true],
    ])('derives period, 12h hour, and 24h inner ring for hour=%i', (hour, period, h12, inner) => {
        expect(periodOf(hour)).toBe(period)
        expect(hourOfPeriod(hour)).toBe(h12)
        expect(isInnerRing24Hour(hour)).toBe(inner)
    })

    it('preserves minutes and switches period/hourOfPeriod consistently via fast-check', () => {
        fc.assert(
            fc.property(TimeArb, fc.constantFrom('am' as const, 'pm' as const), fc.integer({ min: 1, max: 12 }), (time, targetPeriod, hour12) => {
                const switched = withPeriod(time)(targetPeriod)
                expect(switched.minute).toBe(time.minute)
                expect(periodOf(switched.hour)).toBe(targetPeriod)
                expect(hourOfPeriod(switched.hour)).toBe(hourOfPeriod(time.hour))

                const updated = withHourOfPeriod(time)(hour12)
                expect(updated.minute).toBe(time.minute)
                expect(periodOf(updated.hour)).toBe(periodOf(time.hour))
                expect(hourOfPeriod(updated.hour)).toBe(hour12)
            }),
        )
    })

    it('round-trips minute/hour dial angles and polar coordinates via fast-check', () => {
        fc.assert(
            fc.property(HourArb, MinuteArb, (hour, minute) => {
                const minAngle = angleForMinute(minute)
                expect(minuteFromAngle(minAngle)).toBe(minute)

                const inner = isInnerRing24Hour(hour)
                const h24Angle = angleForHour(hour)(true, inner)
                expect(hourFromAngle(h24Angle)(true, inner)).toBe(hour)

                const h12Angle = angleForHour(hour)(false)
                expect(hourFromAngle(h12Angle)(false, false)).toBe(hourOfPeriod(hour))
            }),
        )

        fc.assert(
            fc.property(
                fc.integer({ min: 0, max: 359 }),
                fc.double({ min: 10, max: 200, noNaN: true, noDefaultInfinity: true }),
                (angle, radius) => {
                    const pt = positionOnDial({ angle, radius })
                    expect(Math.hypot(pt.x, pt.y)).toBeCloseTo(radius, 6)
                    const recoveredAngle = angleFromOffset(pt.x)(pt.y)
                    const diff = Math.min(Math.abs(recoveredAngle - angle), 360 - Math.abs(recoveredAngle - angle))
                    expect(diff).toBeCloseTo(0, 6)
                },
            ),
        )
    })

    it('maps clock angles and dial geometry for 12h and Figma 24h clock face', () => {
        expect(minuteFromAngle(359)).toBe(0)
        expect(hourFromAngle(0)(true, false)).toBe(12)
        expect(hourFromAngle(90)(true, false)).toBe(3)
        expect(hourFromAngle(0)(true, true)).toBe(0)
        expect(hourFromAngle(240)(true, true)).toBe(20)
        expect(DefaultDialGeometry.size).toBe(256)
        expect(DefaultDialGeometry.outerRadius).toBe(104)
        expect(positionOnDial({ angle: 0, radius: DefaultDialGeometry.outerRadius })).toEqual({ x: 0, y: -104 })
    })

    it.each([
        [{ is24Hour: true, period: 'am' as const }, { hourText: '20', minuteText: '05' }, { valid: true, time: { hour: 20, minute: 5 } }],
        [{ is24Hour: false, period: 'pm' as const }, { hourText: '07', minuteText: '30' }, { valid: true, time: { hour: 19, minute: 30 } }],
        [{ is24Hour: false, period: 'am' as const }, { hourText: '12', minuteText: '00' }, { valid: true, time: { hour: 0, minute: 0 } }],
        [{ is24Hour: false, period: 'pm' as const }, { hourText: '12', minuteText: '15' }, { valid: true, time: { hour: 12, minute: 15 } }],
        [{ is24Hour: false, period: 'am' as const }, { hourText: '13', minuteText: '00' }, { valid: false, reason: 'invalid-hour', field: 'hour' }],
        [{ is24Hour: false, period: 'am' as const }, { hourText: 'ab', minuteText: '00' }, { valid: false, reason: 'invalid-hour', field: 'hour' }],
        [{ is24Hour: true, period: 'am' as const }, { hourText: '10', minuteText: '75' }, { valid: false, reason: 'invalid-minute', field: 'minute' }],
        [{ is24Hour: true, period: 'am' as const }, { hourText: '10', minuteText: 'xy' }, { valid: false, reason: 'invalid-minute', field: 'minute' }],
    ])('validates time input %o %o', (ctx, values, expected) => {
        expect(validateTimeInputs(ctx)(values)).toEqual(expected)
    })

    it('validates hour/minute predicates', () => {
        expect(isValidHourInput(0)(true)).toBe(true)
        expect(isValidHourInput(24)(true)).toBe(false)
        expect(isValidHourInput(1.5)(true)).toBe(false)
        expect(isValidHourInput(0)(false)).toBe(false)
        expect(isValidHourInput(12)(false)).toBe(true)
        expect(isValidMinuteInput(59)).toBe(true)
        expect(isValidMinuteInput(60)).toBe(false)
        expect(isValidMinuteInput(-1)).toBe(false)
    })

    it('formats and round-trips HH:MM and localized time strings via fast-check', () => {
        fc.assert(
            fc.property(TimeArb, (time) => {
                const formatted24 = formatTimeOfDay(time)(true)
                expect(parseTimeValue(formatted24)).toEqual(time)
                expect(formatLocalizedTimeOfDay('en-US')(time)(true)).toBe(formatted24)
                const localized12 = formatLocalizedTimeOfDay('en-US')(time)(false)
                expect(localized12).toMatch(/^\d{1,2}:\d{2}\s/)
            }),
        )
        expect(formatTimeOfDay({ hour: 13, minute: 5 })(false)).toBe('1:05 PM')
        expect(pad2(5)).toBe('05')
    })

    it.each([
        () => assertTimeOfDay({ hour: -1, minute: 0 }),
        () => assertTimeOfDay({ hour: 24, minute: 0 }),
        () => assertTimeOfDay({ hour: 10, minute: 60 }),
        () => periodOf(24),
        () => hourOfPeriod(-1),
        () => isInnerRing24Hour(24),
        () => withPeriod({ hour: 25, minute: 0 })('am'),
        () => withPeriod({ hour: 10, minute: 0 })('noon' as 'am'),
        () => withHourOfPeriod({ hour: 10, minute: 0 })(13),
        () => angleForMinute(60),
        () => angleForHour(24)(true),
        () => minuteFromAngle(Number.NaN),
        () => hourFromAngle(Number.POSITIVE_INFINITY)(false, false),
        () => angleFromOffset(Number.NaN)(0),
        () => positionOnDial({ angle: Number.NaN, radius: 100 }),
        () => pad2(-1),
        () => pad2(100),
        () => parseTimeValue('not-time'),
        () => parseTimeValue('25:00'),
    ])('rejects invalid time arguments explicitly (%#)', (fn) => {
        expect(fn).toThrowError()
    })
})
