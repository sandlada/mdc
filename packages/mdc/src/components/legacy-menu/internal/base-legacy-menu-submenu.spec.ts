/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import {
    mirrorLegacyMenuSubmenuPlacement,
    resolveLegacySubmenuKeyAction,
} from './base-legacy-menu-submenu'
import { MDCLegacyMenuSubmenu } from '../legacy-menu-submenu'

class TestLegacyMenuSubmenu extends MDCLegacyMenuSubmenu {
    public renderClassState(): Record<string, boolean> {
        return this.getRenderClasses()
    }

    public ariaExpandedState(): string {
        return this.getTriggerAriaExpanded()
    }

    public rtlState(): boolean {
        return this.isRtl()
    }
}

describe('MDCLegacyMenuSubmenu defaults & state helpers', () => {
    it('has the hover-intent delay defaults and right-start placement', () => {
        const submenu = new TestLegacyMenuSubmenu()
        expect(submenu.open).toBe(false)
        expect(submenu.quick).toBe(false)
        expect(submenu.openDelay).toBe(200)
        expect(submenu.closeDelay).toBe(150)
        expect(submenu.placement).toBe('right-start')
        expect(submenu.disabled).toBe(false)
        expect(submenu.listTabIndex).toBe(-1)
        expect(submenu.typeaheadDelay).toBe(500)
        expect(submenu.getEffectivePlacement()).toBe('right-start')
        expect(submenu.rtlState()).toBe(false)
    })

    it('reflects quick in the surface classes and syncs aria-expanded helper', () => {
        const submenu = new TestLegacyMenuSubmenu()
        expect(submenu.renderClassState()['nested-surface']).toBe(true)
        expect(submenu.renderClassState()['quick']).toBe(false)
        expect(submenu.ariaExpandedState()).toBe('false')

        submenu.quick = true
        submenu.open = true
        expect(submenu.renderClassState()['quick']).toBe(true)
        expect(submenu.ariaExpandedState()).toBe('true')
    })

    it('updatePosition and reposition are safe no-ops without DOM elements', async () => {
        const submenu = new TestLegacyMenuSubmenu()
        await expect(submenu.updatePosition()).resolves.toBeUndefined()
        await expect(submenu.reposition()).resolves.toBeUndefined()
    })
})

describe('resolveLegacySubmenuKeyAction', () => {
    it('opens on Right/Enter/Space and closes on Left/Escape in LTR', () => {
        expect(resolveLegacySubmenuKeyAction('ArrowRight', { open: false, disabled: false, isRtl: false })).toBe('open')
        expect(resolveLegacySubmenuKeyAction('Enter', { open: false, disabled: false, isRtl: false })).toBe('open')
        expect(resolveLegacySubmenuKeyAction(' ', { open: false, disabled: false, isRtl: false })).toBe('open')
        expect(resolveLegacySubmenuKeyAction('ArrowLeft', { open: true, disabled: false, isRtl: false })).toBe('close')
        expect(resolveLegacySubmenuKeyAction('Escape', { open: true, disabled: false, isRtl: false })).toBe('close')
        expect(resolveLegacySubmenuKeyAction('ArrowRight', { open: true, disabled: false, isRtl: false })).toBe(null)
        expect(resolveLegacySubmenuKeyAction('ArrowLeft', { open: false, disabled: false, isRtl: false })).toBe(null)
        expect(resolveLegacySubmenuKeyAction(' ', { open: true, disabled: false, isRtl: false })).toBe(null)
        expect(resolveLegacySubmenuKeyAction('ArrowDown', { open: false, disabled: false, isRtl: false })).toBe(null)
    })

    it('mirrors the open/close keys in RTL', () => {
        expect(resolveLegacySubmenuKeyAction('ArrowLeft', { open: false, disabled: false, isRtl: true })).toBe('open')
        expect(resolveLegacySubmenuKeyAction('ArrowRight', { open: true, disabled: false, isRtl: true })).toBe('close')
    })

    it('returns null for every key while disabled', () => {
        expect(resolveLegacySubmenuKeyAction('ArrowRight', { open: false, disabled: true, isRtl: false })).toBe(null)
        expect(resolveLegacySubmenuKeyAction('Enter', { open: false, disabled: true, isRtl: false })).toBe(null)
        expect(resolveLegacySubmenuKeyAction(' ', { open: false, disabled: true, isRtl: false })).toBe(null)
        expect(resolveLegacySubmenuKeyAction('Escape', { open: true, disabled: true, isRtl: false })).toBe(null)
    })
})

describe('mirrorLegacyMenuSubmenuPlacement', () => {
    it('mirrors right/left placements and keeps vertical ones', () => {
        expect(mirrorLegacyMenuSubmenuPlacement('right-start')).toBe('left-start')
        expect(mirrorLegacyMenuSubmenuPlacement('right-end')).toBe('left-end')
        expect(mirrorLegacyMenuSubmenuPlacement('right')).toBe('left')
        expect(mirrorLegacyMenuSubmenuPlacement('left-start')).toBe('right-start')
        expect(mirrorLegacyMenuSubmenuPlacement('bottom-start')).toBe('bottom-start')
        expect(mirrorLegacyMenuSubmenuPlacement('top')).toBe('top')
    })
})
