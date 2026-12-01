/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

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
 * transform on `el`. Returns `0` when no transform is applied.
 */
export const readTranslateAxis = (axis: 'x' | 'y') => {
    if (axis !== 'x' && axis !== 'y') {
        throw new Error(`readTranslateAxis: invalid axis "${String(axis)}", expected "x" or "y"`)
    }
    const index = axis === 'x' ? 4 : 5
    return (el: HTMLElement): number => {
        const transform = getComputedStyle(el).transform
        if (!transform || transform === 'none') return 0
        const match = transform.match(/matrix\([^)]*\)/)
        if (!match) return 0
        const parts = match[0].slice(7, -1).split(',').map((s) => parseFloat(s.trim()))
        const value = parts.length >= 6 ? parts[index] : 0
        return Number.isFinite(value) ? value : 0
    }
}

/**
 * Run a {@link SheetAnimation} on the sheet's container and (when modal) scrim,
 * wiring each `Animation` to `options.signal` for cancellation.
 */
export async function runSheetAnimation(options: IRunSheetAnimationOptions): Promise<void> {
    const { container, scrim, isModal, quick, animation, signal } = options
    if (quick || signal?.aborted) return
    if (!container || (isModal && !scrim)) return

    const targets: Array<[Element, SheetAnimationArgs[]]> = [
        [container, animation.container ?? []],
    ]
    if (isModal && scrim) {
        targets.push([scrim, animation.scrim ?? []])
    }

    const animations: Animation[] = []
    for (const [element, argsList] of targets) {
        for (const args of argsList) {
            const anim = element.animate(...args)
            signal?.addEventListener('abort', () => anim.cancel(), { once: true })
            animations.push(anim)
        }
    }

    if (animations.length === 0) return

    await Promise.all(
        animations.map((anim) =>
            anim.finished.catch(() => {
                // Ignore intentional AbortErrors when calling anim.cancel().
            }),
        ),
    )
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
        Array.from(animations).map((animation) =>
            animation.finished.catch(() => {
                // Ignore intentional interruptions (replace or cancel).
            }),
        ),
    )
}
