/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import type { CSSLike, ToCSSVariableLike } from '../css-like'

export interface NormalizedTokenOptions {
    readonly prefix: string
    readonly includePublicVars: boolean
    readonly selector?: string
}

export interface TokenOptionsInput {
    readonly prefix: string
    readonly includePublicVars?: boolean
    readonly selector?: string
}

export const isPlainObject = (value: unknown): value is Record<string, any> => {
    if (typeof value !== 'object' || value === null) {
        return false
    }
    const proto = Object.getPrototypeOf(value)
    return proto === Object.prototype || proto === null
}

export const isCSSVariableProvider = (value: unknown): value is ToCSSVariableLike =>
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Record<string, unknown>)['ToCSSVariable'] === 'function'

export const isCSSResult = (value: unknown): value is CSSLike =>
    typeof value === 'object' &&
    value !== null &&
    ('_$cssResult$' in value || 'cssText' in value)

export const isLeafCapableObject = (value: unknown): boolean =>
    isCSSVariableProvider(value) || isCSSResult(value)

export const isPrimitiveValue = (value: unknown): boolean =>
    typeof value === 'string' || typeof value === 'number' || isLeafCapableObject(value)

export const normalizePrefix = (prefix: string): string => {
    const trimmed = prefix.trim()
    const prefixed = trimmed.startsWith('--') ? trimmed : `--${trimmed}`
    return prefixed.replace(/-+$/, '')
}

export const publicName = (prefix: string, name: string): string =>
    prefix.length === 0 ? `--${name}` : `${prefix}-${name}`

export const normalizeOptions = (
    prefixOrOptions: string | TokenOptionsInput
): NormalizedTokenOptions => {
    if (typeof prefixOrOptions === 'string') {
        return {
            prefix: normalizePrefix(prefixOrOptions),
            includePublicVars: true
        }
    }

    const { prefix = '', includePublicVars = true, selector } = prefixOrOptions ?? {}
    return {
        prefix: normalizePrefix(prefix),
        includePublicVars,
        selector
    }
}

export const formatTokenValue = (val: unknown): string => {
    if (val === null || val === undefined) {
        return ''
    }
    if (isCSSVariableProvider(val)) {
        return val.ToCSSVariable()
    }
    if (typeof val === 'object' && val !== null && 'cssText' in val && typeof (val as { cssText: unknown }).cssText === 'string') {
        return (val as { cssText: string }).cssText
    }
    return String(val)
}
