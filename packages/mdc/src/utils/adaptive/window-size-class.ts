/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

/**
 * Width breakpoints (CSS px) aligned with AndroidX `WindowSizeClass.WIDTH_DP_*_LOWER_BOUND`.
 */
export const WindowWidthBreakpoints = {
    Compact   : 0,
    Medium    : 600,
    Expanded  : 840,
    Large     : 1200,
    ExtraLarge: 1600,
} as const
export type WindowWidthBreakpoints = (typeof WindowWidthBreakpoints)[keyof typeof WindowWidthBreakpoints]

/**
 * Height breakpoints (CSS px) aligned with AndroidX `WindowSizeClass.HEIGHT_DP_*_LOWER_BOUND`.
 */
export const WindowHeightBreakpoints = {
    Compact : 0,
    Medium  : 480,
    Expanded: 900,
} as const
export type WindowHeightBreakpoints = (typeof WindowHeightBreakpoints)[keyof typeof WindowHeightBreakpoints]

/**
 * Canonical Material Design 3 width window size classes.
 */
export const WindowWidthSizeClass = {
    Compact   : 'compact',
    Medium    : 'medium',
    Expanded  : 'expanded',
    Large     : 'large',
    ExtraLarge: 'extra-large',
} as const
export type WindowWidthSizeClass = (typeof WindowWidthSizeClass)[keyof typeof WindowWidthSizeClass]

/**
 * Canonical Material Design 3 height window size classes.
 */
export const WindowHeightSizeClass = {
    Compact : 'compact',
    Medium  : 'medium',
    Expanded: 'expanded',
} as const
export type WindowHeightSizeClass = (typeof WindowHeightSizeClass)[keyof typeof WindowHeightSizeClass]

/**
 * Source used to measure adaptive breakpoints.
 * - `container`: measures the host or target element's own content box (`ResizeObserver`).
 * - `viewport`: measures the browser window viewport (`window.innerWidth` / `window.innerHeight`).
 */
export const AdaptiveBreakpointSource = {
    Container: 'container',
    Viewport : 'viewport',
} as const
export type AdaptiveBreakpointSource = (typeof AdaptiveBreakpointSource)[keyof typeof AdaptiveBreakpointSource]

/**
 * Resolved window size class snapshot for a given CSS pixel width and height.
 */
export interface IWindowSizeClass {
    readonly width          : number
    readonly height         : number
    readonly widthSizeClass : WindowWidthSizeClass
    readonly heightSizeClass: WindowHeightSizeClass
}

const WidthBreakpointByClass: Readonly<Record<WindowWidthSizeClass, number>> = {
    [WindowWidthSizeClass.Compact]   : WindowWidthBreakpoints.Compact,
    [WindowWidthSizeClass.Medium]    : WindowWidthBreakpoints.Medium,
    [WindowWidthSizeClass.Expanded]  : WindowWidthBreakpoints.Expanded,
    [WindowWidthSizeClass.Large]     : WindowWidthBreakpoints.Large,
    [WindowWidthSizeClass.ExtraLarge]: WindowWidthBreakpoints.ExtraLarge,
}

const HeightBreakpointByClass: Readonly<Record<WindowHeightSizeClass, number>> = {
    [WindowHeightSizeClass.Compact] : WindowHeightBreakpoints.Compact,
    [WindowHeightSizeClass.Medium]  : WindowHeightBreakpoints.Medium,
    [WindowHeightSizeClass.Expanded]: WindowHeightBreakpoints.Expanded,
}

const assertNonNegativeFinite = (label: string) => (value: number): void => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        throw new Error(`${label} must be a non-negative finite number`)
    }
}

/**
 * Resolves the MD3 width window size class for a non-negative finite CSS pixel width.
 */
export const resolveWidthSizeClass = (width: number): WindowWidthSizeClass => {
    assertNonNegativeFinite('Width')(width)
    if (width < WindowWidthBreakpoints.Medium) return WindowWidthSizeClass.Compact
    if (width < WindowWidthBreakpoints.Expanded) return WindowWidthSizeClass.Medium
    if (width < WindowWidthBreakpoints.Large) return WindowWidthSizeClass.Expanded
    if (width < WindowWidthBreakpoints.ExtraLarge) return WindowWidthSizeClass.Large
    return WindowWidthSizeClass.ExtraLarge
}

/**
 * Resolves the MD3 height window size class for a non-negative finite CSS pixel height.
 */
export const resolveHeightSizeClass = (height: number): WindowHeightSizeClass => {
    assertNonNegativeFinite('Height')(height)
    if (height < WindowHeightBreakpoints.Medium) return WindowHeightSizeClass.Compact
    if (height < WindowHeightBreakpoints.Expanded) return WindowHeightSizeClass.Medium
    return WindowHeightSizeClass.Expanded
}

/**
 * Computes a complete `IWindowSizeClass` snapshot from CSS pixel dimensions.
 */
