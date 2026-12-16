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
import { Tab } from './tab'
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

    it('reconciles dynamically appended and removed mdc-tab children naturally without manual slotchange', async () => {
        const el = await fixture<TabsElement & { variant?: string; mode: string }>(html`
            <mdc-tabs variant="secondary">
                <mdc-tab>One</mdc-tab>
                <mdc-tab>Two</mdc-tab>
            </mdc-tabs>
        `)

        const extra = document.createElement('mdc-tab') as LitElementLike & {
            index: number
            variant: string
            tabIndex: number
            active: boolean
        }
        extra.textContent = 'Three'
        el.appendChild(extra)
        await el.updateComplete
        await extra.updateComplete

        expect(extra.index).toBe(2)
        expect(extra.variant).toBe('secondary')
        expect(extra.tabIndex).toBe(-1)

        // Navigating to End reaches the dynamically appended tab
        const firstTab = el.querySelector('mdc-tab') as LitElementLike
        firstTab.focus()
        firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
        await el.updateComplete
        expect(el.activeTabIndex).toBe(2)
        expect(extra.active).toBe(true)

        // Removing the active tab reconciles selection to the first remaining tab
        el.removeChild(extra)
        await el.updateComplete
        const remaining = Array.from(el.querySelectorAll('mdc-tab')) as Array<LitElementLike & {
            index: number
            active: boolean
            tabIndex: number
        }>
        expect(remaining).toHaveLength(2)
        expect(el.activeTabIndex).toBe(0)
        expect(remaining[0].active).toBe(true)
        expect(remaining[0].tabIndex).toBe(0)
    })

    it('renders tab content classes and tabs layout classes via DOM attributes and slots', async () => {
        const el = await fixture<TabsElement & { mode: string }>(html`
            <mdc-tabs mode="scrollable">
                <mdc-tab>
                    <span slot="icon">★</span>
                    <span slot="badge">3</span>
                    Starred
                </mdc-tab>
                <mdc-tab icon-only>
                    <span slot="icon">●</span>
                </mdc-tab>
            </mdc-tabs>
        `)
        const tabs = Array.from(el.querySelectorAll('mdc-tab')) as Array<LitElementLike>
        await Promise.all(tabs.map((t) => t.updateComplete))

        const tabsRoot = el.shadowRoot?.querySelector('.tabs')
        expect(tabsRoot?.classList.contains('scrollable')).toBe(true)
        expect(tabsRoot?.classList.contains('fixed')).toBe(false)

        el.mode = 'fixed'
        await el.updateComplete
        expect(tabsRoot?.classList.contains('fixed')).toBe(true)
        expect(tabsRoot?.classList.contains('scrollable')).toBe(false)

        const firstContent = tabs[0].shadowRoot?.querySelector('.content')
        expect(firstContent?.classList.contains('has-icon')).toBe(true)
        expect(firstContent?.classList.contains('has-label')).toBe(true)
        expect(firstContent?.classList.contains('has-badge')).toBe(true)

        const secondContent = tabs[1].shadowRoot?.querySelector('.content')
        expect(secondContent?.classList.contains('has-icon')).toBe(true)
        expect(secondContent?.classList.contains('has-label')).toBe(false)
    })

    it('propagates variant to child tabs without explicit variant attribute', async () => {
        const el = await fixture<TabsElement & { variant?: string }>(html`
            <mdc-tabs variant="secondary">
                <mdc-tab>Default</mdc-tab>
                <mdc-tab variant="floating">Explicit</mdc-tab>
            </mdc-tabs>
        `)
        const tabs = Array.from(el.querySelectorAll('mdc-tab')) as Array<LitElementLike & { variant: string }>
        await Promise.all(tabs.map((t) => t.updateComplete))

        expect(tabs[0].variant).toBe('secondary')
        expect(tabs[1].variant).toBe('floating')
    })

    it('blocks click and Enter key activation on disabled tab in DOM', async () => {
        let changeCount = 0
        const el = await fixture<TabsElement>(html`
            <mdc-tabs @change=${() => { changeCount += 1 }}>
                <mdc-tab>One</mdc-tab>
                <mdc-tab disabled>Two</mdc-tab>
            </mdc-tabs>
        `)
        const tabs = Array.from(el.querySelectorAll('mdc-tab')) as Array<LitElementLike & { active: boolean }>
        await Promise.all(tabs.map((t) => t.updateComplete))

        tabs[1].shadowRoot?.querySelector<HTMLElement>('.tab')?.click()
        tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
        await el.updateComplete

        expect(changeCount).toBe(0)
        expect(el.activeTabIndex).toBe(0)
        expect(tabs[1].active).toBe(false)
    })

    it('keeps tabs reconciled on firstUpdated even before children reflect the mdc-tab attribute', async () => {
        const container = document.createElement('div')
        container.innerHTML = `
            <mdc-tabs active-tab-index="0">
                <mdc-tab>Overview</mdc-tab>
                <mdc-tab>Details</mdc-tab>
            </mdc-tabs>
        `
        const el = container.querySelector('mdc-tabs') as TabsElement & { activeTab: Tab | null }
        const tabs = Array.from(container.querySelectorAll('mdc-tab')) as Tab[]
        expect(tabs[0].hasAttribute('mdc-tab')).toBe(false)
        expect(tabs[1].hasAttribute('mdc-tab')).toBe(false)

        try {
            document.body.appendChild(container)
            await el.updateComplete

            expect(el.activeTab).toBe(tabs[0])
            expect(tabs[0].tabIndex).toBe(0)
            expect(tabs[1].tabIndex).toBe(-1)

            tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
            await el.updateComplete

            expect(el.activeTabIndex).toBe(1)
            expect(el.activeTab).toBe(tabs[1])
            expect(tabs[1].tabIndex).toBe(0)
        } finally {
            container.remove()
        }
    })

    it('reconciles children that upgrade into BaseTab after mdc-tabs has already rendered', async () => {
        const tagName = 'late-mdc-tab-reconcile'
        const container = document.createElement('div')
        container.innerHTML = `
            <mdc-tabs variant="secondary">
                <${tagName}>First</${tagName}>
                <${tagName}>Second</${tagName}>
            </mdc-tabs>
        `
        const el = container.querySelector('mdc-tabs') as TabsElement & { activeTab: Tab | null }

        try {
            document.body.appendChild(container)
            await el.updateComplete
            expect(el.activeTab).toBeNull()

            if (!customElements.get(tagName)) {
                customElements.define(tagName, class extends Tab {})
            }
            const upgradedTabs = Array.from(container.querySelectorAll(tagName)) as Tab[]
            await Promise.all(upgradedTabs.map((tab) => tab.updateComplete))
            await el.updateComplete

            expect(el.activeTab).toBe(upgradedTabs[0])
            expect(upgradedTabs[0].variant).toBe('secondary')
            expect(upgradedTabs[0].tabIndex).toBe(0)
            expect(upgradedTabs[1].tabIndex).toBe(-1)

            upgradedTabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
            await el.updateComplete

            expect(el.activeTabIndex).toBe(1)
            expect(upgradedTabs[1].active).toBe(true)
        } finally {
            container.remove()
        }
    })
})
