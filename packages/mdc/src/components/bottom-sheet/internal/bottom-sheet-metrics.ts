/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { BottomSheetDetent } from '../bottom-sheet.interface'

/**
 * Input parameters for {@link resolveBottomSheetDetentMetrics}.
 */
export interface IBottomSheetDetentMetricsInput {
    viewportWidth: number
    viewportHeight: number
    containerHeight: number
    multiDetent: boolean
    detent: BottomSheetDetent
    headerAndHandleHeight?: number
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
}

const WideViewportBreakpointPx = 640
const WideViewportTopInsetPx = 56
const NarrowViewportTopInsetPx = 72
const MaxFullViewportRatio = 0.96
const MaxPeekViewportRatio = 0.4

/**
 * Compute bottom sheet detent heights (`maxFull`, `maxPeek`, `fullHeight`,
 * `peekHeight`, `deltaH`) from viewport and container dimensions.
 */
export function resolveBottomSheetDetentMetrics(
    input: IBottomSheetDetentMetricsInput,
): IBottomSheetDetentMetrics {
    const {
        viewportWidth,
        viewportHeight,
        containerHeight,
        multiDetent,
        detent,
        headerAndHandleHeight,
    } = input

    const topInset = viewportWidth > WideViewportBreakpointPx
        ? WideViewportTopInsetPx
        : NarrowViewportTopInsetPx
    const maxFull = Math.max(
        0,
        Math.min(MaxFullViewportRatio * viewportHeight, viewportHeight - topInset),
    )
    const maxPeek = Math.min(MaxPeekViewportRatio * viewportHeight, maxFull)

    if (!multiDetent) {
        return {
            maxFull,
            maxPeek,
            fullHeight: containerHeight,
            peekHeight: containerHeight,
            deltaH: 0,
        }
    }

    if (detent === 'peek') {
        const peekHeight = containerHeight
        const fullHeight = Math.max(containerHeight, maxFull)
        return {
            maxFull,
            maxPeek,
            fullHeight,
            peekHeight,
            deltaH: Math.max(0, fullHeight - peekHeight),
        }
    }

    const fullHeight = containerHeight
    const peekHeight = headerAndHandleHeight !== undefined
        ? Math.min(fullHeight, Math.max(headerAndHandleHeight, maxPeek))
        : Math.min(fullHeight, maxPeek)

    return {
        maxFull,
        maxPeek,
        fullHeight,
        peekHeight,
        deltaH: Math.max(0, fullHeight - peekHeight),
    }
}
