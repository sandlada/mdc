/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import type { IMDCNavigationSuiteItem } from './navigation-suite.interface'
import {
    resolveNavigationSuiteItemName,
    validateNavigationSuiteItems,
} from './internal/navigation-suite-utils'

describe('navigation suite utilities', () => {
    it('accepts unique destinations with labels or ARIA labels', () => {
        const items: IMDCNavigationSuiteItem[] = [
            { value: '/home', label: 'Home' },
            { value: '/search', ariaLabel: 'Search' },
        ]

        expect(validateNavigationSuiteItems(items)).toBe(items)
    })

    it.each([
        ['non-array input', 'not an array', 'items must be an array'],
        ['non-object item', [null], 'every navigation item must be an object'],
        ['empty value', [{ label: 'Home' }], 'every navigation item requires a non-empty value.'],
        ['duplicate value', [{ value: '/home', label: 'Home' }, { value: '/home', label: 'Home again' }], 'duplicate navigation item value'],
        ['missing accessible name', [{ value: '/home' }], 'navigation item "/home" requires label or aria-label.'],
    ])('rejects %s', (_name, items, message) => {
        expect(() => validateNavigationSuiteItems(items as IMDCNavigationSuiteItem[]))
            .toThrow(`[mdc-navigation-suite] ${message}`)
    })

    it.each([
        [{ value: '/home', label: 'Home' }, 'navigation-suite'],
        [{ value: '/home', label: 'Home', name: 'main' }, 'main'],
        [{ value: '/home', label: 'Home', name: '  ' }, 'navigation-suite'],
    ])('resolves the radio-group name for %j', (item, expected) => {
        expect(resolveNavigationSuiteItemName(item as IMDCNavigationSuiteItem)).toBe(expected)
    })
})
