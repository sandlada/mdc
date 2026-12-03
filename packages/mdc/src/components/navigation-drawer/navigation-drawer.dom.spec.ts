// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './navigation-drawer'
import '../navigation-tab/navigation-tab'
import type { NavigationDrawer } from './navigation-drawer'

describe('mdc-navigation-drawer (DOM)', () => {
    it('sets ARIA attributes (aria-label, aria-modal, inert) based on variant and open state', async () => {
        const el = await fixture<NavigationDrawer>(html`
            <mdc-navigation-drawer variant="modal" headline="App Navigation" quick>
                <mdc-navigation-tab name="drawer-nav" value="/inbox" label="Inbox"></mdc-navigation-tab>
            </mdc-navigation-drawer>
        `)
        await el.updateComplete

        const dialog = el.shadowRoot?.querySelector('dialog')
        expect(dialog).not.toBeNull()
        expect(dialog?.getAttribute('aria-label')).toBe('App Navigation')
        expect(dialog?.hasAttribute('inert')).toBe(true)
        expect(dialog?.hasAttribute('aria-modal')).toBe(false)

        await el.show()
        await el.updateComplete

        expect(el.open).toBe(true)
        expect(dialog?.hasAttribute('inert')).toBe(false)
        expect(dialog?.getAttribute('aria-modal')).toBe('true')

        await el.hide()
        await el.updateComplete
        expect(el.open).toBe(false)
        expect(dialog?.hasAttribute('inert')).toBe(true)
        expect(dialog?.hasAttribute('aria-modal')).toBe(false)
    })

    it('focuses [autofocus] or first focusable on modal open and restores focus on close', async () => {
        const opener = document.createElement('button')
        opener.textContent = 'Open Drawer'
        document.body.appendChild(opener)
        opener.focus()
        expect(document.activeElement).toBe(opener)

        const el = await fixture<NavigationDrawer>(html`
            <mdc-navigation-drawer variant="modal" quick>
                <button id="first-btn">First</button>
                <button id="auto-btn" autofocus>Auto</button>
            </mdc-navigation-drawer>
        `)
        await el.updateComplete

        await el.show()
        await el.updateComplete
        expect(document.activeElement).toBe(el.querySelector('#auto-btn'))

        await el.hide()
        await el.updateComplete
        expect(document.activeElement).toBe(opener)
        opener.remove()
    })

    it('handles dialog cancel event when cancelable and respects preventDefault()', async () => {
        const el = await fixture<NavigationDrawer>(html`
            <mdc-navigation-drawer variant="modal" quick>
                <button>Close</button>
            </mdc-navigation-drawer>
        `)
        await el.show()
        await el.updateComplete
        expect(el.open).toBe(true)

        const dialog = el.shadowRoot?.querySelector('dialog')!
        let prevented = true
        el.addEventListener('navigation-drawer-cancel', (e) => {
            if (prevented) e.preventDefault()
        })

        dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
        await el.updateComplete
        expect(el.open).toBe(true)

        prevented = false
        dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(false)
    })

    it('keeps permanent variant always effective open and ignores hide()', async () => {
        const el = await fixture<NavigationDrawer>(html`
            <mdc-navigation-drawer variant="permanent" quick>
                <button>Item</button>
            </mdc-navigation-drawer>
        `)
        await el.updateComplete

        const dialog = el.shadowRoot?.querySelector('dialog')
        expect(dialog?.hasAttribute('inert')).toBe(false)
        expect(dialog?.hasAttribute('aria-modal')).toBe(false)

        await el.hide()
        await el.updateComplete
        expect(dialog?.hasAttribute('inert')).toBe(false)
    })
})
