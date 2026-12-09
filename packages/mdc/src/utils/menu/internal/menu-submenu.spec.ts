/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import { MenuSubmenuKeyActions } from '../menu-types'
import { mirrorMenuSubmenuPlacement, resolveSubmenuKeyAction } from './menu-submenu'

describe('menu-submenu pure FP helpers', () => {
    describe('resolveSubmenuKeyAction', () => {
        it.each([
            // Closed, enabled, LTR, allowSpace=false (MenuSubmenu)
            { key: 'ArrowRight', open: false, disabled: false, isRtl: false, allowSpace: false, expected: MenuSubmenuKeyActions.Open },
            { key: 'Enter', open: false, disabled: false, isRtl: false, allowSpace: false, expected: MenuSubmenuKeyActions.Open },
            { key: ' ', open: false, disabled: false, isRtl: false, allowSpace: false, expected: null },
            { key: 'ArrowLeft', open: false, disabled: false, isRtl: false, allowSpace: false, expected: null },
            { key: 'Escape', open: false, disabled: false, isRtl: false, allowSpace: false, expected: null },

            // Closed, enabled, LTR, allowSpace=true (LegacyMenuSubmenu)
            { key: ' ', open: false, disabled: false, isRtl: false, allowSpace: true, expected: MenuSubmenuKeyActions.Open },

            // Open, enabled, LTR
            { key: 'ArrowLeft', open: true, disabled: false, isRtl: false, allowSpace: true, expected: MenuSubmenuKeyActions.Close },
            { key: 'Escape', open: true, disabled: false, isRtl: false, allowSpace: true, expected: MenuSubmenuKeyActions.Close },
            { key: 'ArrowRight', open: true, disabled: false, isRtl: false, allowSpace: true, expected: null },
            { key: 'Enter', open: true, disabled: false, isRtl: false, allowSpace: true, expected: null },
            { key: ' ', open: true, disabled: false, isRtl: false, allowSpace: true, expected: null },

            // RTL mirroring
            { key: 'ArrowLeft', open: false, disabled: false, isRtl: true, allowSpace: false, expected: MenuSubmenuKeyActions.Open },
            { key: 'ArrowRight', open: false, disabled: false, isRtl: true, allowSpace: false, expected: null },
            { key: 'ArrowRight', open: true, disabled: false, isRtl: true, allowSpace: false, expected: MenuSubmenuKeyActions.Close },
            { key: 'ArrowLeft', open: true, disabled: false, isRtl: true, allowSpace: false, expected: null },

            // Disabled blocks all actions
            { key: 'ArrowRight', open: false, disabled: true, isRtl: false, allowSpace: true, expected: null },
            { key: 'Enter', open: false, disabled: true, isRtl: false, allowSpace: true, expected: null },
            { key: ' ', open: false, disabled: true, isRtl: false, allowSpace: true, expected: null },
            { key: 'Escape', open: true, disabled: true, isRtl: false, allowSpace: true, expected: null },
            { key: 'ArrowLeft', open: true, disabled: true, isRtl: false, allowSpace: true, expected: null },

            // Non-submenu and prototype-chain keys
            { key: 'ArrowDown', open: false, disabled: false, isRtl: false, allowSpace: true, expected: null },
            { key: 'constructor', open: false, disabled: false, isRtl: false, allowSpace: true, expected: null },
            { key: 'toString', open: true, disabled: false, isRtl: false, allowSpace: true, expected: null },
        ])('resolves $key (open=$open, disabled=$disabled, rtl=$isRtl, space=$allowSpace) -> $expected', ({
            key,
            open,
            disabled,
            isRtl,
            allowSpace,
            expected,
        }) => {
            expect(resolveSubmenuKeyAction(key, { open, disabled, isRtl, allowSpace })).toBe(expected)
        })
    })

    describe('mirrorMenuSubmenuPlacement', () => {
        it.each([
            ['right', 'left'],
            ['left', 'right'],
            ['right-start', 'left-start'],
            ['right-end', 'left-end'],
            ['left-start', 'right-start'],
            ['left-end', 'right-end'],
            ['bottom-start', 'bottom-start'],
            ['top', 'top'],
        ])('mirrors %s -> %s', (input, expected) => {
            expect(mirrorMenuSubmenuPlacement(input)).toBe(expected)
        })
    })
})
