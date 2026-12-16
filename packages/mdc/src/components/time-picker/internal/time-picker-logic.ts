/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * Pure clock-dial geometry, shortest-arc hand tracking, keyboard stepping,
 * time formatting, and form state helpers for `mdc-time-picker`.
 */
import type { ITimeOfDay, TimePickerVariant, TimeSelection } from '../time-picker.interface'
import {
    angleForHour,
    angleForMinute,
    angleFromOffset,
    assertTimeOfDay,
    hourFromAngle,
    hourOfPeriod,
    Hours12,
    InnerHours24,
    isInnerRing24Hour,
    minuteFromAngle,
    OuterHours24,
    pad2,
    parseTimeValue,
    positionOnDial,
    withHourOfPeriod,
    type IDialGeometry,
} from './time-utils'

export const MinuteDialSteps = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const

export interface IDialPointerTimeInput {
    readonly offsetX: number
    readonly offsetY: number
    readonly geometry: IDialGeometry
    readonly is24Hour: boolean
    readonly selection: TimeSelection
    readonly currentTime: ITimeOfDay
}

export interface IDialStepInput {
    readonly currentTime: ITimeOfDay
    readonly selection: TimeSelection
    readonly key: string
    readonly shiftKey: boolean
}

export interface IDialTrackLengthInput {
    readonly geometry: IDialGeometry
    readonly is24Hour: boolean
    readonly selection: TimeSelection
    readonly hour: number
}

export interface ITargetHandAngleInput {
    readonly time: ITimeOfDay
    readonly selection: TimeSelection
    readonly is24Hour: boolean
}

export interface IDialOptionDescriptor {
    readonly value: number
    readonly displayValue: number
    readonly label: string
    readonly x: number
    readonly y: number
    readonly selected: boolean
    readonly isInner: boolean
}

export interface IDialOptionsInput {
    readonly selection: TimeSelection
    readonly is24Hour: boolean
    readonly geometry: IDialGeometry
    readonly pendingTime: ITimeOfDay
}

export const resolveTargetHandAngle = (input: ITargetHandAngleInput): number => {
    assertTimeOfDay(input.time)
    return input.selection === 'minute'
        ? angleForMinute(input.time.minute)
        : angleForHour(input.time.hour)(input.is24Hour)
}

export const resolveShortestHandAngle = (previousAngle: number | null, targetAngle: number): number => {
    if (!Number.isFinite(targetAngle)) throw new Error('Target angle must be finite')
    if (previousAngle === null) return targetAngle
    if (!Number.isFinite(previousAngle)) throw new Error('Previous angle must be finite')
    let delta = (targetAngle - previousAngle) % 360
    if (delta > 180) delta -= 360
    if (delta < -180) delta += 360
    return previousAngle + delta
}

export const resolveDialTrackLength = (input: IDialTrackLengthInput): number => {
    if (!Number.isInteger(input.hour) || input.hour < 0 || input.hour > 23) {
        throw new Error('Hour must be 0..23')
    }
    const isInner = input.is24Hour
        && input.selection === 'hour'
        && isInnerRing24Hour(input.hour)
    return isInner ? input.geometry.innerRadius : input.geometry.outerRadius
}

export const resolveDialPointerTime = (input: IDialPointerTimeInput): ITimeOfDay => {
    assertTimeOfDay(input.currentTime)
    const angle = angleFromOffset(input.offsetX)(input.offsetY)
    const dist = Math.hypot(input.offsetX, input.offsetY)
    if (input.selection === 'minute') {
        return { hour: input.currentTime.hour, minute: minuteFromAngle(angle) }
    }
    if (input.is24Hour) {
        const isInner = dist < input.geometry.innerThreshold
        return { hour: hourFromAngle(angle)(true, isInner), minute: input.currentTime.minute }
    }
    const hour12 = hourFromAngle(angle)(false, false)
    return { hour: withHourOfPeriod(input.currentTime)(hour12).hour, minute: input.currentTime.minute }
}

