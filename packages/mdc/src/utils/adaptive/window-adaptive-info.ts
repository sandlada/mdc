/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import {
    calculateWindowSizeClass,
    WindowHeightSizeClass,
    WindowWidthSizeClass,
    type IWindowSizeClass,
} from './window-size-class'

/**
 * Physical rectangle in CSS pixels relative to a content box or viewport.
 */
export interface IHingeBounds {
    readonly left  : number
    readonly top   : number
    readonly right : number
    readonly bottom: number
}

/**
 * Fold or hinge descriptor aligned with AndroidX `HingeInfo`.
 */
export interface IHingeInfo {
    readonly bounds      : IHingeBounds
    readonly isFlat      : boolean
    readonly isVertical  : boolean
    readonly isSeparating: boolean
    readonly isOccluding : boolean
}

/**
 * Device posture summary aligned with AndroidX `Posture`.
 */
export interface IPosture {
    readonly isTabletop      : boolean
    readonly hingeList       : readonly IHingeInfo[]
    readonly verticalHinges  : readonly IHingeInfo[]
    readonly horizontalHinges: readonly IHingeInfo[]
}

/**
 * Adaptive layout context combining window size class and device posture,
 * aligned with AndroidX `WindowAdaptiveInfo`.
 */
export interface IWindowAdaptiveInfo {
    readonly windowSizeClass: IWindowSizeClass
    readonly posture        : IPosture
}

/**
 * Resolved navigation chrome type aligned with AndroidX `NavigationSuiteType`.
 */
export const AdaptiveNavigationSuiteType = {
    None            : 'none',
    NavigationBar   : 'navigation-bar',
    NavigationRail  : 'navigation-rail',
    NavigationDrawer: 'navigation-drawer',
} as const
export type AdaptiveNavigationSuiteType =
    (typeof AdaptiveNavigationSuiteType)[keyof typeof AdaptiveNavigationSuiteType]

export interface IAdaptiveNavigationSuiteOptions {
    readonly hasDrawer?       : boolean
    readonly hasRail?         : boolean
    readonly hasNavigationBar?: boolean
}

export interface IWindowAdaptiveInfoInput {
    readonly width   : number
    readonly height  : number
    readonly posture?: IPosture
}

const EmptyPosture: IPosture = Object.freeze({
    isTabletop      : false,
    hingeList       : Object.freeze([]),
    verticalHinges  : Object.freeze([]),
    horizontalHinges: Object.freeze([]),
})

const validateBounds = ({ left, top, right, bottom }: IHingeBounds): void => {
    if (![left, top, right, bottom].every(Number.isFinite) || right < left || bottom < top) {
        throw new Error('Invalid adaptive hinge bounds')
    }
}

const transposeBounds = ({ left, top, right, bottom }: IHingeBounds): IHingeBounds => ({
    left  : top,
    right : bottom,
    top   : left,
    bottom: right,
})

const findVerticalSegmentHinges = (contentBox: IHingeBounds) =>
    (segments: readonly IHingeBounds[]): IHingeInfo[] => {
        const hinges: IHingeInfo[] = []
        const columns = segments.toSorted((first, second) => first.left - second.left)
        for (let index = 0; index < columns.length; index++) {
            const segment = columns[index]
            let neighbor: IHingeBounds | undefined
            for (let nextIndex = index + 1; nextIndex < columns.length; nextIndex++) {
                const candidate = columns[nextIndex]
                if (candidate.top === segment.top && candidate.bottom === segment.bottom) {
                    neighbor = candidate
                    break
                }
            }
            if (!neighbor || segment.right > neighbor.left || neighbor.left <= contentBox.left || segment.right >= contentBox.right) continue
            const top = Math.max(segment.top, contentBox.top)
            const bottom = Math.min(segment.bottom, contentBox.bottom)
            if (top >= bottom) continue
            hinges.push({
                bounds: {
                    left  : Math.max(segment.right, contentBox.left) - contentBox.left,
                    right : Math.min(neighbor.left, contentBox.right) - contentBox.left,
                    top   : top - contentBox.top,
                    bottom: bottom - contentBox.top,
                },
                isFlat      : true,
                isVertical  : true,
                isSeparating: true,
                isOccluding : neighbor.left > segment.right,
            })
        }
        return hinges
    }

