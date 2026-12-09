/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import type { IMenuRadioItem, IMenuRadioScope } from '../menu-types'
import { deselectSiblingMenuRadios, shouldCloseOnMenuItemSelect } from './menu-selection'

interface IFakeRadioItem extends IMenuRadioItem {
    readonly id: string
    scope?: IMenuRadioScope | null
}

const createFakeScope = (
    itemsBySelector: Record<string, IFakeRadioItem[]>,
): IMenuRadioScope => ({
    querySelectorAll: (selector: string) => itemsBySelector[selector] ?? [],
})

describe('menu-selection pure FP helpers', () => {
    describe('shouldCloseOnMenuItemSelect', () => {
        it.each([
            { options: {}, expected: true },
            { options: { closeOnSelect: true }, expected: true },
            { options: { closeOnSelect: false }, expected: false },
            { options: { checkable: true }, expected: false },
            { options: { radio: true }, expected: false },
            { options: { keepOpen: true }, expected: false },
            { options: { checkable: true, closeOnSelect: true }, expected: false },
            { options: { radio: true, closeOnSelect: true }, expected: false },
            { options: { keepOpen: true, closeOnSelect: true }, expected: false },
        ])('returns $expected for $options', ({ options, expected }) => {
            expect(shouldCloseOnMenuItemSelect(options)).toBe(expected)
        })
    })

    describe('deselectSiblingMenuRadios', () => {
        it('returns empty array when activatedItem is not a radio item', () => {
            const plain: IFakeRadioItem = { id: 'a', radio: false, selected: true }
            const sibling: IFakeRadioItem = { id: 'b', radio: true, selected: true }
            expect(deselectSiblingMenuRadios(plain, { fallbackItems: [plain, sibling] })).toEqual([])
            expect(sibling.selected).toBe(true)
        })

        it('deselects sibling radios inside the same DOM-like Menu scope while isolating nested scopes', () => {
            const groupScope = createFakeScope({})
            const nestedScope = createFakeScope({})

            const r1: IFakeRadioItem = {
                id: 'r1',
                radio: true,
                selected: true,
                closest: () => groupScope,
            }
            const r2: IFakeRadioItem = {
                id: 'r2',
                radio: true,
                selected: true,
                closest: () => groupScope,
            }
            const nestedRadio: IFakeRadioItem = {
                id: 'nested',
                radio: true,
                selected: true,
                closest: () => nestedScope,
            }
            const checkbox: IFakeRadioItem = {
                id: 'chk',
                radio: false,
                selected: true,
                closest: () => groupScope,
            }

            const populatedGroup = createFakeScope({
                'mdc-menu-item': [r1, r2, nestedRadio, checkbox],
            })
            r1.closest = () => populatedGroup
            r2.closest = () => populatedGroup
            checkbox.closest = () => populatedGroup

            const deselected = deselectSiblingMenuRadios(r1, {
                scopeSelector: 'mdc-menu-group, mdc-menu-submenu, mdc-menu',
                itemSelector: 'mdc-menu-item',
            })

            expect(deselected).toEqual([r2])
            expect(r1.selected).toBe(true)
            expect(r2.selected).toBe(false)
            expect(nestedRadio.selected).toBe(true)
            expect(checkbox.selected).toBe(true)
        })

        it('respects LegacyMenu radio group names and submenu isolation via fallbackScope', () => {
            const submenuScope = createFakeScope({})

            const rootGroupA1: IFakeRadioItem = {
                id: 'root-a1',
                radio: true,
                selected: true,
                name: 'align',
                closest: () => null,
            }
            const rootGroupA2: IFakeRadioItem = {
                id: 'root-a2',
                radio: true,
                selected: true,
                name: 'align',
                closest: () => null,
            }
            const rootGroupB: IFakeRadioItem = {
                id: 'root-b',
                radio: true,
                selected: true,
                name: 'size',
                closest: () => null,
            }
            const submenuGroupA: IFakeRadioItem = {
                id: 'sub-a',
                radio: true,
                selected: true,
                name: 'align',
                closest: () => submenuScope,
            }

            const hostScope = createFakeScope({
                'mdc-legacy-menu-item': [rootGroupA1, rootGroupA2, rootGroupB, submenuGroupA],
            })

            const deselected = deselectSiblingMenuRadios(rootGroupA1, {
                scopeSelector: 'mdc-legacy-menu-submenu',
                itemSelector: 'mdc-legacy-menu-item',
                fallbackScope: hostScope,
                matchGroupName: true,
            })

            expect(deselected).toEqual([rootGroupA2])
            expect(rootGroupA2.selected).toBe(false)
            expect(rootGroupB.selected).toBe(true)
            expect(submenuGroupA.selected).toBe(true)
        })

        it('falls back to fallbackItems when no scope supports querySelectorAll', () => {
            const r1: IFakeRadioItem = { id: 'r1', radio: true, selected: true }
            const r2: IFakeRadioItem = { id: 'r2', radio: true, selected: true }
            const r3: IFakeRadioItem = { id: 'r3', radio: true, selected: false }

            const deselected = deselectSiblingMenuRadios(r1, {
                fallbackItems: [r1, r2, r3],
            })
            expect(deselected).toEqual([r2, r3])
            expect(r1.selected).toBe(true)
            expect(r2.selected).toBe(false)
        })
    })
})
