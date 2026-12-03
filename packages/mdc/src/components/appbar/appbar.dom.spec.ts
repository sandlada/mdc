// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { fixture, oneEvent } from '../../utils/testing/fixture'
import './appbar'
import type { MDCAppBar } from './appbar'

describe('mdc-appbar (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('renders header landmark with headline, subtitle, and leading/trailing slots', async () => {
        const el = await fixture<MDCAppBar>(html`
            <mdc-appbar variant="medium-flexible" headline="Inbox" subtitle="12 unread">
                <button slot="leading" aria-label="Back">Back</button>
                <button slot="trailing" aria-label="Search">Search</button>
            </mdc-appbar>
        `)
        await el.updateComplete

        const header = el.shadowRoot!.querySelector('header')!
        expect(header).not.toBeNull()
        expect(header.classList.contains('medium-flexible')).toBe(true)
        expect(el.shadowRoot!.querySelector('.headline')?.textContent?.trim()).toBe('Inbox')
        expect(el.shadowRoot!.querySelector('.subtitle')?.textContent?.trim()).toBe('12 unread')

        const collapsedTitle = el.shadowRoot!.querySelector('.collapsed-title')!
        expect(collapsedTitle.getAttribute('aria-hidden')).toBe('true')
    })

    it('toggles collapsed state and updates collapsed-title aria-hidden on scroll', async () => {
        let mockScrollTop = 0
        const scroller = document.createElement('div')
        Object.defineProperty(scroller, 'scrollTop', {
            get: () => mockScrollTop,
            configurable: true,
        })

        const el = await fixture<MDCAppBar>(html`
            <mdc-appbar variant="large-flexible" scroll-behavior="collapse" headline="Notes"></mdc-appbar>
        `)
        el.scrollTarget = scroller
        await el.updateComplete

        const stateChangePromise = oneEvent<CustomEvent>(el, 'scroll-state-change')
        mockScrollTop = 120
        scroller.dispatchEvent(new Event('scroll'))
        const evt = await stateChangePromise
        await el.updateComplete

        expect(evt.detail.collapsed).toBe(true)
        expect(el.collapsed).toBe(true)
        expect(el.shadowRoot!.querySelector('.collapsed-title')?.getAttribute('aria-hidden')).toBe('false')
    })

    it('renders search variant with default search bar and dispatches search-click', async () => {
        const el = await fixture<MDCAppBar>(html`
            <mdc-appbar variant="search" headline="Search mail"></mdc-appbar>
        `)
        await el.updateComplete

        const searchBar = el.shadowRoot!.querySelector('.default-search-bar')
        expect(searchBar).not.toBeNull()

        const clickPromise = oneEvent<CustomEvent>(el, 'search-click')
        const container = el.shadowRoot!.querySelector<HTMLElement>('.search-container')!
        container.click()
        const evt = await clickPromise
        expect(evt.detail.target).toBe(container)
    })
})
