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
})
