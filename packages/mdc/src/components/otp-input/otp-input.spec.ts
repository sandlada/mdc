/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import { OtpInputStyles } from './otp-input.style'
import {
    compileOtpPattern,
    computeOtpSlots,
    isOtpComplete,
    resolveOtpSelection,
    resolveSlotIndexFromPoint,
    sanitizeOtpValue,
} from './internal/otp-input-utils'
import { OtpInputValidator } from './internal/otp-input-validator'

describe('otp input utilities', () => {
    it.each([
        [{ length: 6, numeric: true }, '12a456789', '124567'],
        [{ length: 4, numeric: false }, 'AB-12', 'AB12'],
        [{ length: 6, numeric: true }, '', ''],
        [{ length: 4, numeric: false }, 'x9_Y2z', 'x9Y2'],
        [{ length: 4, numeric: true, pattern: '[0-9A-F]' }, '1A9Z0F', '1A90'],
    ])('sanitizes %j (%j) -> %j', (options, raw, expected) => {
        expect(sanitizeOtpValue(options)(raw)).toBe(expected)
    })

    it('throws on invalid length or invalid regex pattern', () => {
        expect(() => sanitizeOtpValue({ length: 0, numeric: true })('1')).toThrow(
            'OTP length must be a positive integer',
        )
        expect(() => sanitizeOtpValue({ length: 1.5, numeric: true })('1')).toThrow(
            'OTP length must be a positive integer',
        )
        expect(() => compileOtpPattern('[invalid')).toThrow('Invalid OTP pattern')
    })

    it('resolves completion and selection bounds', () => {
        expect(isOtpComplete(4)('1234')).toBe(true)
        expect(isOtpComplete(4)('123')).toBe(false)

        expect(resolveOtpSelection(4)('', 0, 0)).toEqual({
            selectionStart: 0,
            selectionEnd: 0,
            activeIndex: 0,
        })
        expect(resolveOtpSelection(4)('12', 2, 2)).toEqual({
            selectionStart: 2,
            selectionEnd: 2,
            activeIndex: 2,
        })
        expect(resolveOtpSelection(4)('1234', 4, 4)).toEqual({
            selectionStart: 4,
            selectionEnd: 4,
            activeIndex: 3,
        })
        expect(resolveOtpSelection(4)('1234', 0, 4)).toEqual({
            selectionStart: 0,
            selectionEnd: 4,
            activeIndex: 0,
        })
    })

    it('computes per-slot states for caret, masking, and range selection', () => {
        const focusedSlots = computeOtpSlots({
            length: 4,
            focused: true,
            editable: true,
            masked: false,
            maskChar: '•',
            selectionStart: 2,
            selectionEnd: 2,
        })('12')

        expect(focusedSlots).toEqual([
            { index: 0, char: '1', displayChar: '1', isFilled: true, isActive: false, hasFakeCaret: false, isSelected: false },
            { index: 1, char: '2', displayChar: '2', isFilled: true, isActive: false, hasFakeCaret: false, isSelected: false },
            { index: 2, char: '', displayChar: '', isFilled: false, isActive: true, hasFakeCaret: true, isSelected: false },
            { index: 3, char: '', displayChar: '', isFilled: false, isActive: false, hasFakeCaret: false, isSelected: false },
        ])

        const selectedMaskedSlots = computeOtpSlots({
            length: 4,
            focused: true,
            editable: true,
            masked: true,
            maskChar: '*',
            selectionStart: 0,
            selectionEnd: 2,
        })('12')

        expect(selectedMaskedSlots[0]).toMatchObject({
            char: '1',
            displayChar: '*',
            isActive: true,
            hasFakeCaret: false,
            isSelected: true,
        })
        expect(selectedMaskedSlots[1]).toMatchObject({
            char: '2',
            displayChar: '*',
            isActive: true,
            hasFakeCaret: false,
            isSelected: true,
        })
        expect(selectedMaskedSlots[2]).toMatchObject({
            isActive: false,
            isSelected: false,
        })
    })

    it('hit-tests slot rects accurately including gaps', () => {
        const rects = [
            { left: 0, right: 40, top: 0, bottom: 48 },
            { left: 48, right: 88, top: 0, bottom: 48 },
            { left: 112, right: 152, top: 0, bottom: 48 },
        ]
        expect(resolveSlotIndexFromPoint(rects, { x: 20, y: 24 })).toBe(0)
        expect(resolveSlotIndexFromPoint(rects, { x: 100, y: 24 })).toBe(1)
        expect(resolveSlotIndexFromPoint(rects, { x: 130, y: 24 })).toBe(2)
        expect(resolveSlotIndexFromPoint([], { x: 10, y: 10 })).toBeNull()
    })

    it('validates required, pattern, numeric, and completeness constraints', () => {
        const validator = new OtpInputValidator(() => ({
            value: '1A',
            required: true,
            length: 4,
            numeric: true,
            pattern: '[0-9A-F]',
        }))
        expect(validator.getValidity().validity.tooShort).toBe(true)

        const badPattern = new OtpInputValidator(() => ({
            value: '1Z',
            required: true,
            length: 4,
            numeric: true,
            pattern: '[0-9A-F]',
        }))
        expect(badPattern.getValidity().validity.badInput).toBe(true)
    })

    it('keeps headless overlay styles free of private var() fallbacks', () => {
        const cssText = OtpInputStyles.map((s) => s.cssText).join('\n')
        expect(cssText).toContain('opacity: 0')
        expect(cssText).toContain('z-index: 1')
        expect(cssText).not.toMatch(/var\(--_[^),]+,/)
    })
})
