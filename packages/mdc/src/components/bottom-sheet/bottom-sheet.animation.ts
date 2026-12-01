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

/**
 * The default bottom-sheet open animation.
 *  - Scrim: opacity 0 -> 0.32 over 500ms, linear.
 *  - Container: translateY(100%) -> translateY(0) over 500ms, Emphasized.
 */
export const BottomSheetDefaultOpenAnimation = (): BottomSheetAnimation => ({
    scrim: [
        [
            [
                { opacity: 0 },
                { opacity: SheetScrimOpacityPeak },
            ],
            { duration: 500, easing: 'linear' },
        ],
    ],
    container: [
        [
            [
                { transform: 'translateY(100%)' },
                { transform: 'translateY(0)' },
            ],
            { duration: 500, easing: Easing.Emphasized.ToCSSValue() },
        ],
    ],
})

/**
 * The default bottom-sheet close animation. Mirror of `BottomSheetDefaultOpenAnimation`
 * with shorter durations and the accelerating easing curve.
 *  - Scrim: opacity 0.32 -> 0 over 150ms, linear.
 *  - Container: translateY(0) -> translateY(100%) over 150ms, EmphasizedAccelerate.
 */
export const BottomSheetDefaultCloseAnimation = (): BottomSheetAnimation => ({
    scrim: [
        [
            [
                { opacity: SheetScrimOpacityPeak },
                { opacity: 0 },
            ],
            { duration: 150, easing: 'linear' },
        ],
    ],
    container: [
        [
            [
                { transform: 'translateY(0)' },
                { transform: 'translateY(100%)' },
            ],
            { duration: 150, easing: Easing.EmphasizedAccelerate.ToCSSValue() },
        ],
    ],
})

/**
 * The detent-change animation. Animates `translateY` from a current offset
 * (e.g. mid-snap from a drag) back to 0 while the CSS rule for the new detent's
 * `max-height` is applied via the variant class.
 */
export const BottomSheetDetentChangeAnimation = (
    direction: 'expand' | 'collapse',
    currentOffset: number,
): BottomSheetAnimation => {
    void direction
    return {
        container: Math.abs(currentOffset) > 0.5
            ? [
                [
                    [
                        { transform: `translateY(${currentOffset}px)` },
                        { transform: 'translateY(0)' },
                    ],
                    { duration: 350, easing: Easing.Emphasized.ToCSSValue() },
                ],
            ]
            : [],
    }
}

/**
 * The drag-snap-back animation. Animates the container from the current drag
 * offset back to its resting position, and the scrim from its current
 * (interpolated) opacity back to the peak.
 */
export const BottomSheetDragSnapBackAnimation = (
    fromDy: number,
    scrimCurrent: number,
): BottomSheetAnimation => ({
    scrim: [
        [
            [
                { opacity: scrimCurrent },
                { opacity: SheetScrimOpacityPeak },
            ],
            { duration: 250, easing: 'linear' },
        ],
    ],
    container: [
        [
            [
                { transform: `translateY(${fromDy}px)` },
                { transform: 'translateY(0)' },
            ],
            { duration: 250, easing: Easing.EmphasizedDecelerate.ToCSSValue() },
        ],
    ],
})

/**
 * The drag-commit-close animation. Animates the container from the current
 * drag offset out the bottom of the viewport, and fades the scrim to 0.
 */
export const BottomSheetDragCommitCloseAnimation = (
    fromDy: number,
    scrimCurrent: number,
): BottomSheetAnimation => ({
    scrim: [
        [
            [
                { opacity: scrimCurrent },
                { opacity: 0 },
            ],
            { duration: 200, easing: 'linear' },
        ],
    ],
    container: [
        [
            [
                { transform: `translateY(${fromDy}px)` },
                { transform: 'translateY(100%)' },
            ],
            { duration: 200, easing: Easing.EmphasizedAccelerate.ToCSSValue() },
        ],
    ],
})
