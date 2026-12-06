/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

const NumericPattern = /[0-9]/
const AlphanumericPattern = /[\p{L}\p{N}]/u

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
 * Removes invalid characters and truncates an OTP value to the requested length.
 */
export const sanitizeOtpValue =
    ({ length, numeric }: { length: number; numeric: boolean }) =>
    (value: string): string => {
        assertOtpLength(length)
        assertOtpValue(value)
        return Array.from(value)
            .filter((character) => numeric
                ? NumericPattern.test(character)
                : AlphanumericPattern.test(character))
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
 * Resolves the visual cell that should show the custom caret. While a code is
 * incomplete, the caret points at the next empty cell; once complete it stays
 * on the final occupied cell.
 */
export const resolveOtpCaretIndex =
    (length: number) =>
    (value: string, selectionStart: number | null): number => {
        assertOtpLength(length)
        assertOtpValue(value)
        const lastIndex = length - 1
        const rawIndex = Number.isInteger(selectionStart)
            ? (selectionStart as number)
            : value.length
        return Math.max(0, Math.min(lastIndex, rawIndex))
    }