export const stepDialTime = (input: IDialStepInput): ITimeOfDay | null => {
    const { hour, minute } = assertTimeOfDay(input.currentTime)
    const step = input.shiftKey ? 5 : 1
    if (input.selection === 'minute') {
        if (input.key === 'ArrowUp' || input.key === 'ArrowRight') {
            return { hour, minute: (minute + step) % 60 }
        }
        if (input.key === 'ArrowDown' || input.key === 'ArrowLeft') {
            return { hour, minute: (minute - step + 60) % 60 }
        }
        return null
    }
    if (input.key === 'ArrowUp' || input.key === 'ArrowRight') {
        return { hour: (hour + 1) % 24, minute }
    }
    if (input.key === 'ArrowDown' || input.key === 'ArrowLeft') {
        return { hour: (hour + 23) % 24, minute }
    }
    return null
}

export const serializeTimeFormValue = (time: ITimeOfDay): string => {
    const validated = assertTimeOfDay(time)
    return `${pad2(validated.hour)}:${pad2(validated.minute)}`
}

export const restoreTimeFormState = (state: string): ITimeOfDay | null => {
    try {
        return parseTimeValue(state)
    } catch {
        return null
    }
}

export const formatTimeInputTexts = (time: ITimeOfDay) => (is24Hour: boolean): { hourText: string, minuteText: string } => {
    const validated = assertTimeOfDay(time)
    return {
        hourText: is24Hour ? pad2(validated.hour) : pad2(hourOfPeriod(validated.hour)),
        minuteText: pad2(validated.minute),
    }
}

export const formatTimeSelectorLabels = (time: ITimeOfDay) => (is24Hour: boolean): { hourLabel: string, minuteLabel: string } => {
    const validated = assertTimeOfDay(time)
    return {
        hourLabel: is24Hour ? pad2(validated.hour) : pad2(hourOfPeriod(validated.hour)),
        minuteLabel: pad2(validated.minute),
    }
}

export const resolveTimeHeadline = (params: {
    readonly customHeadline: string | undefined
    readonly variant: TimePickerVariant
    readonly dialHeadline: string
    readonly inputHeadline: string
}): string => {
    if (params.customHeadline !== undefined) return params.customHeadline
    return params.variant === 'input' ? params.inputHeadline : params.dialHeadline
}

export const buildDialOptions = (input: IDialOptionsInput): IDialOptionDescriptor[] => {
    const pending = assertTimeOfDay(input.pendingTime)
    const { outerRadius, innerRadius } = input.geometry

    if (input.selection === 'minute') {
        return MinuteDialSteps.map((m) => {
            const pos = positionOnDial({ angle: angleForMinute(m), radius: outerRadius })
            return {
                value: m,
                displayValue: m,
                label: pad2(m),
                x: pos.x,
                y: pos.y,
                selected: m === pending.minute,
                isInner: false,
            }
        })
    }

    if (input.is24Hour) {
        const outer = OuterHours24.map((h) => {
            const pos = positionOnDial({ angle: angleForHour(h)(true, false), radius: outerRadius })
            return {
                value: h,
                displayValue: h,
                label: String(h),
                x: pos.x,
                y: pos.y,
                selected: h === pending.hour,
                isInner: false,
            }
        })
        const inner = InnerHours24.map((h) => {
            const pos = positionOnDial({ angle: angleForHour(h)(true, true), radius: innerRadius })
            return {
                value: h,
                displayValue: h,
                label: h === 0 ? '00' : String(h),
                x: pos.x,
                y: pos.y,
                selected: h === pending.hour,
                isInner: true,
            }
        })
        return [...outer, ...inner]
    }

    return Hours12.map((h) => {
        const pos = positionOnDial({ angle: angleForHour(h)(false), radius: outerRadius })
        return {
            value: withHourOfPeriod(pending)(h).hour,
            displayValue: h,
            label: String(h),
            x: pos.x,
            y: pos.y,
            selected: hourOfPeriod(pending.hour) === h,
            isInner: false,
        }
    })
}

export const formatDefaultDialUnitAria = (params: {
    readonly locale: string
    readonly unit: 'hour' | 'minute'
    readonly value: number
    readonly is12HourOclock?: boolean
}): string => {
    if (params.unit === 'hour' && params.is12HourOclock && params.locale.toLowerCase().startsWith('en')) {
        return `${params.value} o'clock`
    }
    return new Intl.NumberFormat(params.locale, {
        style: 'unit',
        unit: params.unit,
        unitDisplay: 'long',
    }).format(params.value)
}
