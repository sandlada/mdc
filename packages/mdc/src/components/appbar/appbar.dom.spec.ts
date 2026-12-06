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

    it('hides with enter-always on downward scroll and reveals on upward scroll', async () => {
        let mockScrollTop = 0
        const scroller = document.createElement('div')
        Object.defineProperty(scroller, 'scrollTop', {
            get: () => mockScrollTop,
            configurable: true,
        })

        const el = await fixture<MDCAppBar>(html`
            <mdc-appbar
                headline="Enter always"
                scroll-behavior="enter-always"
                .scrollTarget=${scroller}
            ></mdc-appbar>
        `)
        await el.updateComplete
        const container = el.shadowRoot!.querySelector('header')!

        mockScrollTop = 20
        const hiddenEvent = oneEvent<CustomEvent>(el, 'scroll-state-change')
        scroller.dispatchEvent(new Event('scroll'))
        await hiddenEvent
        await el.updateComplete

        expect(el.scrollHidden).toBe(true)
        expect(container.classList.contains('hidden')).toBe(true)
        expect(container.hasAttribute('inert')).toBe(true)

        mockScrollTop = 10
        const visibleEvent = oneEvent<CustomEvent>(el, 'scroll-state-change')
        scroller.dispatchEvent(new Event('scroll'))
        const event = await visibleEvent
        await el.updateComplete

        expect(event.detail.direction).toBe('up')
        expect(el.scrollHidden).toBe(false)
        expect(container.classList.contains('hidden')).toBe(false)
        expect(container.hasAttribute('inert')).toBe(false)
    })

    it('combines enter-always with elevate-on-scroll and can disable elevation', async () => {
        let mockScrollTop = 0
        const scroller = document.createElement('div')
        Object.defineProperty(scroller, 'scrollTop', {
            get: () => mockScrollTop,
            configurable: true,
        })

        const elevated = await fixture<MDCAppBar>(html`
            <mdc-appbar
                headline="Elevated"
                scroll-behavior="enter-always"
                .scrollTarget=${scroller}
            ></mdc-appbar>
        `)
        await elevated.updateComplete
        mockScrollTop = 1
        scroller.dispatchEvent(new Event('scroll'))
        await elevated.updateComplete
        expect(elevated.shadowRoot!.querySelector('header')!.classList.contains('elevated')).toBe(true)

        const flat = await fixture<MDCAppBar>(html`
            <mdc-appbar
                headline="Flat"
                scroll-behavior="enter-always"
                elevate-on-scroll="false"
                .scrollTarget=${scroller}
            ></mdc-appbar>
        `)
        await flat.updateComplete
        mockScrollTop = 2
        scroller.dispatchEvent(new Event('scroll'))
        await flat.updateComplete
        expect(flat.scrolled).toBe(true)
        expect(flat.shadowRoot!.querySelector('header')!.classList.contains('elevated')).toBe(false)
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

    it('accumulates small incremental scroll deltas in enter-always mode', async () => {
        let mockScrollTop = 0
        const scroller = document.createElement('div')
        Object.defineProperty(scroller, 'scrollTop', {
            get: () => mockScrollTop,
            configurable: true,
        })

        const el = await fixture<MDCAppBar>(html`
            <mdc-appbar
                headline="Smooth scroll"
                scroll-behavior="enter-always"
                .scrollTarget=${scroller}
            ></mdc-appbar>
        `)
        await el.updateComplete

        // Small 2px increments should accumulate across events and hide once > 4px
        for (const top of [2, 4, 6]) {
            mockScrollTop = top
            scroller.dispatchEvent(new Event('scroll'))
        }
        await el.updateComplete
        expect(el.scrollHidden).toBe(true)

        // Small 2px upward increments should accumulate and reveal once < -4px
        for (const top of [10, 8, 6, 4]) {
            mockScrollTop = top
            scroller.dispatchEvent(new Event('scroll'))
        }
        await el.updateComplete
        expect(el.scrollHidden).toBe(false)
    })
})
