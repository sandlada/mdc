/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import { RatingStyles } from './rating.style'
import {
    formatRatingValue,
    nextRatingValue,
    normalizeRatingValue,
    ratingValueFromFraction,
} from './internal/rating-utils'

describe('rating utilities', () => {
    it.each([
        [5, true, 3.7, 3.5],
        [5, false, 3.7, 4],
        [5, true, -1, 0],
        [5, true, 6, 5],
    ])('normalizes (max=%i, allowHalf=%s, value=%s) -> %s', (max, allowHalf, value, expected) => {
        expect(normalizeRatingValue({ max, allowHalf })(value)).toBe(expected)
    })

    it('throws on invalid rating configuration', () => {
        expect(() => normalizeRatingValue({ max: 0, allowHalf: true })(1)).toThrow(
            'Rating max must be a positive finite number',
        )
        expect(() => normalizeRatingValue({ max: Number.NaN, allowHalf: true })(1)).toThrow(
            'Rating max must be a positive finite number',
        )
    })

    it('maps pointer fractions to rating values', () => {
        expect(ratingValueFromFraction({ max: 5, allowHalf: true })(0.7)).toBe(3.5)
        expect(ratingValueFromFraction({ max: 5, allowHalf: false })(0.7)).toBe(4)
        expect(ratingValueFromFraction({ max: 5, allowHalf: true })(-1)).toBe(0)
        expect(ratingValueFromFraction({ max: 5, allowHalf: true })(2)).toBe(5)
    })

    it('steps keyboard values and formats locale numbers', () => {
        expect(nextRatingValue({ max: 5, allowHalf: true })(3.5, 1)).toBe(4)
        expect(nextRatingValue({ max: 5, allowHalf: true })(3.5, -1)).toBe(3)
        expect(nextRatingValue({ max: 5, allowHalf: false })(3, 1)).toBe(4)

        expect(formatRatingValue('en-US')(3.5)).toBe('3.5')
        expect(formatRatingValue('de-DE')(3.5)).toBe('3,5')
        expect(() => formatRatingValue('en-US')(Number.NaN)).toThrow(
            'Rating value must be finite',
        )
    })

    it('includes WCAG 2.2+ media queries without private var() fallbacks', () => {
        const cssText = RatingStyles.map((s) => s.cssText).join('\n')
        expect(cssText).toContain('forced-colors: active')
        expect(cssText).toContain('prefers-contrast: more')
        expect(cssText).toContain('prefers-contrast: less')
        expect(cssText).toContain('prefers-reduced-motion: reduce')
        expect(cssText).toContain('prefers-reduced-transparency: reduce')
        expect(cssText).not.toMatch(/var\(--_[^),]+,/)
    })
})
