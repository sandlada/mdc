/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { IMDCNavigationSuiteItem } from '../navigation-suite.interface'

/**
 * Validates declaration items before rendering. Values must be unique and each
 * destination must provide either a visible label or an explicit ARIA label.
 */
export const validateNavigationSuiteItems = (
    items: readonly IMDCNavigationSuiteItem[],
): readonly IMDCNavigationSuiteItem[] => {
    if (!Array.isArray(items)) {
        throw new Error('[mdc-navigation-suite] items must be an array.')
    }

    const values = new Set<string>()
    for (const item of items) {
        if (typeof item !== 'object' || item === null) {
            throw new Error('[mdc-navigation-suite] every navigation item must be an object.')
        }
        const value = item.value?.trim() ?? ''
        if (value.length === 0) {
            throw new Error('[mdc-navigation-suite] every navigation item requires a non-empty value.')
        }
        if (values.has(value)) {
            throw new Error(`[mdc-navigation-suite] duplicate navigation item value "${value}".`)
        }
        if (!item.label?.trim() && !item.ariaLabel?.trim()) {
            throw new Error(`[mdc-navigation-suite] navigation item "${value}" requires label or aria-label.`)
        }
        values.add(value)
    }

    return items
}

/** Resolves a destination's radio-group name. */
export const resolveNavigationSuiteItemName = (
    item: IMDCNavigationSuiteItem,
): string => item.name?.trim() || 'navigation-suite'
