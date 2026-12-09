/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import { computeMenuStaggerDelays, isMenuUpwardPlacement } from './menu-motion'

describe('menu-motion pure FP helpers', () => {
    describe('computeMenuStaggerDelays', () => {
        it('returns empty array when item count is 0', () => {
            expect(computeMenuStaggerDelays(false)(0)).toEqual([])
            expect(computeMenuStaggerDelays(true)(0)).toEqual([])
        })

        it('computes downward stagger delays matching LegacyMenu timing defaults', () => {
            expect(computeMenuStaggerDelays(false)(4)).toEqual([
                { openDelayMs: 0, closeDelayMs: 110 },
                { openDelayMs: 62.5, closeDelayMs: 90 },
                { openDelayMs: 125, closeDelayMs: 70 },
                { openDelayMs: 187.5, closeDelayMs: 50 },
            ])
        })

        it('computes upward stagger delays bottom-to-top on enter and top-to-bottom on exit', () => {
            expect(computeMenuStaggerDelays(true)(4)).toEqual([
                { openDelayMs: 187.5, closeDelayMs: 50 },
                { openDelayMs: 125, closeDelayMs: 70 },
                { openDelayMs: 62.5, closeDelayMs: 90 },
                { openDelayMs: 0, closeDelayMs: 110 },
            ])
        })

        it('supports custom stagger timing parameters', () => {
            expect(computeMenuStaggerDelays(false, {
                enterSpanMs: 100,
                exitLeadMs: 20,
                exitSpanMs: 40,
            })(2)).toEqual([
                { openDelayMs: 0, closeDelayMs: 40 },
                { openDelayMs: 50, closeDelayMs: 20 },
            ])
        })

        it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])('throws on invalid count %j', (count) => {
            expect(() => computeMenuStaggerDelays(false)(count)).toThrow('non-negative integer')
        })

        it.each([
            { enterSpanMs: -10 },
            { exitLeadMs: -1 },
            { exitSpanMs: Number.NaN },
        ])('throws on invalid timing %j', (timing) => {
            expect(() => computeMenuStaggerDelays(false, timing)(2)).toThrow('non-negative finite number')
        })
    })

    describe('isMenuUpwardPlacement', () => {
        it.each([
            ['top', true],
            ['top-start', true],
            ['top-end', true],
            ['left-end', true],
            ['right-end', true],
            ['bottom', false],
            ['bottom-start', false],
            ['left-start', false],
            ['right-start', false],
            [undefined, false],
        ])('detects upward placement for %s -> %s', (placement, expected) => {
            expect(isMenuUpwardPlacement(placement)).toBe(expected)
        })
    })
})
