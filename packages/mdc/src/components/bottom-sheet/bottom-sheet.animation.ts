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
 * A bottom-sheet animation's arguments. See `Element.prototype.animate`.
 */
export type BottomSheetAnimationArgs = SheetAnimationArgs

/**
 * A collection of bottom-sheet animations. Each element of the sheet may have
 * multiple animations.
 */
export type BottomSheetAnimation = SheetAnimation

const formatTranslateY = (value: number | string): string =>
    typeof value === 'number' ? `${value}px` : value

/**
 * The default bottom-sheet open animation.
 * Uses `MotionScheme` spatial default token (500ms, Expressive or Standard).
 */
export const BottomSheetDefaultOpenAnimation = (
    toY: number = 0,
    fromY: number | string = '100%',
    fromScrim: number = 0,
    motionScheme: MotionScheme = MotionScheme.Expressive,
): BottomSheetAnimation => {
    const token = resolveMotionToken(motionScheme)(MotionRole.Spatial)(MotionSpeed.Default)
    const duration = token.duration.Value
    return {
        scrim: [
            [
                [
                    { opacity: fromScrim },
                    { opacity: SheetScrimOpacityPeak },
                ],
                { duration, easing: 'linear' },
            ],
        ],
        container: [
            [
                [
                    { transform: `translateY(${formatTranslateY(fromY)})` },
                    { transform: `translateY(${toY}px)` },
                ],
                { duration, easing: token.easing.ToCSSValue() },
            ],
        ],
    }
}

/**
 * The default bottom-sheet close animation.
 * Uses `MotionScheme` effects fast token (150ms, Expressive or Standard).
 */
export const BottomSheetDefaultCloseAnimation = (
    fromY: number = 0,
    fromScrim: number = SheetScrimOpacityPeak,
    motionScheme: MotionScheme = MotionScheme.Expressive,
): BottomSheetAnimation => {
    const token = resolveMotionToken(motionScheme)(MotionRole.Effects)(MotionSpeed.Fast)
    const duration = token.duration.Value
    return {
        scrim: [
            [
                [
                    { opacity: fromScrim },
                    { opacity: 0 },
                ],
                { duration, easing: 'linear' },
            ],
        ],
        container: [
            [
                [
                    { transform: `translateY(${fromY}px)` },
                    { transform: 'translateY(100%)' },
                ],
                { duration, easing: token.easing.ToCSSValue() },
            ],
        ],
    }
}

/**
 * The detent-change animation. Animates `translateY` from `fromY` to `toY`
 * using `MotionScheme` spatial fast token whenever `|fromY - toY| > 0.5`.
 */
export const BottomSheetDetentChangeAnimation = (
    fromY: number,
    toY: number,
    fromScrim: number = SheetScrimOpacityPeak,
    motionScheme: MotionScheme = MotionScheme.Expressive,
): BottomSheetAnimation => {
    if (Math.abs(fromY - toY) <= 0.5) {
        return { container: [] }
    }
    const token = resolveMotionToken(motionScheme)(MotionRole.Spatial)(MotionSpeed.Fast)
    const duration = token.duration.Value
    return {
        scrim: [
            [
                [
                    { opacity: fromScrim },
                    { opacity: SheetScrimOpacityPeak },
                ],
                { duration, easing: 'linear' },
            ],
        ],
        container: [
            [
                [
                    { transform: `translateY(${fromY}px)` },
                    { transform: `translateY(${toY}px)` },
                ],
                { duration, easing: token.easing.ToCSSValue() },
            ],
        ],
    }
}

/**
 * The drag-snap-back animation. Animates the container from `fromY`
 * to `toY` (`0` for `full` or `deltaH` for `peek`), and the scrim from
 * `fromScrim` back to the peak.
 */
export const BottomSheetDragSnapBackAnimation = (
    fromY: number,
    toY: number = 0,
    fromScrim: number = SheetScrimOpacityPeak,
    motionScheme: MotionScheme = MotionScheme.Expressive,
): BottomSheetAnimation => {
    const token = resolveMotionToken(motionScheme)(MotionRole.Spatial)(MotionSpeed.Fast)
    const duration = token.duration.Value
    return {
        scrim: [
            [
                [
                    { opacity: fromScrim },
                    { opacity: SheetScrimOpacityPeak },
                ],
                { duration, easing: 'linear' },
            ],
        ],
        container: [
            [
                [
                    { transform: `translateY(${fromY}px)` },
                    { transform: `translateY(${toY}px)` },
                ],
                { duration, easing: token.easing.ToCSSValue() },
            ],
        ],
    }
}

/**
 * The drag-commit-close animation. Animates the container from `fromY`
 * out the bottom of the viewport, and fades the scrim from `fromScrim` to 0.
 */
export const BottomSheetDragCommitCloseAnimation = (
    fromY: number,
    fromScrim: number = SheetScrimOpacityPeak,
    motionScheme: MotionScheme = MotionScheme.Expressive,
): BottomSheetAnimation => {
    const token = resolveMotionToken(motionScheme)(MotionRole.Effects)(MotionSpeed.Default)
    const duration = token.duration.Value
    return {
        scrim: [
            [
                [
                    { opacity: fromScrim },
                    { opacity: 0 },
                ],
                { duration, easing: 'linear' },
            ],
        ],
        container: [
            [
                [
                    { transform: `translateY(${fromY}px)` },
                    { transform: 'translateY(100%)' },
                ],
                { duration, easing: token.easing.ToCSSValue() },
            ],
        ],
    }
}
