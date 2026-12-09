// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './context-menu'
import type { MDCContextMenu } from './context-menu'
import type { ContextMenuEntry } from './context-menu.interface'

const SampleItems: ContextMenuEntry[] = [
    { type: 'item', id: 'cut', label: 'Cut', shortcut: 'Ctrl+X' },
    { type: 'item', id: 'copy', label: 'Copy', disabled: true },
    { type: 'divider', id: 'div-1' },
    { type: 'checkbox', id: 'grid', label: 'Show Grid', checked: true },
    {
        type: 'submenu',
        id: 'share',
        label: 'Share',
        children: [
            { type: 'item', id: 'email', label: 'Email' },
            { type: 'item', id: 'slack', label: 'Slack' },
        ],
    },
]

describe('mdc-context-menu (DOM)', () => {
    it('renders menu ARIA roles, aria-checked, aria-disabled, aria-keyshortcuts, and aria-expanded', async () => {
        const el = await fixture<MDCContextMenu>(html`
            <mdc-context-menu label="Editor actions" quick .items=${SampleItems}>
                <div id="target" tabindex="0">Right-click me</div>
            </mdc-context-menu>
        `)
        await el.showAt(100, 100)
        await el.updateComplete

        const menu = el.shadowRoot?.querySelector('[role="menu"]')
        expect(menu).not.toBeNull()
        expect(menu?.getAttribute('aria-label')).toBe('Editor actions')

        const cut = el.shadowRoot?.querySelector('[data-entry-id="cut"]')
        expect(cut?.getAttribute('role')).toBe('menuitem')
        expect(cut?.getAttribute('aria-keyshortcuts')).toBe('Ctrl+X')
        expect(cut?.getAttribute('aria-disabled')).toBe('false')

        const copy = el.shadowRoot?.querySelector('[data-entry-id="copy"]')
        expect(copy?.getAttribute('aria-disabled')).toBe('true')

        expect(el.shadowRoot?.querySelector('[role="separator"]')).not.toBeNull()

        const grid = el.shadowRoot?.querySelector('[data-entry-id="grid"]')
        expect(grid?.getAttribute('role')).toBe('menuitemcheckbox')
        expect(grid?.getAttribute('aria-checked')).toBe('true')

        const share = el.shadowRoot?.querySelector('[data-entry-id="share"]')
        expect(share?.getAttribute('aria-haspopup')).toBe('menu')
        expect(share?.getAttribute('aria-expanded')).toBe('false')
    })

    it('opens via Shift+F10 / ContextMenu key, navigates with ArrowDown/Up/Home/End/ArrowRight/Left, and closes on Escape', async () => {
        const el = await fixture<MDCContextMenu>(html`
            <mdc-context-menu quick .items=${SampleItems}>
                <button id="ctx-target">Target</button>
            </mdc-context-menu>
        `)
        await el.updateComplete

        const target = el.querySelector<HTMLButtonElement>('#ctx-target')!
        target.focus()

        target.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true }))
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(true)

        const menu = el.shadowRoot?.querySelector<HTMLElement>('[role="menu"]')!
        // First focusable is 'cut' (index 0)
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('cut')

        // ArrowDown skips disabled 'copy' and divider -> 'grid'
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        await el.updateComplete
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('grid')

        // End -> 'share'
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
        await el.updateComplete
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('share')

        // ArrowRight opens submenu
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        await el.updateComplete
        expect(el.shadowRoot?.querySelector('[data-entry-id="share"]')?.getAttribute('aria-expanded')).toBe('true')

        // ArrowLeft closes submenu
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
        await el.updateComplete
        expect(el.shadowRoot?.querySelector('[data-entry-id="share"]')?.getAttribute('aria-expanded')).toBe('false')

        // Home -> 'cut'
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
        await el.updateComplete
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('cut')

        // Escape closes menu
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(false)
        expect(document.activeElement).toBe(target)
    })

    it('supports typeahead from current item and ignores horizontal arrows on non-submenu items', async () => {
        const el = await fixture<MDCContextMenu>(html`
            <mdc-context-menu quick .items=${SampleItems}>
                <button id="ctx-target">Target</button>
            </mdc-context-menu>
        `)
        await el.showAt(80, 80)
        await el.updateComplete

        const menu = el.shadowRoot?.querySelector<HTMLElement>('[role="menu"]')!
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('cut')

        // Horizontal arrow on non-submenu item should not advance focus
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        await el.updateComplete
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('cut')

        // Typeahead 's' matches 'Share' (skips 'Show Grid' unless prefix matches)
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 's', bubbles: true }))
        await el.updateComplete
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('grid')

        // Pressing 's' again wraps/advances from current ('grid') to 'share'
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 's', bubbles: true }))
        await el.updateComplete
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('share')
    })

    it('toggles submenu on trigger click and opens/closes submenu via hover intent', async () => {
        const el = await fixture<MDCContextMenu>(html`
            <mdc-context-menu quick .items=${SampleItems}>
                <div>Target</div>
            </mdc-context-menu>
        `)
        await el.showAt(80, 80)
        await el.updateComplete

        const shareBtn = el.shadowRoot?.querySelector<HTMLButtonElement>('[data-entry-id="share"]')!
        shareBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
        await el.updateComplete
        expect(shareBtn.getAttribute('aria-expanded')).toBe('true')
        expect(el.shadowRoot?.querySelector('.submenu-surface')).not.toBeNull()

        // toggleOnClick: true closes submenu when trigger is clicked again
        shareBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
        await el.updateComplete
        expect(shareBtn.getAttribute('aria-expanded')).toBe('false')
        expect(el.shadowRoot?.querySelector('.submenu-surface')).toBeNull()

        // Hover intent opens submenu (openDelay: 0)
        const submenuRow = shareBtn.closest('.submenu-row')!
        submenuRow.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }))
        await new Promise((r) => setTimeout(r, 15))
        await el.updateComplete
        expect(shareBtn.getAttribute('aria-expanded')).toBe('true')

        // Hovering a regular sibling item closes the open submenu
        const cutBtn = el.shadowRoot?.querySelector<HTMLButtonElement>('[data-entry-id="cut"]')!
        cutBtn.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }))
        await el.updateComplete
        expect(shareBtn.getAttribute('aria-expanded')).toBe('false')
    })

    it('dismisses on outside click and respects closeOnScroll', async () => {
        const el = await fixture<MDCContextMenu>(html`
            <mdc-context-menu quick .items=${SampleItems}>
                <div class="region">Target</div>
            </mdc-context-menu>
        `)
        await el.showAt(80, 80)
        await el.updateComplete
        expect(el.open).toBe(true)

        // Clicking inside the menu surface keeps it open
        const surface = el.shadowRoot?.querySelector<HTMLElement>('.surface')!
        surface.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        await new Promise((r) => setTimeout(r, 0))
        expect(el.open).toBe(true)

        // Clicking outside dismisses it
        document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(false)

        // closeOnScroll = false keeps menu open on scroll
        el.closeOnScroll = false
        await el.showAt(80, 80)
        await el.updateComplete
        window.dispatchEvent(new Event('scroll'))
        await new Promise((r) => setTimeout(r, 0))
        expect(el.open).toBe(true)

        // closeOnScroll = true dismisses on scroll
        el.closeOnScroll = true
        window.dispatchEvent(new Event('scroll'))
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(false)
    })

    it('renders custom <slot name="menu"> content in place of declarative items', async () => {
        const el = await fixture<MDCContextMenu>(html`
            <mdc-context-menu quick .items=${SampleItems}>
                <div>Target</div>
                <div slot="menu" class="custom-menu">
                    <button type="button" role="menuitem">Custom Action</button>
                </div>
            </mdc-context-menu>
        `)
        await el.showAt(50, 50)
        await el.updateComplete

        expect(el.shadowRoot?.querySelector('[data-entry-id="cut"]')).toBeNull()
        const slot = el.shadowRoot?.querySelector<HTMLSlotElement>('slot[name="menu"]')
        expect(slot?.assignedElements().length).toBe(1)
    })
})
