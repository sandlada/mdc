/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
    AdaptiveNavigationSuiteType,
    calculateNavigationSuiteType,
    calculatePosture,
    calculateWindowAdaptiveInfo,
    postureFromViewportSegments,
    type IHingeBounds,
    type IHingeInfo,
} from './window-adaptive-info'

describe('WindowAdaptiveInfo, Posture, and NavigationSuiteType', () => {
    it('calculates posture from vertical and horizontal hinges', () => {
        const verticalHinge = {
            bounds      : { left: 400, top: 0, right: 424, bottom: 800 },
            isFlat      : true,
            isVertical  : true,
            isSeparating: true,
            isOccluding : true,
        }
        const horizontalHinge = {
            bounds      : { left: 0, top: 380, right: 800, bottom: 400 },
            isFlat      : false,
            isVertical  : false,
            isSeparating: true,
            isOccluding : true,
        }

        const bookPosture = calculatePosture([verticalHinge])
        expect(bookPosture.isTabletop).toBe(false)
        expect(bookPosture.verticalHinges).toHaveLength(1)
        expect(bookPosture.horizontalHinges).toHaveLength(0)

        const tabletopPosture = calculatePosture([horizontalHinge])
        expect(tabletopPosture.isTabletop).toBe(true)
        expect(tabletopPosture.horizontalHinges).toHaveLength(1)
        expect(tabletopPosture.hingeList).toHaveLength(1)
    })

    it('throws on invalid hinge bounds', () => {
        expect(() => calculatePosture([{
            bounds      : { left: 200, top: 0, right: 100, bottom: 400 },
            isFlat      : true,
            isVertical  : true,
            isSeparating: true,
            isOccluding : false,
        }])).toThrow()
    })

    it('derives posture from browser viewport segments', () => {
        const contentBox = { left: 0, top: 0, right: 900, bottom: 600 }
        const single = postureFromViewportSegments(contentBox)([contentBox])
        expect(single.isTabletop).toBe(false)
        expect(single.hingeList).toEqual([])

        const dualVertical = postureFromViewportSegments(contentBox)([
            { left: 0, top: 0, right: 430, bottom: 600 },
            { left: 470, top: 0, right: 900, bottom: 600 },
        ])
        expect(dualVertical.isTabletop).toBe(false)
        expect(dualVertical.verticalHinges).toHaveLength(1)
        expect(dualVertical.verticalHinges[0]).toMatchObject({
            bounds      : { left: 430, top: 0, right: 470, bottom: 600 },
            isVertical  : true,
            isSeparating: true,
            isOccluding : true,
        })

        const stackedTabletop = postureFromViewportSegments(contentBox)([
            { left: 0, top: 0, right: 900, bottom: 290 },
            { left: 0, top: 310, right: 900, bottom: 600 },
        ])
        expect(stackedTabletop.isTabletop).toBe(true)
        expect(stackedTabletop.horizontalHinges).toHaveLength(1)
        expect(stackedTabletop.horizontalHinges[0].bounds).toEqual({ left: 0, top: 290, right: 900, bottom: 310 })
    })

    it('resolves NavigationSuiteType across size classes and tabletop posture', () => {
        const all = { hasDrawer: true, hasRail: true, hasNavigationBar: true }

        expect(calculateNavigationSuiteType(calculateWindowAdaptiveInfo({ width: 1200, height: 800 }), {})).toBe(
            AdaptiveNavigationSuiteType.None,
        )
        expect(calculateNavigationSuiteType(calculateWindowAdaptiveInfo({ width: 400, height: 800 }), all)).toBe(
            AdaptiveNavigationSuiteType.NavigationBar,
        )
        expect(calculateNavigationSuiteType(calculateWindowAdaptiveInfo({ width: 1000, height: 400 }), all)).toBe(
            AdaptiveNavigationSuiteType.NavigationBar,
        )
        expect(calculateNavigationSuiteType(calculateWindowAdaptiveInfo({ width: 700, height: 800 }), all)).toBe(
            AdaptiveNavigationSuiteType.NavigationRail,
        )
        expect(calculateNavigationSuiteType(calculateWindowAdaptiveInfo({ width: 1000, height: 800 }), all)).toBe(
            AdaptiveNavigationSuiteType.NavigationRail,
        )
        expect(calculateNavigationSuiteType(calculateWindowAdaptiveInfo({ width: 1280, height: 800 }), all)).toBe(
            AdaptiveNavigationSuiteType.NavigationDrawer,
        )
        expect(calculateNavigationSuiteType(calculateWindowAdaptiveInfo({ width: 1800, height: 900 }), all)).toBe(
            AdaptiveNavigationSuiteType.NavigationDrawer,
        )

        const tabletopInfo = calculateWindowAdaptiveInfo({
            width  : 1280,
            height : 800,
            posture: calculatePosture([{
                bounds      : { left: 0, top: 380, right: 1280, bottom: 400 },
                isFlat      : false,
                isVertical  : false,
                isSeparating: true,
                isOccluding : true,
            }]),
        })
        expect(calculateNavigationSuiteType(tabletopInfo, all)).toBe(AdaptiveNavigationSuiteType.NavigationBar)
    })

    it.each([
        // Compact width / height / tabletop fallback order: NavigationBar -> NavigationRail -> NavigationDrawer
        { width: 400, height: 800, tabletop: false, options: { hasRail: true, hasDrawer: true }, expected: AdaptiveNavigationSuiteType.NavigationRail },
        { width: 400, height: 800, tabletop: false, options: { hasDrawer: true }, expected: AdaptiveNavigationSuiteType.NavigationDrawer },
        { width: 1000, height: 400, tabletop: false, options: { hasRail: true }, expected: AdaptiveNavigationSuiteType.NavigationRail },
        { width: 1000, height: 800, tabletop: true, options: { hasDrawer: true }, expected: AdaptiveNavigationSuiteType.NavigationDrawer },
        // Large / ExtraLarge fallback order: NavigationDrawer -> NavigationRail -> NavigationBar
        { width: 1280, height: 800, tabletop: false, options: { hasRail: true, hasNavigationBar: true }, expected: AdaptiveNavigationSuiteType.NavigationRail },
        { width: 1680, height: 900, tabletop: false, options: { hasNavigationBar: true }, expected: AdaptiveNavigationSuiteType.NavigationBar },
        // Medium / Expanded fallback order: NavigationRail -> NavigationDrawer -> NavigationBar
        { width: 700, height: 800, tabletop: false, options: { hasDrawer: true, hasNavigationBar: true }, expected: AdaptiveNavigationSuiteType.NavigationDrawer },
        { width: 1000, height: 800, tabletop: false, options: { hasNavigationBar: true }, expected: AdaptiveNavigationSuiteType.NavigationBar },
    ])('resolves NavigationSuiteType fallback order for $width x $height (tabletop=$tabletop)', ({ width, height, tabletop, options, expected }) => {
        const posture = tabletop
            ? calculatePosture([{
                bounds      : { left: 0, top: 380, right: width, bottom: 400 },
                isFlat      : false,
                isVertical  : false,
                isSeparating: true,
                isOccluding : true,
            }])
            : undefined
        const info = calculateWindowAdaptiveInfo({ width, height, posture })
        expect(calculateNavigationSuiteType(info, options)).toBe(expected)
    })

    it.each<[string, IHingeBounds]>([
        ['NaN left', { left: Number.NaN, top: 0, right: 10, bottom: 10 }],
        ['Infinity right', { left: 0, top: 0, right: Number.POSITIVE_INFINITY, bottom: 10 }],
        ['right < left', { left: 20, top: 0, right: 10, bottom: 10 }],
        ['bottom < top', { left: 0, top: 20, right: 10, bottom: 10 }],
    ])('throws on invalid bounds (%s) in calculatePosture and postureFromViewportSegments', (_label, badBounds) => {
        expect(() => calculatePosture([{
            bounds      : badBounds,
            isFlat      : true,
            isVertical  : true,
            isSeparating: false,
            isOccluding : false,
        }])).toThrow('Invalid adaptive hinge bounds')

        expect(() => postureFromViewportSegments(badBounds)([])).toThrow('Invalid adaptive hinge bounds')
        expect(() => postureFromViewportSegments({ left: 0, top: 0, right: 100, bottom: 100 })([badBounds])).toThrow(
            'Invalid adaptive hinge bounds',
        )
    })

    it('handles horizontal flat non-separating hinges and edge cases in viewport segments', () => {
        const flatNonSeparating = calculatePosture([{
            bounds      : { left: 0, top: 380, right: 800, bottom: 400 },
            isFlat      : true,
            isVertical  : false,
            isSeparating: false,
            isOccluding : false,
        }])
        expect(flatNonSeparating.isTabletop).toBe(false)

        const contentBox = { left: 100, top: 100, right: 900, bottom: 600 }
        // Empty segments returns EmptyPosture
        expect(postureFromViewportSegments(contentBox)([])).toEqual({
            isTabletop      : false,
            hingeList       : [],
            verticalHinges  : [],
            horizontalHinges: [],
        })

        // Non-matching vertical/horizontal spans, overlapping segments, out-of-box segments, and touching non-occluding seam
        const posture = postureFromViewportSegments(contentBox)([
            // Mismatched top/bottom with rest -> ignored
            { left: 100, top: 100, right: 200, bottom: 300 },
            // Seam to the left of contentBox -> ignored
            { left: 0, top: 100, right: 50, bottom: 600 },
            { left: 60, top: 100, right: 90, bottom: 600 },
            // Touching non-occluding seam inside contentBox -> isOccluding: false
            { left: 100, top: 100, right: 400, bottom: 600 },
            { left: 400, top: 100, right: 700, bottom: 600 },
            // Overlapping segments -> ignored
            { left: 650, top: 100, right: 900, bottom: 600 },
            // Seam to the right of contentBox -> ignored
            { left: 950, top: 100, right: 1000, bottom: 600 },
        ])
        expect(posture.verticalHinges).toHaveLength(1)
        expect(posture.verticalHinges[0].isOccluding).toBe(false)
        expect(posture.verticalHinges[0].bounds).toEqual({ left: 300, top: 0, right: 300, bottom: 500 })

        // Disjoint vertical overlap with contentBox -> top >= bottom skipped
        const disjoint = postureFromViewportSegments({ left: 0, top: 700, right: 900, bottom: 900 })([
            { left: 0, top: 0, right: 400, bottom: 600 },
            { left: 450, top: 0, right: 900, bottom: 600 },
        ])
        expect(disjoint.hingeList).toEqual([])
    })

    it('preserves hinge partitioning invariants in calculatePosture (property-based)', () => {
        const boundsArb = fc.record({
            left  : fc.integer({ min: 0, max: 1000 }),
            top   : fc.integer({ min: 0, max: 1000 }),
            width : fc.integer({ min: 0, max: 500 }),
            height: fc.integer({ min: 0, max: 500 }),
        }).map(({ left, top, width, height }) => ({
            left,
            top,
            right : left + width,
            bottom: top + height,
        }))
        const hingeArb: fc.Arbitrary<IHingeInfo> = fc.record({
            bounds      : boundsArb,
            isFlat      : fc.boolean(),
            isVertical  : fc.boolean(),
            isSeparating: fc.boolean(),
            isOccluding : fc.boolean(),
        })

        fc.assert(fc.property(fc.array(hingeArb, { maxLength: 10 }), (hinges) => {
            const posture = calculatePosture(hinges)
            expect(posture.hingeList).toHaveLength(hinges.length)
            expect(posture.verticalHinges.length + posture.horizontalHinges.length).toBe(hinges.length)
            expect(posture.verticalHinges.every(h => h.isVertical)).toBe(true)
            expect(posture.horizontalHinges.every(h => !h.isVertical)).toBe(true)
            const expectedTabletop = posture.horizontalHinges.some(h => !h.isFlat || h.isSeparating)
            expect(posture.isTabletop).toBe(expectedTabletop)
        }))
    })
})
