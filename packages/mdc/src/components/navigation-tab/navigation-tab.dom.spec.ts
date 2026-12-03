// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './navigation-tab'
import '../navigation-bar/navigation-bar'
import type { MDCNavigationTab } from './navigation-tab'
import type { MDCNavigationBar } from '../navigation-bar/navigation-bar'

describe('mdc-navigation-tab (DOM)', () => {
    it('sets aria-label, aria-current="page", and aria-disabled on inner button/anchor', async () => {
        const el = await fixture<MDCNavigationTab>(html`
            <mdc-navigation-tab label="Home" value="/home" checked></mdc-navigation-tab>
        `)
        await el.updateComplete

        const button = el.shadowRoot?.querySelector('button')
        expect(button).not.toBeNull()
        expect(button?.getAttribute('aria-label')).toBe('Home')
        expect(button?.getAttribute('aria-current')).toBe('page')
        expect(button?.hasAttribute('aria-disabled')).toBe(false)

        el.checked = false
        el.softDisabled = true
        await el.updateComplete
        expect(button?.hasAttribute('aria-current')).toBe(false)
        expect(button?.getAttribute('aria-disabled')).toBe('true')

        const linkTab = await fixture<MDCNavigationTab>(html`
            <mdc-navigation-tab label="Docs" href="#docs" target="_blank" checked></mdc-navigation-tab>
        `)
        await linkTab.updateComplete
        const anchor = linkTab.shadowRoot?.querySelector('a')
        expect(anchor).not.toBeNull()
        expect(anchor?.getAttribute('href')).toBe('#docs')
        expect(anchor?.getAttribute('target')).toBe('_blank')
        expect(anchor?.getAttribute('aria-current')).toBe('page')
    })

    it('delegates focus() to inner control and activates with Enter / Space', async () => {
        const wrapper = await fixture<MDCNavigationBar>(html`
            <mdc-navigation-bar navigation-scope="tab-dom-test">
                <mdc-navigation-tab name="grp" value="/a" label="A" checked></mdc-navigation-tab>
                <mdc-navigation-tab name="grp" value="/b" label="B"></mdc-navigation-tab>
                <mdc-navigation-tab name="grp" value="/c" label="C" soft-disabled></mdc-navigation-tab>
            </mdc-navigation-bar>
        `)
        const tabs = Array.from(wrapper.querySelectorAll('mdc-navigation-tab')) as MDCNavigationTab[]
        await Promise.all(tabs.map((t) => t.updateComplete))

        tabs[1].focus()
        expect(tabs[1].shadowRoot?.activeElement).toBe(tabs[1].shadowRoot?.querySelector('button'))

        let changed = 0
        wrapper.addEventListener('change', () => { changed += 1 })

        tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        await Promise.all(tabs.map((t) => t.updateComplete))
        expect(tabs[1].checked).toBe(true)
        expect(tabs[0].checked).toBe(false)
        expect(changed).toBe(1)

        // Space activates tab 0
        tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
        await Promise.all(tabs.map((t) => t.updateComplete))
        expect(tabs[0].checked).toBe(true)
        expect(tabs[1].checked).toBe(false)

        // Soft-disabled tab ignores keyboard activation
        tabs[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        await Promise.all(tabs.map((t) => t.updateComplete))
        expect(tabs[2].checked).toBe(false)
        expect(tabs[0].checked).toBe(true)
    })
})
