/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { isReducedMotion } from '../motion'

/**
 * Shared scrim peak opacity per Material Design 3 sheet specification.
 * Mirrors `--_enabled-container-opacity-modal` in sheet definitions.
 */
export const SheetScrimOpacityPeak = 0.32

/**
 * Arguments tuple for `Element.prototype.animate`.
 */
export type SheetAnimationArgs = Parameters<Element['animate']>

/**
 * A collection of sheet WAAPI animations for scrim and container elements.
 */
export interface SheetAnimation {
    scrim?: SheetAnimationArgs[]
    container?: SheetAnimationArgs[]
}

/**
 * Options for {@link runSheetAnimation}.
 */
export interface IRunSheetAnimationOptions {
    container: HTMLElement | null
    scrim: HTMLElement | null
    isModal: boolean
    quick: boolean
    animation: SheetAnimation
    signal?: AbortSignal
}

/**
 * Read the translation component (`x` or `y`) from a computed `matrix(...)`
 * or `matrix3d(...)` transform on `el`. Returns `0` when no transform is applied.
 */
export const readTranslateAxis = (axis: 'x' | 'y') => {
    if (axis !== 'x' && axis !== 'y') {
        throw new Error(`readTranslateAxis: invalid axis "${String(axis)}", expected "x" or "y"`)
    }
    return (el: HTMLElement): number => {
        const transform = getComputedStyle(el).transform
        if (!transform || transform === 'none') return 0
        try {
            const matrix = new DOMMatrix(transform)
            const value = axis === 'x' ? matrix.m41 : matrix.m42
            return Number.isFinite(value) ? value : 0
        } catch {
            return 0
        }
    }
}

const ignoreAbortError = (error: unknown): void => {
    if ((error as DOMException | null)?.name !== 'AbortError') {
        throw error
    }
}

/**
 * Run a {@link SheetAnimation} on the sheet's container and (when modal) scrim,
 * wiring each `Animation` to `options.signal` for cancellation.
 */
export async function runSheetAnimation(options: IRunSheetAnimationOptions): Promise<void> {
    const { container, scrim, isModal, quick, animation, signal } = options
    if (quick || signal?.aborted) return
    if (!container || (isModal && !scrim) || isReducedMotion(container)) return

    const targets: Array<[Element, SheetAnimationArgs[]]> = [
        [container, animation.container ?? []],
    ]
    if (isModal && scrim) {
        targets.push([scrim, animation.scrim ?? []])
    }

    const animations: Animation[] = []
    const onAbort = () => {
        for (const anim of animations) {
            anim.cancel()
        }
    }
    signal?.addEventListener('abort', onAbort, { once: true })

    try {
        for (const [element, argsList] of targets) {
            for (const args of argsList) {
                animations.push(element.animate(...args))
            }
        }

        if (animations.length === 0) return

        await Promise.all(
            animations.map((anim) => anim.finished.catch(ignoreAbortError)),
        )
    } finally {
        signal?.removeEventListener('abort', onAbort)
    }
}

/**
 * Await all active CSS transitions/animations on the sheet's dialog subtree
 * and scrim element.
 */
export async function waitForSheetTransitions(
    dialog: Element | null,
    scrim?: Element | null,
): Promise<void> {
    const animations = new Set<Animation>([
        ...(dialog?.getAnimations?.({ subtree: true }) ?? []),
        ...(scrim?.getAnimations?.() ?? []),
    ])
    if (animations.size === 0) return
    await Promise.all(
        Array.from(animations).map((animation) => animation.finished.catch(ignoreAbortError)),
    )
}
