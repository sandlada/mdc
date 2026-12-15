// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './tabs'
import './tab'
import type { LitElementLike } from '../../utils/testing/fixture'

interface TabsElement extends LitElementLike {
    activeTabIndex: number
}

describe('mdc-tabs (DOM)', () => {
    it('renders child mdc-tab elements and tracks activeTabIndex', async () => {
        const el = await fixture<TabsElement>(html`
            <mdc-tabs>
                <mdc-tab>One</mdc-tab>
                <mdc-tab>Two</mdc-tab>
                <mdc-tab>Three</mdc-tab>
            </mdc-tabs>
        `)

        expect(el.querySelectorAll('mdc-tab').length).toBe(3)
        expect(el.activeTabIndex).toBe(0)

        el.activeTabIndex = 1
        await el.updateComplete
        expect(el.activeTabIndex).toBe(1)
    })

    it('supports soft-disabled and disabled-cursor on mdc-tab', async () => {
        const el = await fixture<TabsElement>(html`
            <mdc-tabs>
                <mdc-tab>One</mdc-tab>
                <mdc-tab soft-disabled disabled-cursor>Two</mdc-tab>
            </mdc-tabs>
        `)
        const tabs = Array.from(el.querySelectorAll('mdc-tab')) as Array<LitElementLike & {
            softDisabled: boolean
            disabledCursor: boolean
            tabIndex: number
            active: boolean
        }>
        const softTab = tabs[1]
        expect(softTab.softDisabled).toBe(true)
        expect(softTab.disabledCursor).toBe(true)
        expect(softTab.getAttribute('aria-disabled')).toBe('true')
        expect(softTab.tabIndex).toBe(-1)

        await el.updateComplete
        await tabs[0].updateComplete
        await softTab.updateComplete
        el.shadowRoot?.querySelector('slot')?.dispatchEvent(new Event('slotchange'))
        expect(tabs[0].tabIndex).toBe(0)
        expect(softTab.tabIndex).toBe(-1)

        // Clicking soft-disabled tab does not activate it
        softTab.click()
        await el.updateComplete
        expect(el.activeTabIndex).toBe(0)
        expect(softTab.active).toBe(false)
    })

    it('exposes role="tablist" with aria-label and role="tab" with aria-selected', async () => {
        const el = await fixture<TabsElement & { label: string }>(html`
            <mdc-tabs label="Main sections">
                <mdc-tab>One</mdc-tab>
                <mdc-tab>Two</mdc-tab>
                <mdc-tab disabled>Three</mdc-tab>
            </mdc-tabs>
        `)
        await el.updateComplete
        const tabs = Array.from(el.querySelectorAll('mdc-tab')) as Array<LitElementLike & {
            active: boolean
            tabIndex: number
        }>
        await Promise.all(tabs.map((t) => t.updateComplete))
        el.shadowRoot?.querySelector('slot')?.dispatchEvent(new Event('slotchange'))
        await el.updateComplete
        await Promise.all(tabs.map((t) => t.updateComplete))

        const tablist = el.shadowRoot?.querySelector('[role="tablist"]')
        expect(tablist).not.toBeNull()
        expect(tablist?.getAttribute('aria-label')).toBe('Main sections')

        expect(tabs[0].getAttribute('role')).toBe('tab')
        expect(tabs[0].getAttribute('aria-selected')).toBe('true')
        expect(tabs[0].tabIndex).toBe(0)

        expect(tabs[1].getAttribute('role')).toBe('tab')
        expect(tabs[1].getAttribute('aria-selected')).toBe('false')
        expect(tabs[1].tabIndex).toBe(-1)

        expect(tabs[2].getAttribute('aria-disabled')).toBe('true')
        expect(tabs[2].tabIndex).toBe(-1)
    })

    it('navigates with ArrowRight, ArrowLeft, Home, End and skips disabled tabs', async () => {
        const el = await fixture<TabsElement>(html`
            <mdc-tabs>
                <mdc-tab>One</mdc-tab>
                <mdc-tab disabled>Two (Disabled)</mdc-tab>
                <mdc-tab>Three</mdc-tab>
                <mdc-tab>Four</mdc-tab>
            </mdc-tabs>
        `)
        const tabs = Array.from(el.querySelectorAll('mdc-tab')) as Array<LitElementLike & {
            tabIndex: number
            active: boolean
        }>
        await el.updateComplete
        await Promise.all(tabs.map((t) => t.updateComplete))
        el.shadowRoot?.querySelector('slot')?.dispatchEvent(new Event('slotchange'))
        await el.updateComplete

        tabs[0].focus()
        tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        await el.updateComplete
        expect(el.activeTabIndex).toBe(2)
        expect(tabs[2].tabIndex).toBe(0)
        expect(tabs[0].tabIndex).toBe(-1)

        tabs[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
        await el.updateComplete
        expect(el.activeTabIndex).toBe(3)

        // Wrap around from last to first
        tabs[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        await el.updateComplete
        expect(el.activeTabIndex).toBe(0)

        // ArrowLeft wraps from first to last
        tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
        await el.updateComplete
        expect(el.activeTabIndex).toBe(3)

        tabs[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
        await el.updateComplete
        expect(el.activeTabIndex).toBe(0)
    })

    it('supports manual activation when auto-activate is false (Enter/Space activates)', async () => {
        const el = await fixture<TabsElement & { autoActivate: boolean }>(html`
            <mdc-tabs>
                <mdc-tab>One</mdc-tab>
                <mdc-tab>Two</mdc-tab>
            </mdc-tabs>
        `)
        el.autoActivate = false
        await el.updateComplete
        const tabs = Array.from(el.querySelectorAll('mdc-tab')) as Array<LitElementLike & {
            tabIndex: number
            active: boolean
        }>
        await Promise.all(tabs.map((t) => t.updateComplete))
        el.shadowRoot?.querySelector('slot')?.dispatchEvent(new Event('slotchange'))
        await el.updateComplete

        tabs[0].focus()
        tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        await el.updateComplete
        // Roving tabindex moved, but selection stays at 0
        expect(tabs[1].tabIndex).toBe(0)
        expect(tabs[0].tabIndex).toBe(-1)
        expect(el.activeTabIndex).toBe(0)

        // Pressing Enter activates the focused tab
        tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.activeTabIndex).toBe(1)
    })

    it('reverts selection when change event is canceled', async () => {
        const el = await fixture<TabsElement>(html`
            <mdc-tabs @change=${(e: Event) => e.preventDefault()}>
                <mdc-tab>One</mdc-tab>
                <mdc-tab>Two</mdc-tab>
            </mdc-tabs>
        `)
        const tabs = Array.from(el.querySelectorAll('mdc-tab')) as Array<LitElementLike & { active: boolean }>
        await el.updateComplete
        await Promise.all(tabs.map((t) => t.updateComplete))
        el.shadowRoot?.querySelector('slot')?.dispatchEvent(new Event('slotchange'))

        tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
        tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        await el.updateComplete
        expect(el.activeTabIndex).toBe(0)
        expect(tabs[0].active).toBe(true)
        expect(tabs[1].active).toBe(false)
    })

    it('sets no host attributes in constructor so document.createElement complies with Custom Elements spec', async () => {
        const tabs = document.createElement('mdc-tabs')
        const tab = document.createElement('mdc-tab') as LitElementLike & { active: boolean }

        expect(tabs.attributes.length).toBe(0)
        expect(tab.attributes.length).toBe(0)

        try {
            document.body.appendChild(tab)
            await tab.updateComplete
            expect(tab.getAttribute('role')).toBe('tab')
            expect(tab.getAttribute('aria-selected')).toBe('false')
        } finally {
            tab.remove()
        }
    })

    it('preserves consumer-supplied role and reflects active state on connect', async () => {
        const tab = document.createElement('mdc-tab') as LitElementLike & { active: boolean }
        tab.setAttribute('role', 'menuitem')
        tab.active = true

        try {
            document.body.appendChild(tab)
            await tab.updateComplete
            expect(tab.getAttribute('role')).toBe('menuitem')
            expect(tab.getAttribute('aria-selected')).toBe('true')
        } finally {
            tab.remove()
        }
    })
})
