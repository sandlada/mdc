/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * Pure state transitions, grid navigation, formatting, and form serialization
 * helpers for `mdc-date-picker`.
 */
import type {
    DateDisplayMode,
    DatePickerVariant,
    DateSelectionMode,
    IDateRange,
} from '../date-picker.interface'
import {
    addMonths,
    formatISODate,
    fromUTCMidnight,
    isDateSelectable,
    MillisPerDay,
    parseISODate,
    type ICalendarCell,
    type IDateSelectabilityContext,
} from './date-utils'

export interface IDayCellStateInput {
    readonly cell: ICalendarCell
    readonly selection: DateSelectionMode
    readonly firstDayOfWeek: number
    readonly todayMillis: number
    readonly pendingValue: number | null
    readonly pendingStart: number | null
    readonly pendingEnd: number | null
}

export interface IDayCellState {
    readonly dayOfMonth: number
    readonly column: number
    readonly isSelected: boolean
    readonly inRange: boolean
    readonly isStart: boolean
    readonly isEnd: boolean
    readonly rangePending: boolean
    readonly isToday: boolean
    readonly isFocusable: boolean
}

export interface IGridNavigationInput {
    readonly currentMillis: number
    readonly key: string
    readonly shiftKey: boolean
    readonly firstDayOfWeek: number
    readonly selectability: IDateSelectabilityContext
}

export type GridNavigationResult =
    | { readonly type: 'select', readonly millis: number }
    | { readonly type: 'page', readonly targetMillis: number, readonly deltaMonths: number }
    | { readonly type: 'move', readonly targetMillis: number }
    | { readonly type: 'none' }

export interface IDateHeadlineInput {
    readonly headline: string
    readonly selection: DateSelectionMode
    readonly locale: string
    readonly pendingValue: number | null
    readonly pendingStart: number | null
    readonly pendingEnd: number | null
    readonly pendingMonth: number
}

export interface IInputHeadlineInput {
    readonly headline: string
    readonly selection: DateSelectionMode
    readonly enterDateLabel: string
    readonly enterDatesLabel: string
}

export interface IClearButtonVisibilityInput {
    readonly showClearButton: boolean
    readonly variant: DatePickerVariant
    readonly displayMode: DateDisplayMode
}

export const normalizeDateRange = (start: number | null, end: number | null): IDateRange => {
    if (start !== null && !Number.isInteger(start)) throw new Error('Range start must be an integer')
    if (end !== null && !Number.isInteger(end)) throw new Error('Range end must be an integer')
    if (start !== null && end !== null && start > end) {
        return { start: end, end: start }
    }
    return { start, end }
}

export const applyRangeDaySelection = (current: IDateRange) => (clickedMillis: number): IDateRange => {
    if (!Number.isInteger(clickedMillis)) throw new Error('Millis must be an integer')
    if (current.start === null || (current.start !== null && current.end !== null)) {
        return { start: clickedMillis, end: null }
    }
    if (clickedMillis === current.start) {
        return { start: null, end: null }
    }
    if (clickedMillis < current.start) {
        return { start: clickedMillis, end: current.start }
    }
    return { start: current.start, end: clickedMillis }
}

export const serializeDateFormValue = (selection: DateSelectionMode) => (
    committed: { readonly value: number | null, readonly range: IDateRange },
): string | null => {
    if (selection === 'range') {
        if (committed.range.start !== null && committed.range.end !== null) {
            return `${formatISODate(committed.range.start)},${formatISODate(committed.range.end)}`
        }
        return null
    }
    return committed.value !== null ? formatISODate(committed.value) : null
}

export const parseDateFormState = (selection: DateSelectionMode) => (
    state: string,
): { value: number | null, range: IDateRange } | null => {
    try {
        const parts = state.split(',')
        if (selection === 'range' && parts.length === 2 && parts[0] !== undefined && parts[1] !== undefined) {
            const start = parseISODate(parts[0])
            const end = parseISODate(parts[1])
            if (start > end) return null
            return { value: null, range: { start, end } }
        }
        const millis = parseISODate(parts[0] ?? '')
        return { value: millis, range: { start: null, end: null } }
    } catch {
        return null
    }
}

export const resolveVisibleMonthWeeks = (
    weeks: ReadonlyArray<ReadonlyArray<ICalendarCell>>,
    showOutsideDays: boolean,
): ReadonlyArray<ReadonlyArray<ICalendarCell>> => {
    return showOutsideDays ? weeks : weeks.filter((week) => week.some((cell) => cell.inMonth))
}

export const buildStackedMonthList = (startMonthMillis: number, count: number): number[] => {
    if (!Number.isInteger(startMonthMillis)) throw new Error('Start month millis must be an integer')
    if (!Number.isFinite(count)) throw new Error('Month count must be finite')
    const safeCount = Math.max(1, Math.floor(count))
    const months: number[] = []
    for (let i = 0; i < safeCount; i++) {
        months.push(addMonths(startMonthMillis)(i))
    }
    return months
}

