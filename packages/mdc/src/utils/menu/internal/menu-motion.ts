/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { IMenuStaggerDelays, IMenuStaggerTiming } from '../menu-types'

export const DefaultMenuStaggerTiming = {
    enterSpanMs: 250,
    exitLeadMs: 50,
    exitSpanMs: 80,
} as const

const assertNonNegativeFinite = (value: number, label: string): number => {
    if (!Number.isFinite(value) || value < 0) {
        throw new Error(`[menu-motion] ${label} must be a non-negative finite number, received ${value}.`)
    }
    return value
}

/**
 * Computes per-item enter and exit stagger delays (`{ openDelayMs, closeDelayMs }[]`)
 * for `count` menu items. Upward-opening menus stagger bottom-to-top on enter and
 * top-to-bottom on exit.
 */
export const computeMenuStaggerDelays = (
    upwards: boolean,
    timing: IMenuStaggerTiming = DefaultMenuStaggerTiming,
) => (count: number): readonly IMenuStaggerDelays[] => {
    const enterSpanMs = assertNonNegativeFinite(timing.enterSpanMs ?? DefaultMenuStaggerTiming.enterSpanMs, 'enterSpanMs')
    const exitLeadMs = assertNonNegativeFinite(timing.exitLeadMs ?? DefaultMenuStaggerTiming.exitLeadMs, 'exitLeadMs')
    const exitSpanMs = assertNonNegativeFinite(timing.exitSpanMs ?? DefaultMenuStaggerTiming.exitSpanMs, 'exitSpanMs')

    if (!Number.isInteger(count) || count < 0) {
        throw new Error(`[menu-motion] Item count must be a non-negative integer, received ${count}.`)
    }
    if (count === 0) {
        return []
    }

    const openStep = enterSpanMs / count
    const closeStep = exitSpanMs / count
    const delays: IMenuStaggerDelays[] = []

    for (let index = 0; index < count; index++) {
        const openIndex = upwards ? count - 1 - index : index
        const closeIndex = upwards ? index : count - 1 - index
        delays.push({
            openDelayMs: openStep * openIndex,
            closeDelayMs: exitLeadMs + closeStep * closeIndex,
        })
    }

    return delays
}

/**
 * Returns `true` when a resolved Floating-UI placement anchors the menu at its
 * block end (so the surface opens upwards relative to the trigger).
 */
export const isMenuUpwardPlacement = (placement: string | undefined): boolean => {
    if (!placement) {
        return false
    }
    return placement === 'top' ||
        placement.startsWith('top-') ||
        ((placement.startsWith('left') || placement.startsWith('right')) && placement.endsWith('-end'))
}
