/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import { OverlayPlacements } from '../overlay-types'
import {
    assertValidOverlayPoint,
    createVirtualPointElement,
    getDirectionFromPlacement,
    getPlacementSlideOffset,
    isBlockEndAnchored,
    mirrorPlacementForRtl,
} from './geometry'

describe('Overlay geometry pure helpers', () => {
    it.each([
        [OverlayPlacements.Top, 'top'],
        [OverlayPlacements.TopStart, 'top'],
        [OverlayPlacements.TopEnd, 'top'],
        [OverlayPlacements.Bottom, 'bottom'],
        [OverlayPlacements.BottomStart, 'bottom'],
        [OverlayPlacements.BottomEnd, 'bottom'],
        [OverlayPlacements.Left, 'left'],
        [OverlayPlacements.LeftStart, 'left'],
        [OverlayPlacements.LeftEnd, 'left'],
        [OverlayPlacements.Right, 'right'],
        [OverlayPlacements.RightStart, 'right'],
        [OverlayPlacements.RightEnd, 'right'],
    ] as const)('getDirectionFromPlacement(%s) -> %s', (placement, expected) => {
        expect(getDirectionFromPlacement(placement)).toBe(expected)
    })

    it.each(['', 'center', 'constructor', 'toString'])('getDirectionFromPlacement rejects invalid "%s"', (invalid) => {
        expect(() => getDirectionFromPlacement(invalid as OverlayPlacements)).toThrow(/Invalid overlay placement/)
    })

    it.each([
        [OverlayPlacements.Left, OverlayPlacements.Right],
        [OverlayPlacements.LeftStart, OverlayPlacements.RightStart],
        [OverlayPlacements.LeftEnd, OverlayPlacements.RightEnd],
        [OverlayPlacements.Right, OverlayPlacements.Left],
        [OverlayPlacements.RightStart, OverlayPlacements.LeftStart],
        [OverlayPlacements.RightEnd, OverlayPlacements.LeftEnd],
        [OverlayPlacements.Top, OverlayPlacements.Top],
        [OverlayPlacements.TopStart, OverlayPlacements.TopStart],
        [OverlayPlacements.TopEnd, OverlayPlacements.TopEnd],
        [OverlayPlacements.Bottom, OverlayPlacements.Bottom],
        [OverlayPlacements.BottomStart, OverlayPlacements.BottomStart],
        [OverlayPlacements.BottomEnd, OverlayPlacements.BottomEnd],
    ] as const)('mirrorPlacementForRtl(%s) -> %s', (placement, expected) => {
        expect(mirrorPlacementForRtl(placement)).toBe(expected)
    })

    it.each(['', 'center', 'constructor', 'toString'])('mirrorPlacementForRtl rejects invalid "%s"', (invalid) => {
        expect(() => mirrorPlacementForRtl(invalid as OverlayPlacements)).toThrow(/Invalid overlay placement/)
    })

    it.each([
        [OverlayPlacements.Top, true],
        [OverlayPlacements.TopStart, true],
        [OverlayPlacements.TopEnd, true],
        [OverlayPlacements.LeftEnd, true],
        [OverlayPlacements.RightEnd, true],
        [OverlayPlacements.Bottom, false],
        [OverlayPlacements.BottomStart, false],
        [OverlayPlacements.BottomEnd, false],
        [OverlayPlacements.Left, false],
        [OverlayPlacements.LeftStart, false],
        [OverlayPlacements.Right, false],
        [OverlayPlacements.RightStart, false],
        [undefined, false],
    ] as const)('isBlockEndAnchored(%s) -> %s', (placement, expected) => {
        expect(isBlockEndAnchored(placement)).toBe(expected)
    })

    it.each(['', 'center', 'constructor', 'toString'])('isBlockEndAnchored rejects invalid "%s"', (invalid) => {
        expect(() => isBlockEndAnchored(invalid as OverlayPlacements)).toThrow(/Invalid overlay placement/)
    })

    it('assertValidOverlayPoint validates finite coordinates and throws on NaN/Infinity', () => {
        expect(assertValidOverlayPoint(0, -12.5)).toEqual({ x: 0, y: -12.5 })
        expect(() => assertValidOverlayPoint(Number.NaN, 0)).toThrow(/finite numbers/)
        expect(() => assertValidOverlayPoint(0, Number.POSITIVE_INFINITY)).toThrow(/finite numbers/)
        expect(() => assertValidOverlayPoint(Number.NEGATIVE_INFINITY, 0)).toThrow(/finite numbers/)
    })

    it('createVirtualPointElement creates a 0x0 DOMRect at (x, y)', () => {
        const virtual = createVirtualPointElement(42, 84)
        const rect = virtual.getBoundingClientRect()
        expect(rect.x).toBe(42)
        expect(rect.y).toBe(84)
        expect(rect.top).toBe(84)
        expect(rect.left).toBe(42)
        expect(rect.bottom).toBe(84)
        expect(rect.right).toBe(42)
        expect(rect.width).toBe(0)
        expect(rect.height).toBe(0)
    })

    it('getPlacementSlideOffset computes directional slide offsets', () => {
        const offset10 = getPlacementSlideOffset(10)
        expect(offset10(OverlayPlacements.TopEnd)).toEqual({ x: 0, y: 10 })
        expect(offset10(OverlayPlacements.Bottom)).toEqual({ x: 0, y: -10 })
        expect(offset10(OverlayPlacements.LeftStart)).toEqual({ x: 10, y: 0 })
        expect(offset10(OverlayPlacements.RightEnd)).toEqual({ x: -10, y: 0 })
    })
})
