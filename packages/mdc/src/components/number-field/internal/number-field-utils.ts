/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { clamp, roundToPrecision, snapValue } from '../../slider/internal/slider-math'

interface INumberSymbols {
    group: string
    decimal: string
}

const DefaultNumberSymbols: INumberSymbols = Object.freeze({
    group: ',',
    decimal: '.',
})

const resolveNumberSymbols = (locale: string): INumberSymbols => {
    if (typeof Intl === 'undefined' || typeof Intl.NumberFormat !== 'function') {
        return DefaultNumberSymbols
    }
    const parts = new Intl.NumberFormat(locale).formatToParts(1234567.891)
    const group = parts.find((part) => part.type === 'group')?.value
    const decimal = parts.find((part) => part.type === 'decimal')?.value
    if (!group || !decimal) {
        return DefaultNumberSymbols
    }
    return { group, decimal }
}

const WhitespaceGroupPattern = /^[\s\u00a0\u202f]$/u
const GroupedDotPattern = /^[+-]?\d{1,3}(\.\d{3})+$/

/**
 * Parses a locale-formatted or canonical numeric string. Returns `null` for
 * empty or non-finite input.
 */
export const parseNumberValue =
    (locale: string) =>
    (value: string): number | null => {
        const raw = value.trim()
        if (raw.length === 0) {
            return null
        }
        const { group, decimal } = resolveNumberSymbols(locale)
        let withoutGroup = raw
        if (WhitespaceGroupPattern.test(group)) {
            withoutGroup = raw.replace(/[\s\u00a0\u202f]/gu, '')
        } else if (group === '.' && !raw.includes(decimal)) {
            // Preserve canonical decimal strings like "1234.5" when locale uses "." for grouping.
            if (GroupedDotPattern.test(raw)) {
                withoutGroup = raw.split(group).join('')
            }
        } else {
            withoutGroup = raw.split(group).join('')
        }
        const normalized = decimal === '.' ? withoutGroup : withoutGroup.split(decimal).join('.')
        const parsed = Number(normalized)
        return Number.isFinite(parsed) ? parsed : null
    }

export interface IFormatNumberValueOptions {
    locale: string
    grouping: boolean
    precision: number
}

/**
 * Formats a finite number using locale grouping and a maximum fraction precision.
 */
export const formatNumberValue =
    ({ locale, grouping, precision }: IFormatNumberValueOptions) =>
    (value: number): string => {
        if (!Number.isFinite(value)) {
            throw new Error('Number value must be finite')
        }
        if (!Number.isInteger(precision) || precision < 0) {
            throw new Error('Number precision must be a non-negative integer')
        }
        return new Intl.NumberFormat(locale, {
            useGrouping: grouping,
            minimumFractionDigits: 0,
            maximumFractionDigits: precision,
        }).format(value)
    }

export interface IStepNumberValueOptions {
    min: number | null
    max: number | null
    step: number
    precision: number
}

/**
 * Steps a value by `direction * step`, snaps it to the step grid anchored at
 * `min ?? 0`, and clamps to optional `min` / `max` bounds.
 */
export const stepNumberValue =
    ({ min, max, step, precision }: IStepNumberValueOptions) =>
    (value: number, direction: 1 | -1, count = 1): number => {
        if (!Number.isFinite(value) || !Number.isFinite(step) || step <= 0 || !Number.isInteger(precision) || precision < 0) {
            throw new Error('Number stepping requires finite values, positive step, and non-negative integer precision')
        }
        if (direction !== 1 && direction !== -1) {
            throw new Error('Number stepping direction must be 1 or -1')
        }
        if (!Number.isInteger(count) || count <= 0) {
            throw new Error('Number stepping count must be a positive integer')
        }
        const hasMin = min !== null && Number.isFinite(min)
        const hasMax = max !== null && Number.isFinite(max)
        if (hasMin && hasMax) {
            const snap = snapValue(min as number, Math.max(min as number, max as number), step)
            return roundToPrecision(precision)(snap(value + direction * count * step))
        }
        const anchor = hasMin ? (min as number) : 0
        const snapPrecision = Math.max(precision, countDecimalPlaces(anchor), countDecimalPlaces(step))
        const candidate = value + direction * count * step
        let snapped = roundToPrecision(snapPrecision)(
            anchor + Math.round((candidate - anchor) / step) * step,
        )
        if (hasMin && snapped < (min as number)) {
            snapped = roundToPrecision(snapPrecision)(
                anchor + Math.ceil(((min as number) - anchor) / step) * step,
            )
        }
        if (hasMax && snapped > (max as number)) {
            snapped = roundToPrecision(snapPrecision)(
                anchor + Math.floor(((max as number) - anchor) / step) * step,
            )
        }
        return roundToPrecision(precision)(snapped)
    }

/**
 * Counts significant decimal places in a finite number without exponent drift.
 */
export const countDecimalPlaces = (value: number): number => {
    if (!Number.isFinite(value)) {
        return 0
    }
    const text = value.toString()
    if (!text.includes('.')) {
        const exponentMatch = /e([+-]\d+)$/.exec(text)
        const exponent = exponentMatch ? Number.parseInt(exponentMatch[1], 10) : 0
        return exponent < 0 ? Math.abs(exponent) : 0
    }
    const [mantissa, exponentText = '0'] = text.split('e')
    const decimalDigits = mantissa.split('.')[1]?.replace(/0+$/, '') ?? ''
    return Math.max(0, decimalDigits.length - Number.parseInt(exponentText, 10))
}

/**
 * Resolves safe finite bounds for stepping and validation.
 */
export const resolveNumberBounds = (
    min: number | null,
    max: number | null,
): { safeMin: number; safeMax: number } => {
    const safeMin = Number.isFinite(min) ? (min as number) : 0
    const safeMax = Number.isFinite(max) ? Math.max(safeMin, max as number) : safeMin
    return { safeMin, safeMax }
}

/**
 * Clamps a candidate value to safe bounds.
 */
export const clampNumberValue = (min: number, max: number) => clamp(min, Math.max(min, max))
