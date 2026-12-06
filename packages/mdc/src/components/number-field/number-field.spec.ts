/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import { NumberFieldStyles } from './number-field.style'
import {
    countDecimalPlaces,
    formatNumberValue,
    parseNumberValue,
    stepNumberValue,
} from './internal/number-field-utils'

describe('number field utilities', () => {
    it.each([
        ['en-US', '1,234.5', 1234.5],
        ['de-DE', '1.234,5', 1234.5],
        ['de-DE', '1234.5', 1234.5],
        ['de-DE', '0.25', 0.25],
        ['de-DE', '1.234', 1234],
        ['fr-FR', '1\u202f234,5', 1234.5],
        ['fr-FR', '1 234,5', 1234.5],
        ['en-US', '-12.75', -12.75],
        ['en-US', '', null],
        ['en-US', 'not-a-number', null],
    ])('parses (%s, %j) -> %j', (locale, raw, expected) => {
        expect(parseNumberValue(locale)(raw)).toBe(expected)
    })

    it('formats finite values with locale grouping and precision', () => {
        expect(formatNumberValue({ locale: 'en-US', grouping: true, precision: 2 })(1234.5))
            .toBe('1,234.5')
        expect(formatNumberValue({ locale: 'de-DE', grouping: true, precision: 2 })(1234.5))
            .toBe('1.234,5')
        expect(formatNumberValue({ locale: 'en-US', grouping: false, precision: 2 })(1234.5))
            .toBe('1234.5')
        expect(formatNumberValue({ locale: 'en-US', grouping: true, precision: 0 })(1234.5))
            .toBe('1,235')
    })

    it('throws when formatting a non-finite value', () => {
        expect(() => formatNumberValue({ locale: 'en-US', grouping: true, precision: 2 })(Number.NaN))
            .toThrow('Number value must be finite')
    })

    it('steps and snaps within bounds and supports unbounded negative stepping', () => {
        const bounded = stepNumberValue({ min: 0, max: 10, step: 0.25, precision: 2 })
        expect(bounded(1, 1)).toBe(1.25)
        expect(bounded(1, -1)).toBe(0.75)
        expect(bounded(10, 1)).toBe(10)
        expect(bounded(0, -1)).toBe(0)

        const unbounded = stepNumberValue({ min: null, max: null, step: 0.5, precision: 2 })
        expect(unbounded(0, -1)).toBe(-0.5)
        expect(unbounded(-0.5, -1, 3)).toBe(-2)

        const upperBounded = stepNumberValue({ min: null, max: -5, step: 1, precision: 0 })
        expect(upperBounded(-5, 1)).toBe(-5)
        expect(upperBounded(-5, -1)).toBe(-6)
    })

    it('counts decimal places without exponent drift', () => {
        expect(countDecimalPlaces(1)).toBe(0)
        expect(countDecimalPlaces(1.25)).toBe(2)
        expect(countDecimalPlaces(1.234)).toBe(3)
        expect(countDecimalPlaces(1e-4)).toBe(4)
        expect(countDecimalPlaces(Number.NaN)).toBe(0)
    })

    it('includes WCAG 2.2+ media queries without private var() fallbacks', () => {
        const cssText = NumberFieldStyles.map((s) => s.cssText).join('\n')
        expect(cssText).toContain('forced-colors: active')
        expect(cssText).toContain('prefers-contrast: more')
        expect(cssText).toContain('prefers-contrast: less')
        expect(cssText).toContain('prefers-reduced-motion: reduce')
        expect(cssText).toContain('prefers-reduced-transparency: reduce')
        expect(cssText).not.toMatch(/var\(--_[^),]+,/)
    })
})
