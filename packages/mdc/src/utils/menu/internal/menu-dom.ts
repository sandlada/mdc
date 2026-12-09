/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { IMenuRovingItem } from '../menu-types'

/**
 * Default focusability predicate for menu roving items (`Menu`, `LegacyMenu`,
 * and submenu triggers).
 */
export const isMenuRovingFocusable = (item: IMenuRovingItem): boolean => {
    const interactive = item.isInteractive ?? true
    const disabled = item.isDisabled ?? item.disabled ?? false
    return interactive && !disabled
}

/**
 * Checks whether an element or roving item currently holds focus (`:focus-within`
 * or `ownerDocument.activeElement` when connected).
 */
export const isMenuElementFocused = (item: unknown): boolean => {
    const el = item as {
        isConnected?: boolean
        matches?: (selector: string) => boolean
        ownerDocument?: Document | null
    } | null
    if (!el || el.isConnected === false) {
        return false
    }
    try {
        if (typeof el.matches === 'function' && el.matches(':focus-within')) {
            return true
        }
    } catch {
        // Ignore environments where :focus-within is unsupported.
    }
    return el.isConnected === true && el === el.ownerDocument?.activeElement
}

/**
 * Pitfall #13 focus-within check covering both light-DOM `:focus-within` and
 * `shadowRoot.activeElement`.
 */
export const hasMenuFocusWithin = (container: unknown): boolean => {
    const el = container as {
        matches?: (selector: string) => boolean
        shadowRoot?: ShadowRoot | null
        contains?: (other: Node | null) => boolean
        ownerDocument?: Document | null
        isConnected?: boolean
    } | null
    if (!el) {
        return false
    }
    try {
        if (typeof el.matches === 'function' && el.matches(':focus-within')) {
            return true
        }
    } catch {
        // Ignore environments where :focus-within is unsupported.
    }
    if (el.shadowRoot?.activeElement != null) {
        return true
    }
    const active = el.ownerDocument?.activeElement ?? null
    return el.isConnected !== false && active !== null && typeof el.contains === 'function' && el.contains(active)
}
