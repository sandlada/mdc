/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

const assertRatingMax = (max: number): void => {
    if (!Number.isFinite(max) || max <= 0) {
        throw new Error('Rating max must be a positive finite number')
    }
}

const assertRatingValue = (value: number): void => {
    if (!Number.isFinite(value)) {
        throw new Error('Rating value must be finite')
    }
}

/**
 * Clamps and snaps a rating to whole or half-star increments.
 */
export const normalizeRatingValue =
    ({ max, allowHalf }: { max: number; allowHalf: boolean }) =>
    (value: number): number => {
        assertRatingMax(max)
        assertRatingValue(value)
        const increment = allowHalf ? 0.5 : 1
        const snapped = Math.round(value / increment) * increment
        return Math.max(0, Math.min(max, Number(snapped.toFixed(2)))
        )
    }

/**
 * Maps a pointer fraction to a snapped rating value.
 */
export const ratingValueFromFraction =
    ({ max, allowHalf }: { max: number; allowHalf: boolean }) =>
    (fraction: number): number => {
        assertRatingMax(max)
        const safeFraction = Number.isFinite(fraction)
            ? Math.max(0, Math.min(1, fraction))
            : 0
        return normalizeRatingValue({ max, allowHalf })(safeFraction * max)
    }

/**
 * Steps a rating by one whole or half-star increment.
 */
export const nextRatingValue =
    ({ max, allowHalf }: { max: number; allowHalf: boolean }) =>
    (value: number, direction: 1 | -1): number => {
        assertRatingMax(max)
        assertRatingValue(value)
        const increment = allowHalf ? 0.5 : 1
        return normalizeRatingValue({ max, allowHalf })(value + direction * increment)
    }

/**
 * Formats a rating value with at most one fraction digit.
 */
export const formatRatingValue =
    (locale: string) =>
    (value: number): string => {
        assertRatingValue(value)
        return new Intl.NumberFormat(locale, {
            minimumFractionDigits: 0,
            maximumFractionDigits: 1,
        }).format(value)
    }