export const calculateWindowSizeClass = (width: number, height: number): IWindowSizeClass => ({
    width,
    height,
    widthSizeClass : resolveWidthSizeClass(width),
    heightSizeClass: resolveHeightSizeClass(height),
})

const resolveWidthThreshold = (breakpoint: number | WindowWidthSizeClass): number => {
    if (typeof breakpoint === 'number') {
        assertNonNegativeFinite('Width breakpoint')(breakpoint)
        return breakpoint
    }
    if (!Object.hasOwn(WidthBreakpointByClass, breakpoint)) {
        throw new Error(`Invalid width window size class: ${String(breakpoint)}`)
    }
    return WidthBreakpointByClass[breakpoint]
}

const resolveHeightThreshold = (breakpoint: number | WindowHeightSizeClass): number => {
    if (typeof breakpoint === 'number') {
        assertNonNegativeFinite('Height breakpoint')(breakpoint)
        return breakpoint
    }
    if (!Object.hasOwn(HeightBreakpointByClass, breakpoint)) {
        throw new Error(`Invalid height window size class: ${String(breakpoint)}`)
    }
    return HeightBreakpointByClass[breakpoint]
}

/**
 * Data-last predicate mirroring AndroidX `WindowSizeClass.isWidthAtLeastBreakpoint`.
 */
export const isWidthAtLeastBreakpoint = (breakpoint: number | WindowWidthSizeClass) =>
    (sizeClass: Pick<IWindowSizeClass, 'width'>): boolean => {
        const threshold = resolveWidthThreshold(breakpoint)
        assertNonNegativeFinite('Width')(sizeClass.width)
        return sizeClass.width >= threshold
    }

/**
 * Data-last predicate mirroring AndroidX `WindowSizeClass.isHeightAtLeastBreakpoint`.
 */
export const isHeightAtLeastBreakpoint = (breakpoint: number | WindowHeightSizeClass) =>
    (sizeClass: Pick<IWindowSizeClass, 'height'>): boolean => {
        const threshold = resolveHeightThreshold(breakpoint)
        assertNonNegativeFinite('Height')(sizeClass.height)
        return sizeClass.height >= threshold
    }

/**
 * Builds a CSS media query string (`(min-width: ...px)`) for an MD3 width size class or pixel breakpoint.
 */
export const widthMediaQuery = (breakpoint: number | WindowWidthSizeClass): string =>
    `(min-width: ${resolveWidthThreshold(breakpoint)}px)`

/**
 * Builds a CSS media query string (`(min-height: ...px)`) for an MD3 height size class or pixel breakpoint.
 */
export const heightMediaQuery = (breakpoint: number | WindowHeightSizeClass): string =>
    `(min-height: ${resolveHeightThreshold(breakpoint)}px)`

/**
 * Builds a CSS container query string (`(inline-size >= ...px)`) for an MD3 width size class or pixel breakpoint.
 */
export const widthContainerQuery = (breakpoint: number | WindowWidthSizeClass): string =>
    `(inline-size >= ${resolveWidthThreshold(breakpoint)}px)`

/**
 * Builds a CSS container query string (`(block-size >= ...px)`) for an MD3 height size class or pixel breakpoint.
 */
export const heightContainerQuery = (breakpoint: number | WindowHeightSizeClass): string =>
    `(block-size >= ${resolveHeightThreshold(breakpoint)}px)`

/**
 * Precomputed CSS media query strings for MD3 width and height window size classes.
 */
export const AdaptiveMediaQueries = {
    WidthMedium    : `(min-width: ${WindowWidthBreakpoints.Medium}px)`,
    WidthExpanded  : `(min-width: ${WindowWidthBreakpoints.Expanded}px)`,
    WidthLarge     : `(min-width: ${WindowWidthBreakpoints.Large}px)`,
    WidthExtraLarge: `(min-width: ${WindowWidthBreakpoints.ExtraLarge}px)`,
    HeightMedium   : `(min-height: ${WindowHeightBreakpoints.Medium}px)`,
    HeightExpanded : `(min-height: ${WindowHeightBreakpoints.Expanded}px)`,
} as const
export type AdaptiveMediaQueries = (typeof AdaptiveMediaQueries)[keyof typeof AdaptiveMediaQueries]

/**
 * Precomputed CSS container query strings for MD3 width and height window size classes.
 */
export const AdaptiveContainerQueries = {
    WidthMedium    : `(inline-size >= ${WindowWidthBreakpoints.Medium}px)`,
    WidthExpanded  : `(inline-size >= ${WindowWidthBreakpoints.Expanded}px)`,
    WidthLarge     : `(inline-size >= ${WindowWidthBreakpoints.Large}px)`,
    WidthExtraLarge: `(inline-size >= ${WindowWidthBreakpoints.ExtraLarge}px)`,
    HeightMedium   : `(block-size >= ${WindowHeightBreakpoints.Medium}px)`,
    HeightExpanded : `(block-size >= ${WindowHeightBreakpoints.Expanded}px)`,
} as const
export type AdaptiveContainerQueries = (typeof AdaptiveContainerQueries)[keyof typeof AdaptiveContainerQueries]
