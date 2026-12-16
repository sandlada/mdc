// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it } from 'vitest'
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
    afterEach(() => {
        document.body.innerHTML = ''
    })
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

    it('reconciles dynamically appended and removed mdc-menu-item children naturally without manual slotchange', async () => {
        const el = await fixture<MDCMenu>(html`
            <mdc-menu quick variant="vibrant">
                <button slot="trigger">Menu</button>
                <mdc-menu-item value="one">One</mdc-menu-item>
            </mdc-menu>
        `)
        await el.updateComplete
        expect(el.items).toHaveLength(1)

        const extra = document.createElement('mdc-menu-item') as MDCMenuItem
        extra.value = 'two'
        extra.textContent = 'Two'
        el.appendChild(extra)
        await el.updateComplete
        await extra.updateComplete

        expect(el.items).toHaveLength(2)
        expect(extra.variant).toBe('vibrant')

        await el.show()
        await el.updateComplete
        el.items[0].focus()
        el.items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        expect(document.activeElement).toBe(extra)

        el.removeChild(extra)
        await el.updateComplete
        expect(el.items).toHaveLength(1)
    })

    it('toggles open on trigger click and dismisses on outside pointerdown but not inside pointerdown', async () => {
        const el = await fixture<MDCMenu>(html`
            <mdc-menu quick>
                <button slot="trigger" id="trig">Open</button>
                <mdc-menu-item value="one">One</mdc-menu-item>
            </mdc-menu>
        `)
        const trigger = el.querySelector<HTMLButtonElement>('#trig')!
        const closed: Event[] = []
        el.addEventListener('closed', (e) => closed.push(e))

        trigger.click()
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(true)

        // Inside pointerdown keeps menu open
        el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        await new Promise((r) => setTimeout(r, 0))
        expect(el.open).toBe(true)
        expect(closed).toHaveLength(0)

        // Outside pointerdown closes menu
        document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(false)
        expect(closed).toHaveLength(1)
    })

    it('handles Escape hierarchy across open vs closed submenus and fires hiding once per Escape', async () => {
        const el = await fixture<MDCMenu>(html`
            <mdc-menu quick>
                <button slot="trigger">Menu</button>
                <mdc-menu-item value="cut">Cut</mdc-menu-item>
                <mdc-menu-submenu quick label="Share">
                    <mdc-menu-item value="email">Email</mdc-menu-item>
                </mdc-menu-submenu>
            </mdc-menu>
        `)
        const submenu = el.querySelector('mdc-menu-submenu') as MDCMenuSubmenu
        const subItem = submenu.querySelector('mdc-menu-item') as MDCMenuItem
        await Promise.all([submenu.updateComplete, subItem.updateComplete])

        // Escape while closed does nothing
        const hiding: Event[] = []
        el.addEventListener('hiding', (e) => hiding.push(e))
        el.items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true, cancelable: true }))
        expect(hiding).toHaveLength(0)

        await el.show()
        await submenu.show()
        await Promise.all([el.updateComplete, submenu.updateComplete])

        // Escape inside open submenu closes submenu first, keeping parent menu open
        subItem.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true, cancelable: true }))
        await new Promise((r) => setTimeout(r, 0))
        await Promise.all([el.updateComplete, submenu.updateComplete])
        expect(submenu.open).toBe(false)
        expect(el.open).toBe(true)
        expect(hiding).toHaveLength(0)

        // Escape with closed submenu closes parent menu and fires hiding exactly once
        const esc = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true, cancelable: true })
        el.items[0].dispatchEvent(esc)
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(esc.defaultPrevented).toBe(true)
        expect(el.open).toBe(false)
        expect(hiding).toHaveLength(1)
    })

    it('supports RTL horizontal navigation, activateNext/PreviousItem, text item skipping, and multi-char typeahead', async () => {
        const el = await fixture<MDCMenu>(html`
            <mdc-menu quick dir="rtl">
                <button slot="trigger">Menu</button>
                <mdc-menu-item value="apple">Apple</mdc-menu-item>
                <mdc-menu-item type="text">Divider label</mdc-menu-item>
                <mdc-menu-item value="apricot">Apricot</mdc-menu-item>
                <mdc-menu-submenu quick label="Mango sides"></mdc-menu-submenu>
            </mdc-menu>
        `)
        await el.updateComplete
        const items = Array.from(el.querySelectorAll('mdc-menu-item')) as MDCMenuItem[]
        const submenu = el.querySelector('mdc-menu-submenu') as MDCMenuSubmenu
        await Promise.all([...items.map((i) => i.updateComplete), submenu.updateComplete])

        await el.show()
        await el.updateComplete

        // ArrowDown skips non-interactive text item -> items[2] (Apricot)
        items[0].focus()
        items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
        expect(document.activeElement).toBe(items[2])

        // ArrowDown reaches enabled submenu trigger
        items[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
        expect(document.activeElement).toBe(submenu)

        // RTL ArrowLeft moves forward (wraps from submenu to items[0]); ArrowRight moves backward
        items[2].focus()
        items[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))
        expect(document.activeElement).toBe(submenu)

        submenu.focus()
        submenu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
        expect(document.activeElement).toBe(items[2])

        // Public activateNextItem / activatePreviousItem wrap around
        el.activateNextItem()
        expect(document.activeElement).toBe(submenu)
        el.activatePreviousItem()
        expect(document.activeElement).toBe(items[2])

        // Typeahead buffer and submenu label matching, ignoring Space
        const spaceEvent = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
        items[2].dispatchEvent(spaceEvent)
        expect(spaceEvent.defaultPrevented).toBe(false)

        items[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true }))
        expect(document.activeElement).toBe(items[0])
        items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true, cancelable: true }))
        expect(document.activeElement).toBe(items[0])
        items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true, cancelable: true }))
        expect(document.activeElement).toBe(submenu)
    })

    it('closes on plain select, stays open on checkable/radio, deselects sibling radios, and cascades submenu hide', async () => {
        const el = await fixture<MDCMenu>(html`
            <mdc-menu quick>
                <button slot="trigger">Menu</button>
                <mdc-menu-item value="r1" radio selected>Radio 1</mdc-menu-item>
                <mdc-menu-item value="r2" radio>Radio 2</mdc-menu-item>
                <mdc-menu-item value="chk" checkable>Checkable</mdc-menu-item>
                <mdc-menu-item value="plain">Plain</mdc-menu-item>
                <mdc-menu-submenu quick label="Sub">
                    <mdc-menu-item value="s1">Sub 1</mdc-menu-item>
                </mdc-menu-submenu>
            </mdc-menu>
        `)
        const items = Array.from(el.querySelectorAll(':scope > mdc-menu-item')) as MDCMenuItem[]
        const submenu = el.querySelector('mdc-menu-submenu') as MDCMenuSubmenu
        await Promise.all([...items.map((i) => i.updateComplete), submenu.updateComplete])

        const selectedValues: string[] = []
        el.addEventListener('select', (e) => {
            selectedValues.push((e as CustomEvent<{ item: MDCMenuItem }>).detail.item.value)
        })

        await el.show()
        await submenu.show()

        // Radio item selects, deselects sibling radio, and keeps menu open
        items[1].click()
        await el.updateComplete
        expect(items[1].selected).toBe(true)
        expect(items[0].selected).toBe(false)
        expect(el.open).toBe(true)

        // Checkable item keeps menu open
        items[2].click()
        await el.updateComplete
        expect(items[2].selected).toBe(true)
        expect(el.open).toBe(true)

        // Plain item closes menu and cascades submenu close
        items[3].click()
        await new Promise((r) => setTimeout(r, 0))
        await Promise.all([el.updateComplete, submenu.updateComplete])
        expect(el.open).toBe(false)
        expect(submenu.open).toBe(false)
        expect(selectedValues).toEqual(['r2', 'chk', 'plain'])
    })

    it('throws explicit errors for unsupported variant or layout in DOM', async () => {
        const badVariant = document.createElement('mdc-menu') as MDCMenu
        badVariant.setAttribute('variant', 'invalid')
        document.body.appendChild(badVariant)
        await expect(badVariant.updateComplete).rejects.toThrow(/Unsupported variant/)

        const badLayout = document.createElement('mdc-menu') as MDCMenu
        badLayout.setAttribute('layout', 'invalid')
        document.body.appendChild(badLayout)
        await expect(badLayout.updateComplete).rejects.toThrow(/Unsupported layout/)
    })
})
