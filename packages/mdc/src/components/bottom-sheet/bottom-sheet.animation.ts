/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Easing } from '@sandlada/mdk'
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
 *  - Scrim: opacity `fromScrim` -> 0.32 over 500ms, linear.
 *  - Container: `translateY(fromY)` -> `translateY(toY)` over 500ms, Emphasized.
 */
export const BottomSheetDefaultOpenAnimation = (
    toY: number = 0,
    fromY: number | string = '100%',
    fromScrim: number = 0,
): BottomSheetAnimation => ({
    scrim: [
        [
            [
                { opacity: fromScrim },
                { opacity: SheetScrimOpacityPeak },
            ],
            { duration: 500, easing: 'linear' },
        ],
    ],
    container: [
        [
            [
                { transform: `translateY(${formatTranslateY(fromY)})` },
                { transform: `translateY(${toY}px)` },
            ],
            { duration: 500, easing: Easing.Emphasized.ToCSSValue() },
        ],
    ],
})

/**
 * The default bottom-sheet close animation. Mirror of `BottomSheetDefaultOpenAnimation`
 * with shorter durations and the accelerating easing curve.
 *  - Scrim: opacity `fromScrim` -> 0 over 150ms, linear.
 *  - Container: `translateY(fromY)` -> `translateY(100%)` over 150ms, EmphasizedAccelerate.
 */
export const BottomSheetDefaultCloseAnimation = (
    fromY: number = 0,
    fromScrim: number = SheetScrimOpacityPeak,
): BottomSheetAnimation => ({
    scrim: [
        [
            [
                { opacity: fromScrim },
                { opacity: 0 },
            ],
            { duration: 150, easing: 'linear' },
        ],
    ],
    container: [
        [
            [
                { transform: `translateY(${fromY}px)` },
                { transform: 'translateY(100%)' },
            ],
            { duration: 150, easing: Easing.EmphasizedAccelerate.ToCSSValue() },
        ],
    ],
})

/**
 * The detent-change animation. Animates `translateY` from `fromY` to `toY`
 * over 350ms Emphasized and restores scrim to `0.32` whenever `|fromY - toY| > 0.5`.
 */
export const BottomSheetDetentChangeAnimation = (
    fromY: number,
    toY: number,
    fromScrim: number = SheetScrimOpacityPeak,
): BottomSheetAnimation => {
    if (Math.abs(fromY - toY) <= 0.5) {
        return { container: [] }
    }
    return {
        scrim: [
            [
                [
                    { opacity: fromScrim },
                    { opacity: SheetScrimOpacityPeak },
                ],
                { duration: 350, easing: 'linear' },
            ],
        ],
        container: [
            [
                [
                    { transform: `translateY(${fromY}px)` },
                    { transform: `translateY(${toY}px)` },
                ],
                { duration: 350, easing: Easing.Emphasized.ToCSSValue() },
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
): BottomSheetAnimation => ({
    scrim: [
        [
            [
                { opacity: fromScrim },
                { opacity: SheetScrimOpacityPeak },
            ],
            { duration: 250, easing: 'linear' },
        ],
    ],
    container: [
        [
            [
                { transform: `translateY(${fromY}px)` },
                { transform: `translateY(${toY}px)` },
            ],
            { duration: 250, easing: Easing.EmphasizedDecelerate.ToCSSValue() },
        ],
    ],
})

/**
 * The drag-commit-close animation. Animates the container from `fromY`
 * out the bottom of the viewport, and fades the scrim from `fromScrim` to 0.
 */
export const BottomSheetDragCommitCloseAnimation = (
    fromY: number,
    fromScrim: number = SheetScrimOpacityPeak,
): BottomSheetAnimation => ({
    scrim: [
        [
            [
                { opacity: fromScrim },
                { opacity: 0 },
            ],
            { duration: 200, easing: 'linear' },
        ],
    ],
    container: [
        [
            [
                { transform: `translateY(${fromY}px)` },
                { transform: 'translateY(100%)' },
            ],
            { duration: 200, easing: Easing.EmphasizedAccelerate.ToCSSValue() },
        ],
    ],
})
