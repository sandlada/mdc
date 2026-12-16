/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
    mirrorMenuSubmenuPlacement,
    resolveSubmenuKeyAction,
    type MenuSubmenuFocusableChild,
} from './base-menu-submenu'
import { MDCMenuSubmenu } from '../menu-submenu'
import { MenuSubmenuStyles } from '../menu-submenu.style'
import type { IMDCMenuSubmenu } from '../menu.interface'

const stubItem = (focus: () => void, disabled = false): MenuSubmenuFocusableChild => ({
    isInteractive: true,
    isDisabled: disabled,
    disabled,
    focus,
})

class TestMenuSubmenu extends MDCMenuSubmenu {
    public focusCalls = 0
    public animateCalls: Array<'open' | 'close'> = []
    public stubItems: MenuSubmenuFocusableChild[] | undefined
    public stubSubmenus: IMDCMenuSubmenu[] | undefined
    public rtlOverride: boolean | undefined

    public override focus(): void {
        this.focusCalls++
    }

    protected override getNestedFocusableItems(): MenuSubmenuFocusableChild[] {
        return this.stubItems ?? super.getNestedFocusableItems()
    }

    protected override getNestedSubmenus(): IMDCMenuSubmenu[] {
        return this.stubSubmenus ?? super.getNestedSubmenus()
    }

    protected override isRtl(): boolean {
        return this.rtlOverride ?? super.isRtl()
    }

    protected override async animateSurface(mode: 'open' | 'close'): Promise<void> {
        this.animateCalls.push(mode)
    }

    public renderClassState(): Record<string, boolean> {
        return this.getRenderClasses()
    }

    public ariaExpandedState(): string {
        return this.getTriggerAriaExpanded()
    }
}

