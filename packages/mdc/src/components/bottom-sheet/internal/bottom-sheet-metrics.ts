/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { SheetScrimOpacityPeak } from '../../../utils/sheet'
import type { BottomSheetDetent, BottomSheetDragTarget } from '../bottom-sheet.interface'

/**
 * Input parameters for {@link resolveBottomSheetDetentMetrics}.
 */
export interface IBottomSheetDetentMetricsInput {
    viewportWidth: number
    viewportHeight: number
    containerHeight: number
    multiDetent: boolean
    detent?: BottomSheetDetent
    headerAndHandleHeight?: number
    maxPeekOverride?: number
    maxHeight?: number
}

/**
 * Resolved 2-stage or 3-stage bottom sheet detent dimensions (in CSS px).
 */
export interface IBottomSheetDetentMetrics {
    maxFull: number
    maxPeek: number
    fullHeight: number
    peekHeight: number
    deltaH: number
    hasPeek: boolean
}

/**
 * Input parameters for {@link resolveBottomSheetDragTarget}.
 */
export interface IBottomSheetDragTargetInput {
    y: number
    startY: number
    velocity: number
    fullHeight: number
    peekHeight: number
    deltaH: number
    initialDetent?: BottomSheetDetent
}

/**
 * Resolved snap target and decision reason for {@link resolveBottomSheetDragTarget}.
 */
export interface IBottomSheetDragTargetResult {
    target: BottomSheetDragTarget
    reason: 'distance' | 'velocity'
}

const WideViewportBreakpointPx = 640
const WideViewportTopInsetPx = 56
const NarrowViewportTopInsetPx = 72
const MaxFullViewportRatio = 0.96
const MaxPeekViewportRatio = 0.4
const NormalFlickVelocityPxPerMs = 0.5
const FastFlickVelocityPxPerMs = 1.4
const MinDetentThresholdPx = 40
const MinPeekCloseThresholdPx = 30
const DetentThresholdFraction = 0.25

const clampUnit = (value: number): number => Math.min(1, Math.max(0, value))

/**
 * Compute unified full-height bottom sheet detent metrics (`maxFull`, `maxPeek`,
 * `fullHeight`, `peekHeight`, `deltaH`, `hasPeek`) from viewport and container dimensions.
 */
export function resolveBottomSheetDetentMetrics(
    input: IBottomSheetDetentMetricsInput,
): IBottomSheetDetentMetrics {
    const {
        viewportWidth,
        viewportHeight,
        containerHeight,
        multiDetent,
        headerAndHandleHeight,
        maxPeekOverride,
        maxHeight,
    } = input

    const topInset = viewportWidth > WideViewportBreakpointPx
        ? WideViewportTopInsetPx
        : NarrowViewportTopInsetPx
    const viewportMaxFull = Math.max(
        0,
        Math.min(MaxFullViewportRatio * viewportHeight, viewportHeight - topInset),
    )
    const maxFull = maxHeight !== undefined && maxHeight > 0
        ? Math.min(viewportMaxFull, maxHeight)
        : viewportMaxFull
    const baseMaxPeek = maxPeekOverride !== undefined && maxPeekOverride > 0
        ? maxPeekOverride
        : MaxPeekViewportRatio * viewportHeight
    const maxPeek = Math.min(baseMaxPeek, maxFull)

    const fullHeight = containerHeight
    if (!multiDetent) {
        return {
            maxFull,
            maxPeek,
            fullHeight,
            peekHeight: fullHeight,
            deltaH: 0,
            hasPeek: false,
        }
    }

    const peekTarget = headerAndHandleHeight !== undefined && headerAndHandleHeight > 0
        ? headerAndHandleHeight
        : maxPeek
    const peekHeight = Math.min(fullHeight, peekTarget)
    const deltaH = Math.max(0, fullHeight - peekHeight)

    return {
        maxFull,
        maxPeek,
        fullHeight,
        peekHeight,
        deltaH,
        hasPeek: deltaH > 0,
    }
}

/**
 * Decide the target resting state (`'full' | 'peek' | 'closed'`) and reason
 * (`'velocity' | 'distance'`) upon pointer release in the unified `y in [0, fullHeight]`
 * coordinate space.
 */
export function resolveBottomSheetDragTarget(
    input: IBottomSheetDragTargetInput,
): IBottomSheetDragTargetResult {
    const {
        y,
        startY,
        velocity,
        fullHeight,
        peekHeight,
        deltaH,
    } = input

    if (deltaH <= 0) {
        if (velocity > NormalFlickVelocityPxPerMs) {
            return { target: 'closed', reason: 'velocity' }
        }
        if (velocity < -NormalFlickVelocityPxPerMs) {
            return { target: 'full', reason: 'velocity' }
        }
        const closeThreshold = Math.max(MinDetentThresholdPx, fullHeight * DetentThresholdFraction)
        return y >= closeThreshold
            ? { target: 'closed', reason: 'distance' }
            : { target: 'full', reason: 'distance' }
    }

    const closeThreshold = Math.max(MinPeekCloseThresholdPx, peekHeight * DetentThresholdFraction)

    if (velocity > FastFlickVelocityPxPerMs) {
        return { target: 'closed', reason: 'velocity' }
    }
    if (velocity > NormalFlickVelocityPxPerMs) {
        return {
            target: startY >= deltaH || y >= deltaH + closeThreshold ? 'closed' : 'peek',
            reason: 'velocity',
        }
    }
    if (velocity < -NormalFlickVelocityPxPerMs) {
        return {
            target: y <= deltaH || velocity < -FastFlickVelocityPxPerMs ? 'full' : 'peek',
            reason: 'velocity',
        }
    }

    const expandThreshold = Math.max(MinDetentThresholdPx, deltaH * DetentThresholdFraction)
    const collapseThreshold = Math.max(MinDetentThresholdPx, deltaH * DetentThresholdFraction)

    if (y >= deltaH + closeThreshold) {
        return { target: 'closed', reason: 'distance' }
    }
    if (y > startY && startY < deltaH) {
        return {
            target: y >= collapseThreshold ? 'peek' : 'full',
            reason: 'distance',
        }
    }
    if (y < startY && startY >= deltaH) {
        return {
            target: y <= deltaH - expandThreshold ? 'full' : 'peek',
            reason: 'distance',
        }
    }

    return {
        target: y < deltaH / 2 ? 'full' : 'peek',
        reason: 'distance',
    }
}

/**
 * Compute scrim opacity across the continuous `y in [0, fullHeight]` axis.
 * In 3-stage mode (`deltaH > 0`), opacity stays at `0.32` for `y <= deltaH`
 * and interpolates smoothly from `0.32` to `0` between `deltaH` and `fullHeight`.
 */
export function computeBottomSheetScrimOpacity(
    y: number,
    deltaH: number,
    peekHeight: number,
    fullHeight: number,
): number {
    if (deltaH <= 0) {
        if (fullHeight <= 0) {
            return y <= 0 ? SheetScrimOpacityPeak : 0
        }
        return SheetScrimOpacityPeak * (1 - clampUnit(y / fullHeight))
    }

    if (y <= deltaH) {
        return SheetScrimOpacityPeak
    }

    const remaining = fullHeight - deltaH > 0 ? fullHeight - deltaH : peekHeight
    if (remaining <= 0) {
        return 0
    }
    const progress = clampUnit((y - deltaH) / remaining)
    return SheetScrimOpacityPeak * (1 - progress)
}
