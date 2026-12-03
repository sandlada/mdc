// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './menu'
import './menu-item'
import './menu-group'
import './menu-submenu'
import type { MDCMenu } from './menu'
import type { MDCMenuItem } from './menu-item'
import type { MDCMenuSubmenu } from './menu-submenu'

describe('mdc-menu (DOM)', () => {
    it('sets ARIA roles, aria-label, aria-checked, aria-disabled, and roving tabindex', async () => {
        const el = await fixture<MDCMenu>(html`
            <mdc-menu label="File actions" quick>
                <button slot="trigger">Actions</button>
                <mdc-menu-item value="open">Open</mdc-menu-item>
                <mdc-menu-item value="locked" disabled>Locked</mdc-menu-item>
                <mdc-menu-item value="wrap" checkable selected>Word Wrap</mdc-menu-item>
                <mdc-menu-item value="utf8" radio selected>UTF-8</mdc-menu-item>
            </mdc-menu>
        `)
        await el.updateComplete
        const items = Array.from(el.querySelectorAll('mdc-menu-item')) as MDCMenuItem[]
        await Promise.all(items.map((i) => i.updateComplete))

        const surface = el.shadowRoot?.querySelector('[role="menu"]')
        expect(surface).not.toBeNull()
        expect(surface?.getAttribute('aria-label')).toBe('File actions')

        expect(items[0].shadowRoot?.querySelector('[role="menuitem"]')).not.toBeNull()
        expect(items[1].shadowRoot?.querySelector('[role="menuitem"]')?.getAttribute('aria-disabled')).toBe('true')
        expect(items[2].shadowRoot?.querySelector('[role="menuitemcheckbox"]')?.getAttribute('aria-checked')).toBe('true')
        expect(items[3].shadowRoot?.querySelector('[role="menuitemradio"]')?.getAttribute('aria-checked')).toBe('true')
    })

    it('navigates items with ArrowDown, ArrowUp, Home, End, typeahead, and restores focus on Escape', async () => {
        const el = await fixture<MDCMenu>(html`
            <mdc-menu quick>
                <button slot="trigger" id="menu-trigger">Open Menu</button>
                <mdc-menu-item value="alpha">Alpha</mdc-menu-item>
                <mdc-menu-item value="beta" disabled>Beta</mdc-menu-item>
                <mdc-menu-item value="gamma">Gamma</mdc-menu-item>
                <mdc-menu-item value="delta">Delta</mdc-menu-item>
            </mdc-menu>
        `)
        await el.updateComplete
        el.shadowRoot?.querySelector('slot:not([name])')?.dispatchEvent(new Event('slotchange'))
        el.shadowRoot?.querySelector('slot[name="trigger"]')?.dispatchEvent(new Event('slotchange'))
        await el.updateComplete
        const trigger = el.querySelector<HTMLButtonElement>('#menu-trigger')!
        const items = Array.from(el.querySelectorAll('mdc-menu-item')) as MDCMenuItem[]
        await Promise.all(items.map((i) => i.updateComplete))

        trigger.focus()
        await el.show()
        await el.updateComplete
        expect(el.open).toBe(true)

        // ArrowDown from trigger focuses items[0] (Alpha)
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, composed: true }))
        expect(document.activeElement).toBe(items[0])

        // ArrowDown skips disabled item[1] -> item[2]
        items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        expect(document.activeElement).toBe(items[2])
        expect(items[2].listTabIndex).toBe(0)
        expect(items[0].listTabIndex).toBe(-1)

        // End -> item[3]
        items[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
        expect(document.activeElement).toBe(items[3])

        // Home -> item[0]
        items[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
        expect(document.activeElement).toBe(items[0])

        // ArrowUp wraps -> item[3]
        items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
        expect(document.activeElement).toBe(items[3])

        // Typeahead 'g' -> Gamma (item[2])
        items[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'g', bubbles: true }))
        expect(document.activeElement).toBe(items[2])

        // Escape closes menu and restores focus to trigger
        items[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(false)
        expect(document.activeElement).toBe(trigger)
    })

    it('opens and closes mdc-menu-submenu with ArrowRight / ArrowLeft and syncs aria-expanded', async () => {
        const el = await fixture<MDCMenu>(html`
            <mdc-menu quick>
                <button slot="trigger">Menu</button>
                <mdc-menu-item value="cut">Cut</mdc-menu-item>
                <mdc-menu-submenu quick>
                    Share
                    <mdc-menu-item slot="menu" value="email">Email</mdc-menu-item>
                    <mdc-menu-item slot="menu" value="link">Copy Link</mdc-menu-item>
                </mdc-menu-submenu>
            </mdc-menu>
        `)
        await el.updateComplete
        const submenu = el.querySelector('mdc-menu-submenu') as MDCMenuSubmenu
        await submenu.updateComplete

        const triggerBtn = submenu.shadowRoot?.querySelector('[role="menuitem"]') as HTMLElement | null
        expect(triggerBtn?.getAttribute('aria-haspopup')).toBe('menu')
        expect(triggerBtn?.getAttribute('aria-expanded')).toBe('false')

        await el.show()
        await el.updateComplete

        submenu.focus()
        submenu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        await new Promise((r) => setTimeout(r, 0))
        await submenu.updateComplete

        expect(submenu.open).toBe(true)
        expect(triggerBtn?.getAttribute('aria-expanded')).toBe('true')
        const subItems = Array.from(submenu.querySelectorAll('mdc-menu-item')) as MDCMenuItem[]
        expect(document.activeElement).toBe(subItems[0])

        subItems[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
        await new Promise((r) => setTimeout(r, 0))
        await submenu.updateComplete
        expect(submenu.open).toBe(false)
        expect(triggerBtn?.getAttribute('aria-expanded')).toBe('false')
        expect(document.activeElement).toBe(submenu)
    })
})