describe('MDCMenuSubmenu hover-intent, cascade & quick state', () => {
    beforeEach(() => {
        vi.useFakeTimers()
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    it('has the default hover-intent delays and right-start placement', () => {
        const submenu = new TestMenuSubmenu()
        expect(submenu.open).toBe(false)
        expect(submenu.quick).toBe(false)
        expect(submenu.openDelay).toBe(120)
        expect(submenu.closeDelay).toBe(220)
        expect(submenu.placement).toBe('right-start')
        expect(submenu.disabled).toBe(false)
        expect(submenu.getEffectivePlacement()).toBe('right-start')
        submenu.rtlOverride = true
        expect(submenu.getEffectivePlacement()).toBe('left-start')
    })

    it('opens after the hover-intent open delay and emits submenu-opened', () => {
        const submenu = new TestMenuSubmenu()
        const opened: CustomEvent[] = []
        submenu.addEventListener('submenu-opened', (event) => {
            opened.push(event as CustomEvent)
        })
        submenu.scheduleOpen()
        expect(submenu.open).toBe(false)
        vi.advanceTimersByTime(119)
        expect(submenu.open).toBe(false)
        vi.advanceTimersByTime(1)
        expect(submenu.open).toBe(true)
        expect(opened.length).toBe(1)
        expect((opened[0].detail as { submenu: unknown }).submenu).toBe(submenu)
        expect(opened[0].bubbles).toBe(true)
        expect(opened[0].composed).toBe(true)
    })

    it('cancels a pending open when the pointer leaves first', () => {
        const submenu = new TestMenuSubmenu()
        const opened: Event[] = []
        submenu.addEventListener('submenu-opened', (event) => {
            opened.push(event)
        })
        submenu.scheduleOpen()
        vi.advanceTimersByTime(60)
        submenu.scheduleClose()
        vi.advanceTimersByTime(1000)
        expect(submenu.open).toBe(false)
        expect(opened.length).toBe(0)
    })

    it('closes after the hover-intent close delay and emits submenu-closed', async () => {
        const submenu = new TestMenuSubmenu()
        const closed: Event[] = []
        submenu.addEventListener('submenu-closed', (event) => {
            closed.push(event)
        })
        await submenu.show()
        submenu.scheduleClose()
        vi.advanceTimersByTime(219)
        expect(submenu.open).toBe(true)
        vi.advanceTimersByTime(1)
        expect(submenu.open).toBe(false)
        expect(closed.length).toBe(1)
    })

    it('cancels a pending close when the pointer re-enters or cancelHoverTimers is called', async () => {
        const submenu = new TestMenuSubmenu()
        await submenu.show()
        submenu.scheduleClose()
        vi.advanceTimersByTime(100)
        submenu.scheduleOpen()
        vi.advanceTimersByTime(1000)
        expect(submenu.open).toBe(true)

        submenu.scheduleClose()
        submenu.cancelHoverTimers()
        vi.advanceTimersByTime(1000)
        expect(submenu.open).toBe(true)
    })

    it('blocks hover and programmatic expansion while disabled', async () => {
        const submenu = new TestMenuSubmenu()
        submenu.disabled = true
        submenu.scheduleOpen()
        vi.advanceTimersByTime(1000)
        expect(submenu.open).toBe(false)
        await submenu.show()
        expect(submenu.open).toBe(false)
    })

    it('cascades hide through three nested levels with no depth cap', async () => {
        const first = new TestMenuSubmenu()
        const second = new TestMenuSubmenu()
        const third = new TestMenuSubmenu()
        first.stubSubmenus = [second]
        second.stubSubmenus = [third]
        await first.show()
        await second.show()
        await third.show()
        await first.hide()
        expect(first.open).toBe(false)
        expect(second.open).toBe(false)
        expect(third.open).toBe(false)
    })

    it('syncs aria-expanded with the open state', async () => {
        const submenu = new TestMenuSubmenu()
        expect(submenu.ariaExpandedState()).toBe('false')
        await submenu.show()
        expect(submenu.ariaExpandedState()).toBe('true')
        await submenu.hide()
        expect(submenu.ariaExpandedState()).toBe('false')
    })

    it('focusFirstItem focuses the first enabled nested item', () => {
        const submenu = new TestMenuSubmenu()
        const focused: string[] = []
        submenu.stubItems = [
            stubItem(() => { focused.push('first') }, true),
            stubItem(() => { focused.push('second') }),
        ]
        submenu.focusFirstItem()
        expect(focused).toEqual(['second'])
    })

    it('reflects quick in the surface classes and skips animation hooks when quick', async () => {
        const submenu = new TestMenuSubmenu()
        expect(submenu.renderClassState()['surface']).toBe(true)
        expect(submenu.renderClassState()['quick']).toBe(false)

        await submenu.show()
        expect(submenu.animateCalls).toEqual(['open'])
        await submenu.hide()
        expect(submenu.animateCalls).toEqual(['open', 'close'])

        submenu.animateCalls = []
        submenu.quick = true
        expect(submenu.renderClassState()['quick']).toBe(true)
        await submenu.show()
        expect(submenu.open).toBe(true)
        await submenu.hide()
        expect(submenu.open).toBe(false)
        expect(submenu.animateCalls).toEqual([])
    })

    it('updatePosition is a no-op without a trigger or surface', async () => {
        const submenu = new TestMenuSubmenu()
        await expect(submenu.updatePosition()).resolves.toBeUndefined()
    })
})

describe('resolveSubmenuKeyAction', () => {
    it('opens on Right/Enter and closes on Left/Escape in LTR', () => {
        expect(resolveSubmenuKeyAction('ArrowRight', { open: false, disabled: false, isRtl: false })).toBe('open')
        expect(resolveSubmenuKeyAction('Enter', { open: false, disabled: false, isRtl: false })).toBe('open')
        expect(resolveSubmenuKeyAction('ArrowLeft', { open: true, disabled: false, isRtl: false })).toBe('close')
        expect(resolveSubmenuKeyAction('Escape', { open: true, disabled: false, isRtl: false })).toBe('close')
        expect(resolveSubmenuKeyAction('ArrowRight', { open: true, disabled: false, isRtl: false })).toBe(null)
        expect(resolveSubmenuKeyAction('ArrowLeft', { open: false, disabled: false, isRtl: false })).toBe(null)
        expect(resolveSubmenuKeyAction('ArrowDown', { open: false, disabled: false, isRtl: false })).toBe(null)
    })

    it('mirrors the open/close keys in RTL', () => {
        expect(resolveSubmenuKeyAction('ArrowLeft', { open: false, disabled: false, isRtl: true })).toBe('open')
        expect(resolveSubmenuKeyAction('ArrowRight', { open: true, disabled: false, isRtl: true })).toBe('close')
    })

    it('returns null for every key while disabled', () => {
        expect(resolveSubmenuKeyAction('ArrowRight', { open: false, disabled: true, isRtl: false })).toBe(null)
        expect(resolveSubmenuKeyAction('Enter', { open: false, disabled: true, isRtl: false })).toBe(null)
        expect(resolveSubmenuKeyAction('Escape', { open: true, disabled: true, isRtl: false })).toBe(null)
    })
})

describe('mirrorMenuSubmenuPlacement', () => {
    it('mirrors right/left placements and keeps vertical ones', () => {
        expect(mirrorMenuSubmenuPlacement('right-start')).toBe('left-start')
        expect(mirrorMenuSubmenuPlacement('right-end')).toBe('left-end')
        expect(mirrorMenuSubmenuPlacement('right')).toBe('left')
        expect(mirrorMenuSubmenuPlacement('left-start')).toBe('right-start')
        expect(mirrorMenuSubmenuPlacement('bottom-start')).toBe('bottom-start')
        expect(mirrorMenuSubmenuPlacement('top')).toBe('top')
    })
})

describe('MenuSubmenuStyles', () => {
    it('avoids inset-inline-start on floating surface and uses valid ripple/icon token bridges', () => {
        const cssText = MenuSubmenuStyles.map((s) => s.cssText).join('\n')
        expect(cssText).not.toContain('inset-inline-start: 100%')
        expect(cssText).toContain('--mdc-ripple-hovered-color')
        expect(cssText).not.toContain('--mdc-ripple-enabled-')
        expect(cssText).toContain('--mdc-icon-size')
        expect(cssText).not.toContain('--mdc-icon-enabled-size')
    })
})
