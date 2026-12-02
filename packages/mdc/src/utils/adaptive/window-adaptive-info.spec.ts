/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import {
    AdaptiveNavigationSuiteType,
    calculateNavigationSuiteType,
    calculatePosture,
    calculateWindowAdaptiveInfo,
    postureFromViewportSegments,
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
})
