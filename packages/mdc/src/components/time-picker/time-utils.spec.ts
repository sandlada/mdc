/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import {
    angleForHour,
    angleForMinute,
    angleFromOffset,
    DefaultDialGeometry,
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
    withPeriod,
} from './internal/time-utils'

describe('time-utils', () => {
    it('derives period and 12h hour', () => {
        expect(periodOf(0)).toBe('am')
        expect(periodOf(11)).toBe('am')
        expect(periodOf(12)).toBe('pm')
        expect(periodOf(23)).toBe('pm')
        expect(hourOfPeriod(0)).toBe(12)
        expect(hourOfPeriod(13)).toBe(1)
        expect(hourOfPeriod(12)).toBe(12)
    })

    it('toggles period preserving minute', () => {
        expect(withPeriod({ hour: 9, minute: 30 })('pm')).toEqual({ hour: 21, minute: 30 })
        expect(withPeriod({ hour: 21, minute: 5 })('am')).toEqual({ hour: 9, minute: 5 })
    })

    it('maps angles to minutes and 12h/24h hours per Figma M3 clock face', () => {
        expect(angleForMinute(0)).toBe(0)
        expect(angleForMinute(15)).toBe(90)
        expect(minuteFromAngle(90)).toBe(15)
        expect(minuteFromAngle(359)).toBe(0)
        expect(angleForHour(3)(false)).toBe(90)
        expect(hourFromAngle(90)(false, false)).toBe(3)
        // Figma 24h: outer ring = 12, 1..11; inner ring = 00 (24), 13..23
        expect(hourFromAngle(0)(true, false)).toBe(12)
        expect(hourFromAngle(90)(true, false)).toBe(3)
        expect(hourFromAngle(0)(true, true)).toBe(0)
        expect(hourFromAngle(90)(true, true)).toBe(15)
        expect(hourFromAngle(240)(true, true)).toBe(20)
    })

    it('places 24h outer (12, 1..11) and inner (0, 13..23) rings on 12 dial slots', () => {
        expect(isInnerRing24Hour(12)).toBe(false)
        expect(isInnerRing24Hour(1)).toBe(false)
        expect(isInnerRing24Hour(11)).toBe(false)
        expect(isInnerRing24Hour(0)).toBe(true)
        expect(isInnerRing24Hour(13)).toBe(true)
        expect(isInnerRing24Hour(20)).toBe(true)
        expect(isInnerRing24Hour(23)).toBe(true)

        expect(angleForHour(12)(true, false)).toBe(0)
        expect(angleForHour(1)(true, false)).toBe(30)
        expect(angleForHour(6)(true, false)).toBe(180)
        expect(angleForHour(0)(true, true)).toBe(0)
        expect(angleForHour(13)(true, true)).toBe(30)
        expect(angleForHour(18)(true, true)).toBe(180)
        expect(angleForHour(23)(true, true)).toBe(330)
        expect(hourFromAngle(angleForHour(15)(true, true))(true, true)).toBe(15)
        expect(hourFromAngle(angleForHour(5)(true, false))(true, false)).toBe(5)
    })

    it('computes pointer angle with 12 oclock at 0 and dial coordinates via IDialGeometry', () => {
        expect(angleFromOffset(0)(-100)).toBeCloseTo(0, 5)
        expect(angleFromOffset(100)(0)).toBeCloseTo(90, 5)
        expect(angleFromOffset(0)(100)).toBeCloseTo(180, 5)
        expect(DefaultDialGeometry.size).toBe(256)
        expect(DefaultDialGeometry.outerRadius).toBe(104)
        expect(positionOnDial({ angle: 0, radius: DefaultDialGeometry.outerRadius })).toEqual({ x: 0, y: -104 })
    })

    it('validates hour and minute inputs and returns discriminated ADTs', () => {
        expect(isValidHourInput(0)(true)).toBe(true)
        expect(isValidHourInput(24)(true)).toBe(false)
        expect(isValidHourInput(0)(false)).toBe(false)
        expect(isValidHourInput(12)(false)).toBe(true)
        expect(isValidMinuteInput(59)).toBe(true)
        expect(isValidMinuteInput(60)).toBe(false)

        expect(validateTimeInputs({ is24Hour: true, period: 'am' })({ hourText: '20', minuteText: '05' }))
            .toEqual({ valid: true, time: { hour: 20, minute: 5 } })
        expect(validateTimeInputs({ is24Hour: false, period: 'pm' })({ hourText: '07', minuteText: '30' }))
            .toEqual({ valid: true, time: { hour: 19, minute: 30 } })
        expect(validateTimeInputs({ is24Hour: false, period: 'am' })({ hourText: '13', minuteText: '00' }))
            .toMatchObject({ valid: false, reason: 'invalid-hour', field: 'hour' })
        expect(validateTimeInputs({ is24Hour: true, period: 'am' })({ hourText: '10', minuteText: '75' }))
            .toMatchObject({ valid: false, reason: 'invalid-minute', field: 'minute' })
    })

    it('formats and parses HH:MM time values', () => {
        expect(formatTimeOfDay({ hour: 13, minute: 5 })(true)).toBe('13:05')
        expect(formatTimeOfDay({ hour: 13, minute: 5 })(false)).toBe('1:05 PM')
        expect(pad2(5)).toBe('05')
        expect(parseTimeValue('09:05')).toEqual({ hour: 9, minute: 5 })
        expect(() => parseTimeValue('25:00')).toThrowError()
    })

    it('rejects invalid time explicitly', () => {
        expect(() => withPeriod({ hour: 25, minute: 0 })('am')).toThrowError()
        expect(() => angleFromOffset(Number.NaN)(0)).toThrowError()
    })
})
