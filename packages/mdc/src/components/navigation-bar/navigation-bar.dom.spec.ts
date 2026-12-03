// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './navigation-bar'
import '../navigation-tab/navigation-tab'
import type { MDCNavigationBar } from './navigation-bar'
import type { INavigationBarVisibilityChangeDetail } from './navigation-bar.interface'

describe('mdc-navigation-bar (DOM)', () => {
    it('toggles collapsed state and is-hidden class on exit-always scrollTarget', async () => {
        let mockScrollTop = 0
        const scroller = document.createElement('div')
        Object.defineProperty(scroller, 'scrollTop', {
            get         : () => mockScrollTop,
            configurable: true,
        })

        const events: boolean[] = []
        const el = await fixture<MDCNavigationBar>(html`
            <mdc-navigation-bar
                scroll-behavior="exit-always"
                @navigation-bar-visibility-change=${(e: CustomEvent<INavigationBarVisibilityChangeDetail>) => {
                    events.push(e.detail.collapsed)
                }}
            ></mdc-navigation-bar>
        `)
        el.scrollTarget = scroller
        await el.updateComplete

        mockScrollTop = 120
        scroller.dispatchEvent(new Event('scroll'))
        await el.updateComplete
        expect(el.collapsed).toBe(true)
        expect(el.shadowRoot?.querySelector('.container')?.classList.contains('is-hidden')).toBe(true)

        mockScrollTop = 60
        scroller.dispatchEvent(new Event('scroll'))
        await el.updateComplete
        expect(el.collapsed).toBe(false)
        expect(el.shadowRoot?.querySelector('.container')?.classList.contains('is-hidden')).toBe(false)
        expect(events).toEqual([false, true, false])
    })

    it('renders role="navigation" with forwarded aria-label and syncs child mdc-navigation-tab', async () => {
        const el = await fixture<MDCNavigationBar>(html`
            <mdc-navigation-bar aria-label="Primary navigation" navigation-scope="bar-dom-test" variant="horizontal">
                <mdc-navigation-tab name="bar-dom-tabs" value="/home" label="Home" checked></mdc-navigation-tab>
                <mdc-navigation-tab name="bar-dom-tabs" value="/search" label="Search"></mdc-navigation-tab>
            </mdc-navigation-bar>
        `)
        await el.updateComplete

        const nav = el.shadowRoot?.querySelector('[role="navigation"]')
        expect(nav).not.toBeNull()
        expect(nav?.getAttribute('aria-label')).toBe('Primary navigation')

        const tabs = Array.from(el.querySelectorAll('mdc-navigation-tab')) as Array<HTMLElement & {
            variant: string
            navigationScope: string
            checked: boolean
            updateComplete: Promise<boolean>
        }>
        await Promise.all(tabs.map((t) => t.updateComplete))
        expect(tabs[0].variant).toBe('bar-horizontal')
        expect(tabs[0].navigationScope).toBe('bar-dom-test')
        expect(el.activeValue).toBe('/home')

        tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        await el.updateComplete
        await Promise.all(tabs.map((t) => t.updateComplete))
        expect(tabs[1].checked).toBe(true)
        expect(tabs[0].checked).toBe(false)
        expect(el.activeValue).toBe('/search')
    })
})
