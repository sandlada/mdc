/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { IOtpSlotState } from '../otp-input.interface'

const NumericPattern = /^[0-9]$/
const AlphanumericPattern = /^[\p{L}\p{N}]$/u

export interface IOtpSanitizeOptions {
    readonly length: number
    readonly numeric: boolean
    readonly pattern?: string
}

export interface IOtpSelectionRange {
    readonly selectionStart: number
    readonly selectionEnd: number
    readonly activeIndex: number
}

export interface IOtpSlotComputeOptions {
    readonly length: number
    readonly focused: boolean
    readonly editable: boolean
    readonly masked: boolean
    readonly maskChar: string
    readonly selectionStart: number | null
    readonly selectionEnd: number | null
}

export interface ISlotRect {
    readonly left: number
    readonly right: number
    readonly top: number
    readonly bottom: number
}

const assertOtpLength = (length: number): void => {
    if (!Number.isInteger(length) || length <= 0) {
        throw new Error('OTP length must be a positive integer')
    }
}

const assertOtpValue = (value: string): void => {
    if (typeof value !== 'string') {
        throw new Error('OTP value must be a string')
    }
}

/**
 * Compiles an optional single-character regex pattern with the Unicode flag.
 * Throws an explicit Error if the pattern is invalid.
 */
export const compileOtpPattern = (pattern: string): RegExp | null => {
    if (!pattern) return null
    try {
        return new RegExp(pattern, 'u')
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        throw new Error(`Invalid OTP pattern "${pattern}": ${message}`)
    }
}

/**
 * Tests whether a single character is accepted under the current mode/pattern.
 */
export const isOtpCharAllowed =
    ({ numeric, pattern }: { numeric: boolean; pattern?: string }) =>
    (character: string): boolean => {
        const compiled = compileOtpPattern(pattern ?? '')
        if (compiled) {
            return compiled.test(character)
        }
        return numeric
            ? NumericPattern.test(character)
            : AlphanumericPattern.test(character)
    }

/**
 * Removes invalid characters and truncates an OTP value to the requested length.
 */
export const sanitizeOtpValue =
    ({ length, numeric, pattern = '' }: IOtpSanitizeOptions) =>
    (value: string): string => {
        assertOtpLength(length)
        assertOtpValue(value)
        const compiled = compileOtpPattern(pattern)
        return Array.from(value)
            .filter((character) => {
                if (compiled) {
                    return compiled.test(character)
                }
                return numeric
                    ? NumericPattern.test(character)
                    : AlphanumericPattern.test(character)
            })
            .slice(0, length)
            .join('')
    }

/**
 * Returns whether an OTP value has exactly the requested number of characters.
 */
export const isOtpComplete =
    (length: number) =>
    (value: string): boolean => {
        assertOtpLength(length)
        assertOtpValue(value)
        return value.length === length
    }

/**
 * Resolves normalized selection bounds and the active slot index.
 */
export const resolveOtpSelection =
    (length: number) =>
    (
        value: string,
        selectionStart: number | null,
        selectionEnd: number | null,
    ): IOtpSelectionRange => {
        assertOtpLength(length)
        assertOtpValue(value)
        const maxCaret = value.length
        const rawStart = Number.isInteger(selectionStart)
            ? (selectionStart as number)
            : maxCaret
        const rawEnd = Number.isInteger(selectionEnd)
            ? (selectionEnd as number)
            : rawStart
        const clampedStart = Math.max(0, Math.min(maxCaret, rawStart))
        const clampedEnd = Math.max(clampedStart, Math.min(maxCaret, rawEnd))
        const activeIndex = Math.max(0, Math.min(length - 1, clampedStart))
        return {
            selectionStart: clampedStart,
            selectionEnd: clampedEnd,
            activeIndex,
        }
    }

/**
 * Computes the immutable per-slot state array from the current OTP state.
 */
export const computeOtpSlots =
    (options: IOtpSlotComputeOptions) =>
    (value: string): readonly IOtpSlotState[] => {
        const {
            length,
            focused,
            editable,
            masked,
            maskChar,
            selectionStart,
            selectionEnd,
        } = options
        assertOtpLength(length)
        assertOtpValue(value)
        if (!maskChar) {
            throw new Error('OTP maskChar must be a non-empty string')
        }

        const selection = resolveOtpSelection(length)(
            value,
            selectionStart,
            selectionEnd,
        )
        const isCollapsed = selection.selectionStart === selection.selectionEnd
        const hasRangeSelection = focused && !isCollapsed
        const activeIndex = focused ? selection.activeIndex : -1

        return Array.from({ length }, (_, index) => {
            const char = value[index] ?? ''
            const isFilled = char.length > 0
            const displayChar = masked && isFilled ? maskChar : char
            const isSelected =
                hasRangeSelection &&
                index >= selection.selectionStart &&
                index < selection.selectionEnd
            const isActive =
                focused &&
                (hasRangeSelection ? isSelected : index === activeIndex)
            const hasFakeCaret =
                focused &&
                editable &&
                isCollapsed &&
                index === activeIndex &&
                !isFilled

            return {
                index,
                char,
                displayChar,
                isFilled,
                isActive,
                hasFakeCaret,
                isSelected,
            }
        })
    }

/**
 * Resolves the clicked slot index from geometric slot bounding rects,
 * falling back to the nearest horizontal center when clicking in a gap.
 */
export const resolveSlotIndexFromPoint = (
    rects: readonly ISlotRect[],
    point: { readonly x: number; readonly y: number },
): number | null => {
    if (rects.length === 0) return null

    for (let i = 0; i < rects.length; i++) {
        const rect = rects[i]
        if (
            point.x >= rect.left &&
            point.x <= rect.right &&
            point.y >= rect.top &&
            point.y <= rect.bottom
        ) {
            return i
        }
    }

    let nearestIndex = 0
    let minDistance = Number.POSITIVE_INFINITY
    for (let i = 0; i < rects.length; i++) {
        const rect = rects[i]
        const centerX = (rect.left + rect.right) / 2
        const centerY = (rect.top + rect.bottom) / 2
        const distance = Math.hypot(point.x - centerX, point.y - centerY)
        if (distance < minDistance) {
            minDistance = distance
            nearestIndex = i
        }
    }
    return nearestIndex
}
