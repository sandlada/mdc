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
    })
})
