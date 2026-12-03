/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { isCSSResult, isCSSVariableProvider, isPlainObject } from './token-helpers'

export { isCSSResult, isCSSVariableProvider, isPlainObject }

export const CornerKeys = ['start-start', 'start-end', 'end-start', 'end-end'] as const

export const CornerPropMap: Record<
    typeof CornerKeys[number],
    readonly ['startStart' | 'startEnd' | 'endStart' | 'endEnd', typeof CornerKeys[number]]
> = {
    'start-start': ['startStart', 'start-start'],
    'start-end'  : ['startEnd', 'start-end'],
    'end-start'  : ['endStart', 'end-start'],
    'end-end'    : ['endEnd', 'end-end']
}

/**
 * Normalizes the user-provided prefix into the `-shape` base.
 *
 * An empty prefix is a valid input: it yields the bare `shape` base, which
 * produces `shape-*` keys (e.g. `shape-start-start`).
 */
export function normalizePrefix(prefix: unknown): string {
    if (typeof prefix !== 'string') {
        throw new Error('[expandShape] Prefix must be a string.')
    }
    const clean = prefix.trim().replace(/^--/, '').replace(/-+$/, '')
    if (clean === 'shape' || clean.endsWith('-shape')) {
        return clean
    }
    return clean.length === 0 ? 'shape' : `${clean}-shape`
}
