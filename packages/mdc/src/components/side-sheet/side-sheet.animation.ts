/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import {
    MotionRole,
    MotionScheme,
    MotionSpeed,
    resolveMotionToken,
} from '../../utils/motion'
import {
    SheetScrimOpacityPeak,
    type SheetAnimation,
    type SheetAnimationArgs,
} from '../../utils/sheet'

/**
 * A side-sheet animation's arguments. See `Element.prototype.animate`.
 */
export type SideSheetAnimationArgs = SheetAnimationArgs

/**
 * A collection of side-sheet animations. Each element of the sheet may have
 * multiple animations.
 */
export type SideSheetAnimation = SheetAnimation

/**
 * The programmatic open animation. Slides the container in from `fromDx`
 * to `0` using `MotionScheme` spatial default token (500ms).
 */
export const SideSheetOpenAnimation = (
    fromDx: number,
    motionScheme: MotionScheme = MotionScheme.Expressive,
): SideSheetAnimation => {
    const token = resolveMotionToken(motionScheme)(MotionRole.Spatial)(MotionSpeed.Default)
    return {
        container: [
            [
                [
                    { transform: `translateX(${fromDx}px)` },
                    { transform: 'translateX(0px)' },
                ],
                { duration: token.duration.Value, easing: token.easing.ToCSSValue() },
            ],
        ],
    }
}

/**
 * The programmatic close animation. Slides the container from `fromDx`
 * to `toDx` using `MotionScheme` effects fast token (150ms).
 */
export const SideSheetCloseAnimation = (
    fromDx: number,
    toDx: number,
    motionScheme: MotionScheme = MotionScheme.Expressive,
): SideSheetAnimation => {
    const token = resolveMotionToken(motionScheme)(MotionRole.Effects)(MotionSpeed.Fast)
    return {
        container: [
            [
                [
                    { transform: `translateX(${fromDx}px)` },
                    { transform: `translateX(${toDx}px)` },
                ],
                { duration: token.duration.Value, easing: token.easing.ToCSSValue() },
            ],
        ],
    }
}

/**
 * The drag-commit-close animation. Animates the container from `fromDx`
 * to `toDx`, and fades the scrim to 0 using `MotionScheme` effects default token (200ms).
 */
export const SideSheetDragCommitCloseAnimation = (
    fromDx: number,
    toDx: number,
    scrimCurrent: number,
    motionScheme: MotionScheme = MotionScheme.Expressive,
): SideSheetAnimation => {
    const token = resolveMotionToken(motionScheme)(MotionRole.Effects)(MotionSpeed.Default)
    const duration = token.duration.Value
    return {
        scrim: [
            [
                [
                    { opacity: scrimCurrent },
                    { opacity: 0 },
                ],
                { duration, easing: 'linear' },
            ],
        ],
        container: [
            [
                [
                    { transform: `translateX(${fromDx}px)` },
                    { transform: `translateX(${toDx}px)` },
                ],
                { duration, easing: token.easing.ToCSSValue() },
            ],
        ],
    }
}

/**
 * The drag-snap-back animation. Animates the container from `fromDx`
 * back to `0` and restores scrim opacity using `MotionScheme` spatial fast token.
 */
export const SideSheetDragSnapBackAnimation = (
    fromDx: number,
    scrimCurrent: number,
    motionScheme: MotionScheme = MotionScheme.Expressive,
): SideSheetAnimation => {
    const token = resolveMotionToken(motionScheme)(MotionRole.Spatial)(MotionSpeed.Fast)
    const duration = token.duration.Value
    return {
        scrim: [
            [
                [
                    { opacity: scrimCurrent },
                    { opacity: SheetScrimOpacityPeak },
                ],
                { duration, easing: 'linear' },
            ],
        ],
        container: [
            [
                [
                    { transform: `translateX(${fromDx}px)` },
                    { transform: 'translateX(0)' },
                ],
                { duration, easing: token.easing.ToCSSValue() },
            ],
        ],
    }
}

/**
 * The drag-snap-to-peek animation (peek mode, closed sheet).
 */
export const SideSheetDragSnapToPeekAnimation = (
    fromDx: number,
    toDx: number,
    motionScheme: MotionScheme = MotionScheme.Expressive,
): SideSheetAnimation => {
    const token = resolveMotionToken(motionScheme)(MotionRole.Spatial)(MotionSpeed.Fast)
    return {
        container: [
            [
                [
                    { transform: `translateX(${fromDx}px)` },
                    { transform: `translateX(${toDx}px)` },
                ],
                { duration: token.duration.Value, easing: token.easing.ToCSSValue() },
            ],
        ],
    }
}

/**
 * The reveal-commit animation (peek mode).
 */
export const SideSheetDragRevealOpenAnimation = (
    fromDx: number,
    motionScheme: MotionScheme = MotionScheme.Expressive,
): SideSheetAnimation => {
    const token = resolveMotionToken(motionScheme)(MotionRole.Spatial)(MotionSpeed.Fast)
    return {
        container: [
            [
                [
                    { transform: `translateX(${fromDx}px)` },
                    { transform: 'translateX(0)' },
                ],
                { duration: token.duration.Value, easing: token.easing.ToCSSValue() },
            ],
        ],
    }
}

/**
 * The drag-relocate (edge flip) animation.
 */
export const SideSheetDragRelocateAnimation = (
    newDx: number,
    motionScheme: MotionScheme = MotionScheme.Expressive,
): SideSheetAnimation => {
    const token = resolveMotionToken(motionScheme)(MotionRole.Spatial)(MotionSpeed.Fast)
    return {
        container: [
            [
                [
                    { transform: `translateX(${newDx}px)` },
                    { transform: 'translateX(0)' },
                ],
                { duration: token.duration.Value, easing: token.easing.ToCSSValue() },
            ],
        ],
    }
}
