/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import {
    MenuNavigationDirections,
    MenuTypeaheadStrategies,
} from '../menu-types'
import {
    findMenuTypeaheadIndex,
    resolveMenuArrowDirection,
    resolveNextMenuIndex,
} from './menu-navigation'

interface IFakeItem {
    readonly label: string
    readonly focusable: boolean
}

const isFocusable = (item: IFakeItem): boolean => item.focusable
const getLabel = (item: IFakeItem): string => item.label

describe('menu-navigation pure FP helpers', () => {
    const sampleItems: readonly IFakeItem[] = [
        { label: 'Alpha', focusable: false },
        { label: 'Bravo', focusable: true },
        { label: 'Charlie', focusable: false },
        { label: 'Delta', focusable: true },
        { label: 'Echo', focusable: true },
    ]

    describe('resolveNextMenuIndex', () => {
        it.each([
            { direction: MenuNavigationDirections.First, currentIndex: -1, expected: 1 },
            { direction: MenuNavigationDirections.First, currentIndex: 4, expected: 1 },
            { direction: MenuNavigationDirections.Last, currentIndex: -1, expected: 4 },
            { direction: MenuNavigationDirections.Last, currentIndex: 1, expected: 4 },
            { direction: MenuNavigationDirections.Next, currentIndex: -1, expected: 1 },
            { direction: MenuNavigationDirections.Next, currentIndex: 1, expected: 3 },
            { direction: MenuNavigationDirections.Next, currentIndex: 3, expected: 4 },
            { direction: MenuNavigationDirections.Next, currentIndex: 4, expected: 1 },
            { direction: MenuNavigationDirections.Previous, currentIndex: -1, expected: 4 },
            { direction: MenuNavigationDirections.Previous, currentIndex: 4, expected: 3 },
            { direction: MenuNavigationDirections.Previous, currentIndex: 3, expected: 1 },
            { direction: MenuNavigationDirections.Previous, currentIndex: 1, expected: 4 },
        ])('resolves $direction from $currentIndex to $expected', ({ direction, currentIndex, expected }) => {
            expect(resolveNextMenuIndex(direction, currentIndex, isFocusable)(sampleItems)).toBe(expected)
        })

        it('returns -1 for empty items or when no item is focusable', () => {
            expect(resolveNextMenuIndex(MenuNavigationDirections.Next, -1, isFocusable)([])).toBe(-1)
            expect(resolveNextMenuIndex(MenuNavigationDirections.First, 0, isFocusable)([
                { label: 'Disabled', focusable: false },
                { label: 'Text', focusable: false },
            ])).toBe(-1)
        })

        it('handles single focusable item without infinite loop', () => {
            const single: readonly IFakeItem[] = [
                { label: 'Only', focusable: true },
            ]
            expect(resolveNextMenuIndex(MenuNavigationDirections.Next, 0, isFocusable)(single)).toBe(0)
            expect(resolveNextMenuIndex(MenuNavigationDirections.Previous, 0, isFocusable)(single)).toBe(0)
        })

        it.each([
            'up',
            'down',
            '',
            'constructor',
            'toString',
        ])('throws on invalid or prototype-chain direction %j', (invalid) => {
            expect(() =>
                resolveNextMenuIndex(invalid as MenuNavigationDirections, 0, isFocusable)(sampleItems),
            ).toThrow('Invalid navigation direction')
        })
    })

    describe('findMenuTypeaheadIndex', () => {
        const items: readonly IFakeItem[] = [
            { label: '  Apple  ', focusable: true },
            { label: 'Apricot', focusable: false },
            { label: 'Avocado', focusable: true },
            { label: 'Banana', focusable: true },
            { label: 'Blueberry', focusable: true },
        ]

        it('finds first matching focusable item with from-start strategy', () => {
            const find = findMenuTypeaheadIndex('a', {
                strategy: MenuTypeaheadStrategies.FromStart,
                currentIndex: 2,
                isFocusable,
                getLabel,
            })
            expect(find(items)).toBe(0)
        })

        it('skips non-focusable matches and matches multi-character prefixes', () => {
            expect(findMenuTypeaheadIndex('apr', {
                strategy: MenuTypeaheadStrategies.FromStart,
                isFocusable,
                getLabel,
            })(items)).toBe(-1)

            expect(findMenuTypeaheadIndex('av', {
                strategy: MenuTypeaheadStrategies.FromStart,
                isFocusable,
                getLabel,
            })(items)).toBe(2)
        })

        it('cycles forward from currentIndex and wraps around with from-current strategy', () => {
            expect(findMenuTypeaheadIndex('a', {
                strategy: MenuTypeaheadStrategies.FromCurrent,
                currentIndex: 0,
                isFocusable,
                getLabel,
            })(items)).toBe(2)

            expect(findMenuTypeaheadIndex('a', {
                strategy: MenuTypeaheadStrategies.FromCurrent,
                currentIndex: 2,
                isFocusable,
                getLabel,
            })(items)).toBe(0)

            expect(findMenuTypeaheadIndex('b', {
                strategy: MenuTypeaheadStrategies.FromCurrent,
                currentIndex: -1,
                isFocusable,
                getLabel,
            })(items)).toBe(3)
        })

        it('returns -1 for empty items, empty prefix, or whitespace-only prefix', () => {
            expect(findMenuTypeaheadIndex('', { isFocusable, getLabel })(items)).toBe(-1)
            expect(findMenuTypeaheadIndex('   ', { isFocusable, getLabel })(items)).toBe(-1)
            expect(findMenuTypeaheadIndex('a', { isFocusable, getLabel })([])).toBe(-1)
        })

        it.each([
            'random',
            'constructor',
            'toString',
        ])('throws on invalid or prototype-chain strategy %j', (invalid) => {
            expect(() =>
                findMenuTypeaheadIndex('a', {
                    strategy: invalid as MenuTypeaheadStrategies,
                    isFocusable,
                    getLabel,
                })(items),
            ).toThrow('Invalid typeahead strategy')
        })
    })

    describe('resolveMenuArrowDirection', () => {
        it.each([
            { key: 'ArrowUp', isRtl: false, allowHorizontal: true, expected: MenuNavigationDirections.Previous },
            { key: 'ArrowDown', isRtl: false, allowHorizontal: true, expected: MenuNavigationDirections.Next },
            { key: 'ArrowUp', isRtl: true, allowHorizontal: false, expected: MenuNavigationDirections.Previous },
            { key: 'ArrowDown', isRtl: true, allowHorizontal: false, expected: MenuNavigationDirections.Next },
            { key: 'ArrowLeft', isRtl: false, allowHorizontal: true, expected: MenuNavigationDirections.Previous },
            { key: 'ArrowRight', isRtl: false, allowHorizontal: true, expected: MenuNavigationDirections.Next },
            { key: 'ArrowLeft', isRtl: true, allowHorizontal: true, expected: MenuNavigationDirections.Next },
            { key: 'ArrowRight', isRtl: true, allowHorizontal: true, expected: MenuNavigationDirections.Previous },
            { key: 'ArrowLeft', isRtl: false, allowHorizontal: false, expected: null },
            { key: 'ArrowRight', isRtl: true, allowHorizontal: false, expected: null },
            { key: 'Home', isRtl: false, allowHorizontal: true, expected: null },
            { key: 'Enter', isRtl: false, allowHorizontal: true, expected: null },
            { key: 'constructor', isRtl: false, allowHorizontal: true, expected: null },
            { key: 'toString', isRtl: false, allowHorizontal: true, expected: null },
        ])('maps $key (rtl=$isRtl, horizontal=$allowHorizontal) -> $expected', ({ key, isRtl, allowHorizontal, expected }) => {
            expect(resolveMenuArrowDirection(key, { isRtl, allowHorizontal })).toBe(expected)
        })
    })
})
