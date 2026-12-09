/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import {
    MenuNavigationDirections,
    MenuTypeaheadStrategies,
    type IFindMenuTypeaheadOptions,
    type IMenuArrowDirectionOptions,
} from '../menu-types'

const ValidDirections: ReadonlySet<string> = new Set(Object.values(MenuNavigationDirections))
const ValidTypeaheadStrategies: ReadonlySet<string> = new Set(Object.values(MenuTypeaheadStrategies))

const assertValidDirection = (direction: MenuNavigationDirections): void => {
    if (typeof direction !== 'string' || !ValidDirections.has(direction)) {
        throw new Error(`[menu-navigation] Invalid navigation direction "${String(direction)}".`)
    }
}

const assertValidTypeaheadStrategy = (strategy: MenuTypeaheadStrategies): void => {
    if (typeof strategy !== 'string' || !ValidTypeaheadStrategies.has(strategy)) {
        throw new Error(`[menu-navigation] Invalid typeahead strategy "${String(strategy)}".`)
    }
}

/**
 * Resolves the next focusable item index in `items` for a navigation direction,
 * wrapping around at boundaries. Returns `-1` when `items` is empty or no item
 * satisfies `isFocusable`.
 */
export const resolveNextMenuIndex = <TItem>(
    direction: MenuNavigationDirections,
    currentIndex: number,
    isFocusable: (item: TItem) => boolean,
) => (items: readonly TItem[]): number => {
    assertValidDirection(direction)

    const length = items.length
    if (length === 0) {
        return -1
    }

    const hasValidCurrent = Number.isInteger(currentIndex) && currentIndex >= 0 && currentIndex < length
    let startIndex: number
    let step: 1 | -1

    switch (direction) {
        case MenuNavigationDirections.First:
            startIndex = 0
            step = 1
            break
        case MenuNavigationDirections.Last:
            startIndex = length - 1
            step = -1
            break
        case MenuNavigationDirections.Next:
            startIndex = hasValidCurrent ? currentIndex + 1 : 0
            step = 1
            break
        case MenuNavigationDirections.Previous:
            startIndex = hasValidCurrent ? currentIndex - 1 : length - 1
            step = -1
            break
    }

    for (let i = 0; i < length; i++) {
        const index = (((startIndex + i * step) % length) + length) % length
        if (isFocusable(items[index])) {
            return index
        }
    }

    return -1
}

/**
 * Finds the index of the first focusable item matching `prefix` (case-insensitive,
 * trimmed), using either `'from-start'` (index `0`) or `'from-current'`
 * (wrapping after `currentIndex`) search order. Returns `-1` if none matches.
 */
export const findMenuTypeaheadIndex = <TItem>(
    prefix: string,
    options: IFindMenuTypeaheadOptions<TItem>,
) => (items: readonly TItem[]): number => {
    const strategy = options.strategy ?? MenuTypeaheadStrategies.FromStart
    assertValidTypeaheadStrategy(strategy)

    const normalizedPrefix = prefix.trim().toLowerCase()
    const length = items.length
    if (normalizedPrefix.length === 0 || length === 0) {
        return -1
    }

    const currentIndex = options.currentIndex ?? -1
    const hasValidCurrent = Number.isInteger(currentIndex) && currentIndex >= 0 && currentIndex < length
    const startOffset = strategy === MenuTypeaheadStrategies.FromCurrent && hasValidCurrent
        ? currentIndex + 1
        : 0

    for (let i = 0; i < length; i++) {
        const index = (startOffset + i) % length
        const item = items[index]
        if (!options.isFocusable(item)) {
            continue
        }
        const label = options.getLabel(item).trim().toLowerCase()
        if (label.startsWith(normalizedPrefix)) {
            return index
        }
    }

    return -1
}

/**
 * Maps an arrow key (`ArrowUp` | `ArrowDown` | `ArrowLeft` | `ArrowRight`) to a
 * `MenuNavigationDirections` value, respecting `isRtl` and `allowHorizontal`.
 * Returns `null` for non-arrow keys or disabled horizontal arrows.
 */
export const resolveMenuArrowDirection = (
    key: string,
    options: IMenuArrowDirectionOptions = {},
): MenuNavigationDirections | null => {
    const isRtl = options.isRtl ?? false
    const allowHorizontal = options.allowHorizontal ?? true

    switch (key) {
        case 'ArrowUp':
            return MenuNavigationDirections.Previous
        case 'ArrowDown':
            return MenuNavigationDirections.Next
        case 'ArrowLeft':
            if (!allowHorizontal) {
                return null
            }
            return isRtl ? MenuNavigationDirections.Next : MenuNavigationDirections.Previous
        case 'ArrowRight':
            if (!allowHorizontal) {
                return null
            }
            return isRtl ? MenuNavigationDirections.Previous : MenuNavigationDirections.Next
        default:
            return null
    }
}