/**
 * Computes an AndroidX-aligned `IPosture` from a list of hinges.
 */
export const calculatePosture = (hinges: readonly IHingeInfo[]): IPosture => {
    const hingeList: IHingeInfo[] = []
    const verticalHinges: IHingeInfo[] = []
    const horizontalHinges: IHingeInfo[] = []

    for (const hinge of hinges) {
        validateBounds(hinge.bounds)
        const copy: IHingeInfo = { ...hinge, bounds: { ...hinge.bounds } }
        hingeList.push(copy)
        if (copy.isVertical) verticalHinges.push(copy)
        else horizontalHinges.push(copy)
    }

    const isTabletop = horizontalHinges.some(hinge => !hinge.isFlat || hinge.isSeparating)
    return {
        isTabletop,
        hingeList,
        verticalHinges,
        horizontalHinges,
    }
}

/**
 * Maps browser Viewport Segments (`window.viewport.segments`) to an `IPosture`
 * relative to a content box in the same coordinate space.
 */
export const postureFromViewportSegments = (contentBox: IHingeBounds) =>
    (segments: readonly IHingeBounds[]): IPosture => {
        validateBounds(contentBox)
        for (const segment of segments) validateBounds(segment)
        if (segments.length <= 1) return EmptyPosture

        const verticalHinges = findVerticalSegmentHinges(contentBox)(segments)
        const horizontalHinges = findVerticalSegmentHinges(transposeBounds(contentBox))(segments.map(transposeBounds))
            .map(hinge => ({
                ...hinge,
                isVertical: false,
                bounds    : transposeBounds(hinge.bounds),
            }))

        return {
            isTabletop: horizontalHinges.length > 0,
            hingeList : [...verticalHinges, ...horizontalHinges],
            verticalHinges,
            horizontalHinges,
        }
    }

/**
 * Builds an `IWindowAdaptiveInfo` snapshot from CSS pixel dimensions and optional posture.
 */
export const calculateWindowAdaptiveInfo = ({ width, height, posture }: IWindowAdaptiveInfoInput): IWindowAdaptiveInfo => ({
    windowSizeClass: calculateWindowSizeClass(width, height),
    posture        : posture ?? EmptyPosture,
})

/**
 * Computes the recommended adaptive navigation chrome type from `IWindowAdaptiveInfo`,
 * aligned with AndroidX `NavigationSuiteScaffoldDefaults.calculateFromAdaptiveInfo`.
 */
export const calculateNavigationSuiteType = (
    adaptiveInfo: IWindowAdaptiveInfo,
    options: IAdaptiveNavigationSuiteOptions = {},
): AdaptiveNavigationSuiteType => {
    const { hasDrawer = false, hasRail = false, hasNavigationBar = false } = options
    if (!hasDrawer && !hasRail && !hasNavigationBar) return AdaptiveNavigationSuiteType.None

    const { widthSizeClass, heightSizeClass } = adaptiveInfo.windowSizeClass
    if (
        adaptiveInfo.posture.isTabletop ||
        widthSizeClass === WindowWidthSizeClass.Compact ||
        heightSizeClass === WindowHeightSizeClass.Compact
    ) {
        if (hasNavigationBar) return AdaptiveNavigationSuiteType.NavigationBar
        if (hasRail) return AdaptiveNavigationSuiteType.NavigationRail
        return AdaptiveNavigationSuiteType.NavigationDrawer
    }

    if (widthSizeClass === WindowWidthSizeClass.Large || widthSizeClass === WindowWidthSizeClass.ExtraLarge) {
        if (hasDrawer) return AdaptiveNavigationSuiteType.NavigationDrawer
        if (hasRail) return AdaptiveNavigationSuiteType.NavigationRail
        return AdaptiveNavigationSuiteType.NavigationBar
    }

    if (hasRail) return AdaptiveNavigationSuiteType.NavigationRail
    if (hasDrawer) return AdaptiveNavigationSuiteType.NavigationDrawer
    return AdaptiveNavigationSuiteType.NavigationBar
}