export const computeDayCellState = (input: IDayCellStateInput): IDayCellState => {
    const dayOfMonth = fromUTCMidnight(input.cell.millis).day
    const column = (new Date(input.cell.millis).getUTCDay() - input.firstDayOfWeek + 7) % 7
    const isSelected = input.selection === 'single'
        ? input.pendingValue === input.cell.millis
        : input.cell.millis === input.pendingStart || input.cell.millis === input.pendingEnd
    const inRange = input.selection === 'range'
        && input.pendingStart !== null
        && input.pendingEnd !== null
        && input.cell.millis > input.pendingStart
        && input.cell.millis < input.pendingEnd
    const isStart = input.selection === 'range' && input.cell.millis === input.pendingStart
    const isEnd = input.selection === 'range' && input.cell.millis === input.pendingEnd
    const rangePending = input.selection === 'range' && input.pendingStart !== null && input.pendingEnd === null
    const isToday = input.cell.millis === input.todayMillis
    const isFocusable = isSelected || isToday || (input.cell.inMonth && dayOfMonth === 1)
    return {
        dayOfMonth,
        column,
        isSelected,
        inRange,
        isStart,
        isEnd,
        rangePending,
        isToday,
        isFocusable,
    }
}

export const resolveGridNavigation = (input: IGridNavigationInput): GridNavigationResult => {
    if (!Number.isInteger(input.currentMillis)) throw new Error('Current millis must be an integer')
    if (!Number.isInteger(input.firstDayOfWeek) || input.firstDayOfWeek < 0 || input.firstDayOfWeek > 6) {
        throw new Error('firstDayOfWeek must be 0..6')
    }
    if (input.key === 'Enter' || input.key === ' ') {
        return { type: 'select', millis: input.currentMillis }
    }
    if (input.key === 'PageUp' || input.key === 'PageDown') {
        const deltaMonths = (input.key === 'PageUp' ? -1 : 1) * (input.shiftKey ? 12 : 1)
        return {
            type: 'page',
            targetMillis: addMonths(input.currentMillis)(deltaMonths),
            deltaMonths,
        }
    }
    const dayOfWeekOffset = (new Date(input.currentMillis).getUTCDay() - input.firstDayOfWeek + 7) % 7
    let next: number
    switch (input.key) {
        case 'ArrowLeft': next = input.currentMillis - MillisPerDay; break
        case 'ArrowRight': next = input.currentMillis + MillisPerDay; break
        case 'ArrowUp': next = input.currentMillis - 7 * MillisPerDay; break
        case 'ArrowDown': next = input.currentMillis + 7 * MillisPerDay; break
        case 'Home': next = input.currentMillis - dayOfWeekOffset * MillisPerDay; break
        case 'End': next = input.currentMillis + (6 - dayOfWeekOffset) * MillisPerDay; break
        default: return { type: 'none' }
    }
    if (!isDateSelectable(input.selectability)(next)) {
        return { type: 'none' }
    }
    return { type: 'move', targetMillis: next }
}

export const formatAnnouncementDate = (locale: string) => (millis: number): string => {
    if (!Number.isInteger(millis)) throw new Error('Millis must be an integer')
    return new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC',
    }).format(new Date(millis))
}

export const formatShortMonthName = (locale: string) => (monthMillis: number): string => {
    const parts = fromUTCMidnight(monthMillis)
    return new Date(Date.UTC(parts.year, parts.month - 1, 1)).toLocaleDateString(locale, {
        month: 'short',
        timeZone: 'UTC',
    })
}

export const formatLongMonthName = (locale: string) => (monthMillis: number): string => {
    const parts = fromUTCMidnight(monthMillis)
    return new Date(Date.UTC(parts.year, parts.month - 1, 1)).toLocaleDateString(locale, {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    })
}

export const formatDateHeadline = (input: IDateHeadlineInput): string => {
    if (input.headline !== '') return input.headline
    if (input.selection === 'range') {
        const short = (millis: number): string => new Date(millis).toLocaleDateString(input.locale, {
            month: 'short',
            day: 'numeric',
            timeZone: 'UTC',
        })
        if (input.pendingStart !== null && input.pendingEnd !== null) {
            return `${short(input.pendingStart)} – ${short(input.pendingEnd)}`
        }
        if (input.pendingStart !== null) {
            return `${short(input.pendingStart)} – …`
        }
        return fromUTCMidnight(input.pendingMonth).year.toString()
    }
    if (input.pendingValue !== null) {
        return new Date(input.pendingValue).toLocaleDateString(input.locale, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            timeZone: 'UTC',
        })
    }
    const monthParts = fromUTCMidnight(input.pendingMonth)
    return new Date(Date.UTC(monthParts.year, monthParts.month - 1, 1)).toLocaleDateString(input.locale, {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    })
}

export const formatInputHeadline = (input: IInputHeadlineInput): string => {
    if (input.headline !== '') return input.headline
    return input.selection === 'range' ? input.enterDatesLabel : input.enterDateLabel
}

export const shouldShowClearButton = (input: IClearButtonVisibilityInput): boolean => {
    return input.showClearButton && input.variant !== 'docked' && input.displayMode !== 'input'
}
