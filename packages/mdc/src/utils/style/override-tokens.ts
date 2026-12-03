/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Token override helpers for `utils/style`: emit public
 * (`--mdc-<prefix>-*`) override declarations, optionally wrapped in a
 * selector. Pure string building without schema / at-rule logic.
 */

import { unsafeCSS, type CSSResult } from 'lit'
import { formatTokenValue, normalizeOptions, publicName } from './internal/token-helpers'

export interface OverrideTokensOptions {
    /**
     * Public CSS custom property prefix (e.g. `'--mdc-button'`).
     */
    readonly prefix: string

    /**
     * Optional selector to wrap override declarations with (e.g. `':host([data-theme="dark"])'`).
     */
    readonly selector?: string
}

/**
 * Pure functional, curried token override generator.
 *
 * @example
 * ```typescript
 * import { overrideTokens } from '../../utils/style'
 *
 * const brandStyles = overrideTokens('--mdc-button')({
 *     'container-color': '#005fb0'
 * })()
 * ```
 */
export function overrideTokens<TDef extends Record<string, any> = Record<string, any>>(
    prefixOrOptions: string | OverrideTokensOptions
) {
    const options = normalizeOptions(prefixOrOptions)

    return (
        tokens: Partial<Record<keyof TDef | string, any>>
    ) => (
        _definition?: TDef
    ): CSSResult => {
        if (!tokens || typeof tokens !== 'object') {
            return unsafeCSS('')
        }

        const declarations: string[] = []

        for (const [key, rawVal] of Object.entries(tokens)) {
            if (rawVal === null || rawVal === undefined) {
                continue
            }

            const cleanKey = key.startsWith('--') ? key.slice(2) : key
            const formattedVal = formatTokenValue(rawVal)

            if (formattedVal.length > 0) {
                declarations.push(`${publicName(options.prefix, cleanKey)}: ${formattedVal};`)
            }
        }

        if (declarations.length === 0) {
            return unsafeCSS('')
        }

        if (options.selector && options.selector.trim().length > 0) {
            const indented = declarations.map((d) => `    ${d}`).join('\n')
            return unsafeCSS(`${options.selector} {\n${indented}\n}`)
        }

        return unsafeCSS(declarations.join('\n'))
    }
}
