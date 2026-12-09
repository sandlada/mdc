/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type {
    IDeselectSiblingMenuRadiosOptions,
    IMenuItemClosePolicyOptions,
    IMenuRadioItem,
    IMenuRadioScope,
} from '../menu-types'

/**
 * Determines whether activating a menu item should close the enclosing menu.
 * Checkable, radio, `keepOpen` items, or menus with `closeOnSelect: false` remain open.
 */
export const shouldCloseOnMenuItemSelect = (options: IMenuItemClosePolicyOptions): boolean => {
    if (options.closeOnSelect === false) {
        return false
    }
    if (options.keepOpen === true || options.checkable === true || options.radio === true) {
        return false
    }
    return true
}

const getRadioGroupName = (item: IMenuRadioItem): string =>
    item.name ?? item.getAttribute?.('name') ?? ''

/**
 * Deselects sibling radio items within the same scope (and optionally same
 * `name` group when `matchGroupName` is enabled). Supports DOM-scoped lookup
 * for both `Menu` (`mdc-menu-group, mdc-menu-submenu, mdc-menu`) and
 * `LegacyMenu` (`mdc-legacy-menu-submenu` + `fallbackScope` + `matchGroupName`),
 * as well as array fallbacks for detached/unit-tested items.
 *
 * Returns the sibling radio items that were deselected.
 */
export const deselectSiblingMenuRadios = <TItem extends IMenuRadioItem>(
    activatedItem: TItem,
    options: IDeselectSiblingMenuRadiosOptions<TItem> = {},
): readonly TItem[] => {
    if (activatedItem.radio !== true) {
        return []
    }

    const scopeSelector = options.scopeSelector
    const itemSelector = options.itemSelector
    const matchGroupName = options.matchGroupName ?? false
    const activatedGroupName = matchGroupName ? getRadioGroupName(activatedItem) : ''

    const resolvedScope: IMenuRadioScope | null =
        scopeSelector && typeof activatedItem.closest === 'function'
            ? activatedItem.closest(scopeSelector)
            : null

    const queryScope = resolvedScope ?? (options.fallbackScope ?? null)

    if (queryScope && itemSelector && typeof queryScope.querySelectorAll === 'function') {
        const deselected: TItem[] = []
        const candidates = Array.from(queryScope.querySelectorAll(itemSelector)) as TItem[]
        for (const candidate of candidates) {
            if (candidate === activatedItem || candidate.radio !== true) {
                continue
            }
            if (scopeSelector && typeof candidate.closest === 'function') {
                const candidateScope = candidate.closest(scopeSelector)
                if (resolvedScope ? candidateScope !== resolvedScope : candidateScope !== null) {
                    continue
                }
            }
            if (matchGroupName && getRadioGroupName(candidate) !== activatedGroupName) {
                continue
            }
            candidate.selected = false
            deselected.push(candidate)
        }
        return deselected
    }

    if (options.fallbackItems) {
        const deselected: TItem[] = []
        for (const candidate of options.fallbackItems) {
            if (candidate === activatedItem || candidate.radio !== true) {
                continue
            }
            if (matchGroupName && getRadioGroupName(candidate) !== activatedGroupName) {
                continue
            }
            candidate.selected = false
            deselected.push(candidate)
        }
        return deselected
    }

    return []
}
