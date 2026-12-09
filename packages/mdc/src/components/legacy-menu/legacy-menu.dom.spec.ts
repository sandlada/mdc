// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { afterEach, describe, expect, it } from 'vitest'
import './index'
import type { MDCLegacyMenu } from './legacy-menu'
import type { MDCLegacyMenuItem } from './legacy-menu-item'
import type { MDCLegacyMenuSubmenu } from './legacy-menu-submenu'

describe('MDCLegacyMenu DOM integration', () => {
    const cleanups: HTMLElement[] = []

    afterEach(() => {
        for (const el of cleanups.splice(0)) {
            el.remove()
        }
    })

    const mount = (markup: string): HTMLElement => {
        const container = document.createElement('div')
        container.innerHTML = markup
        document.body.appendChild(container)
        cleanups.push(container)
        return container
    }

    it('collects slotted items on first update and renders top-layer popover', async () => {
        const host = mount(`
            <mdc-legacy-menu quick label="Actions">
                <button slot="trigger" type="button">Open</button>
                <mdc-legacy-menu-item label="Cut"></mdc-legacy-menu-item>
                <mdc-legacy-menu-item label="Copy"></mdc-legacy-menu-item>
                <mdc-legacy-menu-item label="Paste"></mdc-legacy-menu-item>
            </mdc-legacy-menu>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        await menu.updateComplete

        expect(menu.items.length).toBe(3)

        const layer = menu.shadowRoot?.querySelector('.layer') as HTMLElement | null
        const surface = menu.shadowRoot?.querySelector('.surface') as HTMLElement | null
        expect(layer?.getAttribute('popover')).toBe('manual')
        expect(layer?.classList.contains('is-mounted')).toBe(false)

        await menu.show()
        await menu.updateComplete

        expect(menu.open).toBe(true)
        expect(layer?.classList.contains('is-mounted')).toBe(true)
        expect(surface?.classList.contains('open')).toBe(true)

        await menu.hide()
        await menu.updateComplete

        expect(menu.open).toBe(false)
        expect(layer?.classList.contains('is-mounted')).toBe(false)
    })

    it('staggers item delays forward when opening downward and reversed when opening upward', async () => {
        const host = mount(`
            <mdc-legacy-menu quick placement="top-start">
                <button slot="trigger" type="button">Open</button>
                <mdc-legacy-menu-item label="First"></mdc-legacy-menu-item>
                <mdc-legacy-menu-item label="Second"></mdc-legacy-menu-item>
                <mdc-legacy-menu-item label="Third"></mdc-legacy-menu-item>
            </mdc-legacy-menu>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        await menu.updateComplete
        await menu.show()
        await menu.updateComplete

        const items = Array.from(host.querySelectorAll('mdc-legacy-menu-item')) as MDCLegacyMenuItem[]
        const firstOpenDelay = parseFloat(items[0].style.getPropertyValue('--_menu-item-open-delay'))
        const thirdOpenDelay = parseFloat(items[2].style.getPropertyValue('--_menu-item-open-delay'))

        const surface = menu.shadowRoot?.querySelector('.surface') as HTMLElement | null
        expect(surface?.classList.contains('is-above')).toBe(true)
        expect(firstOpenDelay).toBeGreaterThan(thirdOpenDelay)
    })

    it('does not close submenu when clicking trigger while opening/open or when trigger is focused', async () => {
        const host = mount(`
            <mdc-legacy-menu quick open>
                <button slot="trigger" type="button">Open</button>
                <mdc-legacy-menu-submenu quick label="Share">
                    <mdc-legacy-menu-item label="Email"></mdc-legacy-menu-item>
                </mdc-legacy-menu-submenu>
            </mdc-legacy-menu>
        `)
        const submenu = host.querySelector('mdc-legacy-menu-submenu') as MDCLegacyMenuSubmenu
        await submenu.updateComplete

        const trigger = submenu.shadowRoot?.querySelector('.trigger') as HTMLElement
        trigger.click()
        await submenu.updateComplete
        expect(submenu.open).toBe(true)

        // Clicking trigger again while open/entering must not close submenu.
        trigger.click()
        await submenu.updateComplete
        expect(submenu.open).toBe(true)

        // Focusing the trigger protects against hover-leave auto close.
        trigger.focus()
        submenu.scheduleClose()
        await new Promise((resolve) => setTimeout(resolve, submenu.closeDelay + 30))
        expect(submenu.open).toBe(true)
    })

    it('throws on unsupported color-style or layout', async () => {
        const host = mount(`
            <mdc-legacy-menu quick></mdc-legacy-menu>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        await menu.updateComplete

        ;(menu as unknown as { colorStyle: string }).colorStyle = 'vibrant'
        await expect(menu.updateComplete).rejects.toThrow(/Unsupported color-style/)
    })

    it('supports soft-disabled and disabled-cursor on menu items and submenus', async () => {
        const host = mount(`
            <mdc-legacy-menu quick open>
                <button slot="trigger" type="button">Open</button>
                <mdc-legacy-menu-item id="soft" label="Soft" soft-disabled disabled-cursor></mdc-legacy-menu-item>
                <mdc-legacy-menu-item id="cursor-only" label="Cursor" disabled-cursor></mdc-legacy-menu-item>
                <mdc-legacy-menu-submenu id="soft-sub" label="Soft Sub" soft-disabled disabled-cursor>
                    <mdc-legacy-menu-item label="Child"></mdc-legacy-menu-item>
                </mdc-legacy-menu-submenu>
            </mdc-legacy-menu>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        const softItem = host.querySelector('#soft') as MDCLegacyMenuItem
        const cursorOnlyItem = host.querySelector('#cursor-only') as MDCLegacyMenuItem
        const softSubmenu = host.querySelector('#soft-sub') as MDCLegacyMenuSubmenu
        await Promise.all([menu.updateComplete, softItem.updateComplete, cursorOnlyItem.updateComplete, softSubmenu.updateComplete])

        const softBtn = softItem.shadowRoot?.querySelector('.container') as HTMLButtonElement
        expect(softBtn.disabled).toBe(false)
        expect(softBtn.getAttribute('aria-disabled')).toBe('true')
        expect(softItem.focusRingControl).toBe(softBtn)
        expect(softItem.rippleControl).toBeNull()

        let activatedCount = 0
        menu.addEventListener('select', () => { activatedCount++ })

        softBtn.click()
        expect(activatedCount).toBe(0)

        const cursorBtn = cursorOnlyItem.shadowRoot?.querySelector('.container') as HTMLButtonElement
        cursorBtn.click()
        await menu.updateComplete
        expect(activatedCount).toBe(1)
        expect(menu.open).toBe(false)

        const subTrigger = softSubmenu.shadowRoot?.querySelector('.trigger') as HTMLElement
        expect(subTrigger.getAttribute('aria-disabled')).toBe('true')
        expect(softSubmenu.focusRingControl).toBe(subTrigger)
        expect(softSubmenu.rippleControl).toBeNull()
        subTrigger.click()
        await softSubmenu.updateComplete
        expect(softSubmenu.open).toBe(false)
    })

    it('supports keyboard navigation (ArrowDown, ArrowUp, Home, End, Escape) and ARIA roles', async () => {
        const host = mount(`
            <mdc-legacy-menu quick label="Edit menu">
                <button slot="trigger" type="button" id="legacy-trigger">Edit</button>
                <mdc-legacy-menu-item label="Undo"></mdc-legacy-menu-item>
                <mdc-legacy-menu-item label="Redo" disabled></mdc-legacy-menu-item>
                <mdc-legacy-menu-item label="Cut"></mdc-legacy-menu-item>
            </mdc-legacy-menu>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        const trigger = host.querySelector('#legacy-trigger') as HTMLButtonElement
        const items = Array.from(host.querySelectorAll('mdc-legacy-menu-item')) as MDCLegacyMenuItem[]
        await Promise.all([menu.updateComplete, ...items.map((i) => i.updateComplete)])

        const surface = menu.shadowRoot?.querySelector('[role="menu"]')
        expect(surface).not.toBeNull()
        expect(surface?.getAttribute('aria-label')).toBe('Edit menu')
        expect(items[0].shadowRoot?.querySelector('[role="menuitem"]')).not.toBeNull()

        trigger.focus()
        await menu.show()
        await menu.updateComplete
        expect(menu.open).toBe(true)

        items[0].focus()
        items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        expect(document.activeElement).toBe(items[2])

        items[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
        expect(document.activeElement).toBe(items[0])

        items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
        expect(document.activeElement).toBe(items[2])

        items[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await new Promise((r) => setTimeout(r, 0))
        await menu.updateComplete
        expect(menu.open).toBe(false)
        expect(document.activeElement).toBe(trigger)
    })

    it('closes sibling submenus on submenu-opened and closes on outside click unless stayOpenOnOutsideClick', async () => {
        const host = mount(`
            <div>
                <button id="outside-btn" type="button">Outside</button>
                <mdc-legacy-menu quick>
                    <button slot="trigger" type="button">Open</button>
                    <mdc-legacy-menu-submenu id="sub-a" quick label="Sub A">
                        <mdc-legacy-menu-item label="A1"></mdc-legacy-menu-item>
                    </mdc-legacy-menu-submenu>
                    <mdc-legacy-menu-submenu id="sub-b" quick label="Sub B">
                        <mdc-legacy-menu-item label="B1"></mdc-legacy-menu-item>
                    </mdc-legacy-menu-submenu>
                </mdc-legacy-menu>
            </div>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        const subA = host.querySelector('#sub-a') as MDCLegacyMenuSubmenu
        const subB = host.querySelector('#sub-b') as MDCLegacyMenuSubmenu
        const outsideBtn = host.querySelector('#outside-btn') as HTMLButtonElement
        await Promise.all([menu.updateComplete, subA.updateComplete, subB.updateComplete])

        await menu.show()
        await subA.show()
        expect(subA.open).toBe(true)

        await subB.show()
        await new Promise((r) => setTimeout(r, 0))
        expect(subB.open).toBe(true)
        expect(subA.open).toBe(false)

        menu.stayOpenOnOutsideClick = true
        outsideBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        await new Promise((r) => setTimeout(r, 0))
        expect(menu.open).toBe(true)

        menu.stayOpenOnOutsideClick = false
        outsideBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        await new Promise((r) => setTimeout(r, 0))
        expect(menu.open).toBe(false)
        expect(subB.open).toBe(false)
    })
})
