/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import {
    clampSwipeOffset,
    resolveExitOffset,
    resolveLogicalDirection,
    shouldCommitSwipe,
} from './internal/swipe-geometry'
import { SwipeToDismissDefinition } from './swipe-to-dismiss.definition'
import { SwipeToDismissValue, type SwipeToDismissDirection } from './swipe-to-dismiss.interface'
import { SwipeToDismissStyles } from './swipe-to-dismiss.style'

describe('SwipeToDismiss', () => {
    describe('resolveLogicalDirection', () => {
        it.each([
            [false, 0, null],
            [false, 25, SwipeToDismissValue.StartToEnd],
            [false, -25, SwipeToDismissValue.EndToStart],
            [true, 0, null],
            [true, 25, SwipeToDismissValue.EndToStart],
            [true, -25, SwipeToDismissValue.StartToEnd],
        ])('isRtl=%s deltaX=%i -> %s', (isRtl, deltaX, expected) => {
            expect(resolveLogicalDirection(isRtl)(deltaX)).toBe(expected)
        })

        it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
            'throws for non-finite deltaX %s',
            (deltaX) => {
                expect(() => resolveLogicalDirection(false)(deltaX)).toThrowError(/finite number/i)
            },
        )
    })

    describe('clampSwipeOffset', () => {
        it.each([
            // LTR, both enabled
            [{ enableStartToEnd: true, enableEndToStart: true, isRtl: false, maxOffset: 300 }, 120, 120],
            [{ enableStartToEnd: true, enableEndToStart: true, isRtl: false, maxOffset: 300 }, 500, 300],
            [{ enableStartToEnd: true, enableEndToStart: true, isRtl: false, maxOffset: 300 }, -500, -300],
            // LTR, start-to-end disabled
            [{ enableStartToEnd: false, enableEndToStart: true, isRtl: false, maxOffset: 300 }, 120, 0],
            [{ enableStartToEnd: false, enableEndToStart: true, isRtl: false, maxOffset: 300 }, -120, -120],
            // LTR, end-to-start disabled
            [{ enableStartToEnd: true, enableEndToStart: false, isRtl: false, maxOffset: 300 }, 120, 120],
            [{ enableStartToEnd: true, enableEndToStart: false, isRtl: false, maxOffset: 300 }, -120, 0],
            // RTL, start-to-end disabled (physical negative is start-to-end in RTL)
            [{ enableStartToEnd: false, enableEndToStart: true, isRtl: true, maxOffset: 300 }, -120, 0],
            [{ enableStartToEnd: false, enableEndToStart: true, isRtl: true, maxOffset: 300 }, 120, 120],
            // RTL, end-to-start disabled (physical positive is end-to-start in RTL)
            [{ enableStartToEnd: true, enableEndToStart: false, isRtl: true, maxOffset: 300 }, 120, 0],
            [{ enableStartToEnd: true, enableEndToStart: false, isRtl: true, maxOffset: 300 }, -120, -120],
        ])('clamps rawDeltaX=%i accurately', (options, rawDeltaX, expected) => {
            expect(clampSwipeOffset(options)(rawDeltaX)).toBe(expected)
        })

        it('throws on negative or non-finite maxOffset', () => {
            expect(() =>
                clampSwipeOffset({ enableStartToEnd: true, enableEndToStart: true, isRtl: false, maxOffset: -10 }),
            ).toThrowError(/>= 0/i)
            expect(() =>
                clampSwipeOffset({ enableStartToEnd: true, enableEndToStart: true, isRtl: false, maxOffset: Number.NaN }),
            ).toThrowError(/finite number/i)
        })
    })

    describe('shouldCommitSwipe', () => {
        const defaultOpts = { width: 400, dismissThreshold: 0.4, velocityThreshold: 0.5 }

        it.each([
            [0, 0, false],
            [100, 0.1, false],
            [160, 0, true], // exactly 40% distance
            [-160, 0, true], // exactly -40% distance
            [40, 0.6, true], // positive fling aligned with positive offset
            [-40, -0.6, true], // negative fling aligned with negative offset
            [40, -0.8, false], // opposite-direction velocity does not commit
            [-40, 0.8, false], // opposite-direction velocity does not commit
        ])('offset=%i velocity=%d -> %s', (offset, velocity, expected) => {
            expect(shouldCommitSwipe(defaultOpts)(offset, velocity)).toBe(expected)
        })

        it('returns false when width is 0', () => {
            expect(shouldCommitSwipe({ width: 0, dismissThreshold: 0.4, velocityThreshold: 0.5 })(100, 1)).toBe(false)
        })

        it.each([0, -0.1, 1.1, Number.NaN, Number.POSITIVE_INFINITY])(
            'throws for invalid dismissThreshold %s',
            (dismissThreshold) => {
                expect(() =>
                    shouldCommitSwipe({ width: 400, dismissThreshold, velocityThreshold: 0.5 }),
                ).toThrowError(/dismissThreshold/i)
            },
        )

        it.each([0, -0.5, Number.NaN, Number.POSITIVE_INFINITY])(
            'throws for invalid velocityThreshold %s',
            (velocityThreshold) => {
                expect(() =>
                    shouldCommitSwipe({ width: 400, dismissThreshold: 0.4, velocityThreshold }),
                ).toThrowError(/velocityThreshold/i)
            },
        )
    })

    describe('resolveExitOffset', () => {
        it.each([
            [false, 320, SwipeToDismissValue.StartToEnd, 320],
            [false, 320, SwipeToDismissValue.EndToStart, -320],
            [true, 320, SwipeToDismissValue.StartToEnd, -320],
            [true, 320, SwipeToDismissValue.EndToStart, 320],
        ])('isRtl=%s width=%i dir=%s -> %i', (isRtl, width, direction, expected) => {
            expect(resolveExitOffset(isRtl, width)(direction)).toBe(expected)
        })

        it.each([
            'settled',
            'up',
            'constructor',
            'toString',
            '__proto__',
        ])('throws for invalid direction "%s"', (invalid) => {
            expect(() => resolveExitOffset(false, 320)(invalid as SwipeToDismissDirection)).toThrowError(
                /invalid direction/i,
            )
        })
    })

    describe('SwipeToDismissDefinition & SwipeToDismissStyles', () => {
        const cssText = SwipeToDismissStyles.map((s) => s.cssText).join('\n')

        it('defines directional background and shape tokens', () => {
            expect(SwipeToDismissDefinition['start-background-color']).toBeDefined()
            expect(SwipeToDismissDefinition['start-content-color']).toBeDefined()
            expect(SwipeToDismissDefinition['end-background-color']).toBeDefined()
            expect(SwipeToDismissDefinition['end-content-color']).toBeDefined()
            expect(SwipeToDismissDefinition['background-padding-inline']).toBe('24px')
        })

        it('uses zero var() fallbacks on private --_* tokens', () => {
            expect(cssText).not.toMatch(/var\(--_[^,)]+,/)
        })

        it('enforces touch-action: pan-y, [hidden], isolation: isolate, and WCAG media queries', () => {
            expect(cssText).toContain('touch-action: pan-y')
            expect(cssText).toContain('[hidden]')
            expect(cssText).toContain('isolation: isolate')
            expect(cssText).toContain('@media (prefers-reduced-motion: reduce)')
            expect(cssText).toContain('@media (forced-colors: active)')
            expect(cssText).toContain('@media (prefers-contrast: more)')
            expect(cssText).toContain('@media (prefers-contrast: less)')
            expect(cssText).toMatch(/@media \(prefers-contrast: less\)\s*\{\s*\.background\.active\s*\{/)
        })
    })
})
