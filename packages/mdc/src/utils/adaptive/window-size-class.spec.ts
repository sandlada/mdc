/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import {
    AdaptiveContainerQueries,
    AdaptiveMediaQueries,
    calculateWindowSizeClass,
    heightContainerQuery,
    heightMediaQuery,
    isHeightAtLeastBreakpoint,
    isWidthAtLeastBreakpoint,
    resolveHeightSizeClass,
    resolveWidthSizeClass,
    widthContainerQuery,
    widthMediaQuery,
    WindowHeightBreakpoints,
    WindowHeightSizeClass,
    WindowWidthBreakpoints,
    WindowWidthSizeClass,
} from './window-size-class'

describe('WindowSizeClass breakpoints and resolution', () => {
    it('matches AndroidX WindowSizeClass lower-bound constants', () => {
        expect(WindowWidthBreakpoints).toEqual({
            Compact   : 0,
            Medium    : 600,
            Expanded  : 840,
            Large     : 1200,
            ExtraLarge: 1600,
        })
        expect(WindowHeightBreakpoints).toEqual({
            Compact : 0,
            Medium  : 480,
            Expanded: 900,
        })
    })

    it('resolves all five width size classes at exact boundaries', () => {
        expect(resolveWidthSizeClass(0)).toBe(WindowWidthSizeClass.Compact)
        expect(resolveWidthSizeClass(599.9)).toBe(WindowWidthSizeClass.Compact)
        expect(resolveWidthSizeClass(600)).toBe(WindowWidthSizeClass.Medium)
        expect(resolveWidthSizeClass(839.9)).toBe(WindowWidthSizeClass.Medium)
        expect(resolveWidthSizeClass(840)).toBe(WindowWidthSizeClass.Expanded)
        expect(resolveWidthSizeClass(1199.9)).toBe(WindowWidthSizeClass.Expanded)
        expect(resolveWidthSizeClass(1200)).toBe(WindowWidthSizeClass.Large)
        expect(resolveWidthSizeClass(1599.9)).toBe(WindowWidthSizeClass.Large)
        expect(resolveWidthSizeClass(1600)).toBe(WindowWidthSizeClass.ExtraLarge)
        expect(resolveWidthSizeClass(2560)).toBe(WindowWidthSizeClass.ExtraLarge)
    })

    it('resolves all three height size classes at exact boundaries', () => {
        expect(resolveHeightSizeClass(0)).toBe(WindowHeightSizeClass.Compact)
        expect(resolveHeightSizeClass(479.9)).toBe(WindowHeightSizeClass.Compact)
        expect(resolveHeightSizeClass(480)).toBe(WindowHeightSizeClass.Medium)
        expect(resolveHeightSizeClass(899.9)).toBe(WindowHeightSizeClass.Medium)
        expect(resolveHeightSizeClass(900)).toBe(WindowHeightSizeClass.Expanded)
        expect(resolveHeightSizeClass(1440)).toBe(WindowHeightSizeClass.Expanded)
    })

    it('throws on negative or non-finite dimensions', () => {
        expect(() => resolveWidthSizeClass(-1)).toThrow()
        expect(() => resolveWidthSizeClass(Number.NaN)).toThrow()
        expect(() => resolveWidthSizeClass(Number.POSITIVE_INFINITY)).toThrow()
        expect(() => resolveHeightSizeClass(-10)).toThrow()
        expect(() => resolveHeightSizeClass(Number.NaN)).toThrow()
        expect(() => calculateWindowSizeClass(-1, 600)).toThrow()
        expect(() => calculateWindowSizeClass(600, Number.NaN)).toThrow()
    })

    it('computes complete WindowSizeClass snapshots and supports at-least predicates', () => {
        const sizeClass = calculateWindowSizeClass(1024, 768)
        expect(sizeClass).toEqual({
            width          : 1024,
            height         : 768,
            widthSizeClass : WindowWidthSizeClass.Expanded,
            heightSizeClass: WindowHeightSizeClass.Medium,
        })

        expect(isWidthAtLeastBreakpoint(WindowWidthSizeClass.Compact)(sizeClass)).toBe(true)
        expect(isWidthAtLeastBreakpoint(WindowWidthSizeClass.Medium)(sizeClass)).toBe(true)
        expect(isWidthAtLeastBreakpoint(WindowWidthSizeClass.Expanded)(sizeClass)).toBe(true)
        expect(isWidthAtLeastBreakpoint(WindowWidthSizeClass.Large)(sizeClass)).toBe(false)
        expect(isWidthAtLeastBreakpoint(1024)(sizeClass)).toBe(true)
        expect(isWidthAtLeastBreakpoint(1025)(sizeClass)).toBe(false)

        expect(isHeightAtLeastBreakpoint(WindowHeightSizeClass.Medium)(sizeClass)).toBe(true)
        expect(isHeightAtLeastBreakpoint(WindowHeightSizeClass.Expanded)(sizeClass)).toBe(false)
        expect(isHeightAtLeastBreakpoint(768)(sizeClass)).toBe(true)
        expect(isHeightAtLeastBreakpoint(769)(sizeClass)).toBe(false)
    })

    it('throws on invalid breakpoint arguments', () => {
        const sizeClass = calculateWindowSizeClass(840, 600)
        expect(() => isWidthAtLeastBreakpoint(-5)(sizeClass)).toThrow()
        expect(() => isWidthAtLeastBreakpoint('invalid' as WindowWidthSizeClass)(sizeClass)).toThrow()
        expect(() => isHeightAtLeastBreakpoint(Number.NaN)(sizeClass)).toThrow()
        expect(() => isHeightAtLeastBreakpoint('invalid' as WindowHeightSizeClass)(sizeClass)).toThrow()
    })

    it('builds matching CSS media and container query strings', () => {
        expect(widthMediaQuery(WindowWidthSizeClass.Medium)).toBe('(min-width: 600px)')
        expect(widthMediaQuery(WindowWidthSizeClass.ExtraLarge)).toBe('(min-width: 1600px)')
        expect(widthMediaQuery(960)).toBe('(min-width: 960px)')
        expect(heightMediaQuery(WindowHeightSizeClass.Expanded)).toBe('(min-height: 900px)')

        expect(widthContainerQuery(WindowWidthSizeClass.Expanded)).toBe('(inline-size >= 840px)')
        expect(heightContainerQuery(WindowHeightSizeClass.Medium)).toBe('(block-size >= 480px)')

        expect(AdaptiveMediaQueries.WidthLarge).toBe('(min-width: 1200px)')
        expect(AdaptiveContainerQueries.WidthExtraLarge).toBe('(inline-size >= 1600px)')
    })
})
