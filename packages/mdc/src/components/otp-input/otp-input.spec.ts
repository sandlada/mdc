/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import { OtpInputStyles } from './otp-input.style'
import {
    isOtpComplete,
    resolveOtpCaretIndex,
    sanitizeOtpValue,
} from './internal/otp-input-utils'

describe('otp input utilities', () => {
    it.each([
        [{ length: 6, numeric: true }, '12a456789', '124567'],
        [{ length: 4, numeric: false }, 'AB-12', 'AB12'],
        [{ length: 6, numeric: true }, '', ''],
        [{ length: 4, numeric: false }, 'x9_Y2z', 'x9Y2'],
    ])('sanitizes %j (%j) -> %j', (options, raw, expected) => {
        expect(sanitizeOtpValue(options)(raw)).toBe(expected)
    })

    it('throws on invalid length configuration', () => {
        expect(() => sanitizeOtpValue({ length: 0, numeric: true })('1')).toThrow(
            'OTP length must be a positive integer',
        )
        expect(() => sanitizeOtpValue({ length: 1.5, numeric: true })('1')).toThrow(
            'OTP length must be a positive integer',
        )
    })

    it('reports complete values and resolves the active visual cell', () => {
        expect(isOtpComplete(4)('1234')).toBe(true)
        expect(isOtpComplete(4)('123')).toBe(false)

        expect(resolveOtpCaretIndex(4)('', 0)).toBe(0)
        expect(resolveOtpCaretIndex(4)('12', 2)).toBe(2)
        expect(resolveOtpCaretIndex(4)('1234', 4)).toBe(3)
        expect(resolveOtpCaretIndex(4)('1234', 99)).toBe(3)
    })

    it('includes WCAG 2.2+ media queries without private var() fallbacks', () => {
        const cssText = OtpInputStyles.map((s) => s.cssText).join('\n')
        expect(cssText).toContain('forced-colors: active')
        expect(cssText).toContain('prefers-contrast: more')
        expect(cssText).toContain('prefers-contrast: less')
        expect(cssText).toContain('prefers-reduced-motion: reduce')
        expect(cssText).toContain('prefers-reduced-transparency: reduce')
        expect(cssText).not.toMatch(/var\(--_[^),]+,/)
    })
})
