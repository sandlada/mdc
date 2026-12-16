// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture, mockResizeObserver } from '../../utils/testing/fixture'
import './on-this-page'
import './on-this-page-item'
import type { OnThisPage } from './on-this-page'
import type { OnThisPageItem } from './on-this-page-item'
import type { OnThisPageChangeEventDetail } from './on-this-page.interface'

const createRect = (top: number, left = 0, width = 120, height = 32): DOMRect => ({
    x: left,
    y: top,
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    toJSON: () => ({ x: left, y: top, left, top, right: left + width, bottom: top + height, width, height }),
})

const flushMicrotasks = async (): Promise<void> => {
    await new Promise((resolve) => setTimeout(resolve, 0))
}

describe('mdc-on-this-page (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.useRealTimers()
        vi.restoreAllMocks()
    })

    it('renders nav landmark with aria-label, role="list", and aria-current on active item without manual slotchange', async () => {
        const el = await fixture<OnThisPage>(html`
            <mdc-on-this-page caption="Contents" headline="API">
                <mdc-on-this-page-item href="#overview">Overview</mdc-on-this-page-item>
                <mdc-on-this-page-item href="#usage">Usage</mdc-on-this-page-item>
                <mdc-on-this-page-item href="#disabled" soft-disabled>Disabled</mdc-on-this-page-item>
            </mdc-on-this-page>
        `)
        await el.updateComplete
        const items = Array.from(el.querySelectorAll('mdc-on-this-page-item')) as OnThisPageItem[]
        await Promise.all(items.map((i) => i.updateComplete))

        const nav = el.shadowRoot?.querySelector('nav')
        expect(nav).not.toBeNull()
        expect(nav?.getAttribute('aria-label')).toBe('Contents')
        expect(el.shadowRoot?.querySelector('[role="list"]')).not.toBeNull()

        expect(items[0].active).toBe(true)
        expect(items[0].getAttribute('aria-current')).toBe('true')
        expect(items[0].shadowRoot?.querySelector('a')?.getAttribute('aria-current')).toBe('true')
        expect(items[1].getAttribute('aria-current')).toBe('false')
        expect(items[2].shadowRoot?.querySelector('a')?.getAttribute('aria-disabled')).toBe('true')
    })

    it('navigates items with ArrowDown, ArrowUp, Home, End and emits change', async () => {
        const el = await fixture<OnThisPage>(html`
            <mdc-on-this-page>
                <mdc-on-this-page-item href="#one">One</mdc-on-this-page-item>
                <mdc-on-this-page-item href="#two">Two</mdc-on-this-page-item>
                <mdc-on-this-page-item href="#three">Three</mdc-on-this-page-item>
            </mdc-on-this-page>
        `)
        await el.updateComplete
        const items = Array.from(el.querySelectorAll('mdc-on-this-page-item')) as OnThisPageItem[]
        await Promise.all(items.map((i) => i.updateComplete))

        const changes: number[] = []
        el.addEventListener('change', (e: Event) => {
            changes.push((e as CustomEvent<{ index: number }>).detail.index)
        })

        items[0].focus()
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        await el.updateComplete
        expect(el.activeIndex).toBe(1)
        expect(el.activeHref).toBe('#two')
        expect(document.activeElement).toBe(items[1])

        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
        await el.updateComplete
        expect(el.activeIndex).toBe(2)

        // Wraps from last to first
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        await el.updateComplete
        expect(el.activeIndex).toBe(0)

        // ArrowUp wraps from first to last
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
        await el.updateComplete
        expect(el.activeIndex).toBe(2)

        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
        await el.updateComplete
        expect(el.activeIndex).toBe(0)
        expect(changes).toContain(1)
        expect(changes).toContain(2)
        expect(changes).toContain(0)
    })

    it('blocks activation on disabled and soft-disabled items', async () => {
        const el = await fixture<OnThisPage>(html`
            <mdc-on-this-page>
                <mdc-on-this-page-item href="#one">One</mdc-on-this-page-item>
                <mdc-on-this-page-item href="#two" disabled>Two</mdc-on-this-page-item>
                <mdc-on-this-page-item href="#three" soft-disabled>Three</mdc-on-this-page-item>
            </mdc-on-this-page>
        `)
        await el.updateComplete
        const items = Array.from(el.querySelectorAll('mdc-on-this-page-item')) as OnThisPageItem[]
        await Promise.all(items.map((i) => i.updateComplete))

        expect(items[1].shadowRoot?.querySelector('a')?.getAttribute('tabindex')).toBe('-1')
        expect(items[2].shadowRoot?.querySelector('a')?.getAttribute('tabindex')).toBe('0')

        items[1].shadowRoot?.querySelector('a')?.click()
        items[2].shadowRoot?.querySelector('a')?.click()
        await el.updateComplete
        expect(el.activeIndex).toBe(0)

        // Disabled/soft-disabled also block Enter and Space keys
        const anchor1 = items[1].shadowRoot!.querySelector('a')!
        const anchor2 = items[2].shadowRoot!.querySelector('a')!
        const enter1 = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
        const space2 = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
        anchor1.dispatchEvent(enter1)
        anchor2.dispatchEvent(space2)
        expect(enter1.defaultPrevented).toBe(true)
        expect(space2.defaultPrevented).toBe(true)
        expect(el.activeIndex).toBe(0)
    })

    it('supports nested hierarchy levels, targetId resolution, Space activation, bounds, and ripple/focus controls', async () => {
        const el = await fixture<OnThisPage>(html`
            <mdc-on-this-page active-href="#sub%20item">
                <mdc-on-this-page-item target="custom-target" label="Top"></mdc-on-this-page-item>
                <mdc-on-this-page-item href="#sub%20item" level="2">Sub Item</mdc-on-this-page-item>
                <mdc-on-this-page-item href="plain-href" level="3">Plain</mdc-on-this-page-item>
                <mdc-on-this-page-item>Empty</mdc-on-this-page-item>
            </mdc-on-this-page>
        `)
        await el.updateComplete
        const items = Array.from(el.querySelectorAll('mdc-on-this-page-item')) as OnThisPageItem[]
        await Promise.all(items.map((i) => i.updateComplete))

        expect(el.activeIndex).toBe(1)
        expect(el.activeItem).toBe(items[1])
        expect(items[0].targetId).toBe('custom-target')
        expect(items[1].targetId).toBe('sub item')
        expect(items[2].targetId).toBe('plain-href')
        expect(items[3].targetId).toBe('')
        expect(items[1].shadowRoot!.querySelector('a')!.classList.contains('level-2')).toBe(true)
        expect(items[2].shadowRoot!.querySelector('a')!.classList.contains('level-3')).toBe(true)

        expect(items[0].rippleControl).not.toBeNull()
        expect(items[0].focusRingControl).not.toBeNull()
        expect(items[0].getItemBounds()).not.toBeNull()
        expect(items[0].getLabelBounds()).not.toBeNull()

        // Spacebar activates enabled item
        const changes: OnThisPageChangeEventDetail[] = []
        el.addEventListener('change', (e) => {
            changes.push((e as CustomEvent<OnThisPageChangeEventDetail>).detail)
        })
        const anchor0 = items[0].shadowRoot!.querySelector('a')!
        const spaceEvt = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
        anchor0.dispatchEvent(spaceEvt)
        await el.updateComplete
        expect(spaceEvt.defaultPrevented).toBe(true)
        expect(el.activeIndex).toBe(0)
        expect(changes.at(-1)?.userInitiated).toBe(true)

        // Dynamic light-DOM item addition syncs naturally without manual slotchange
        const added = document.createElement('mdc-on-this-page-item') as OnThisPageItem
        added.href = '#added'
        added.textContent = 'Added'
        el.appendChild(added)
        await flushMicrotasks()
        await added.updateComplete
        expect(added.index).toBe(4)

        // Programmatic setActiveIndex & setActiveHref
        el.setActiveIndex(-1)
        el.setActiveIndex(99)
        expect(el.activeIndex).toBe(0)
        el.setActiveIndex(2)
        expect(el.activeIndex).toBe(2)
        el.setActiveHref('custom-target')
        expect(el.activeIndex).toBe(0)
        el.setActiveHref('#non-existent')
        expect(el.activeIndex).toBe(0)
    })

    it('scrolls target into view on click (window and custom scroll-target), updates hash conditionally, and handles indicator bounds', async () => {
        vi.useFakeTimers()
        const pushStateSpy = vi.spyOn(history, 'pushState').mockImplementation(() => {})
        const windowScrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

        const sec1 = document.createElement('section')
        sec1.id = 'sec-1'
        sec1.getBoundingClientRect = () => createRect(200)
        const sec2 = document.createElement('section')
        sec2.id = 'sec-2'
        sec2.getBoundingClientRect = () => createRect(600)
        document.body.append(sec1, sec2)

        const el = await fixture<OnThisPage>(html`
            <mdc-on-this-page scroll-offset="80">
                <mdc-on-this-page-item href="#sec-1">Section 1</mdc-on-this-page-item>
                <mdc-on-this-page-item href="#sec-2">Section 2</mdc-on-this-page-item>
            </mdc-on-this-page>
        `)
        await el.updateComplete
        const items = Array.from(el.querySelectorAll('mdc-on-this-page-item')) as OnThisPageItem[]
        await Promise.all(items.map((i) => i.updateComplete))

        const itemsContainer = el.shadowRoot!.querySelector<HTMLElement>('.items')!
        itemsContainer.getBoundingClientRect = () => createRect(0, 0, 200, 200)
        items[1].getItemBounds = () => createRect(36, 0, 140, 32)

        // Click item 2 with window scrollTarget & updateHash=true
        items[1].shadowRoot!.querySelector('a')!.click()
        await el.updateComplete
        await vi.advanceTimersByTimeAsync(0)
        expect(windowScrollTo).toHaveBeenCalled()
        expect(pushStateSpy).toHaveBeenCalledWith(null, '', '#sec-2')
        expect(el.activeIndex).toBe(1)

        const indicator = el.shadowRoot!.querySelector<HTMLElement>('.indicator')!
        expect(indicator.style.opacity).toBe('1')
        expect(indicator.style.width).toBe('140px')

        // Finish manual scroll timeout & indicator animation timeout
        await vi.advanceTimersByTimeAsync(800)

        // Now use a custom HTMLElement scrollTarget via selector and updateHash=false
        const scroller = document.createElement('div')
        scroller.id = 'custom-scroller'
        const scrollerScrollTo = vi.fn()
        Object.defineProperty(scroller, 'scrollTo', { value: scrollerScrollTo, configurable: true })
        Object.defineProperty(scroller, 'scrollTop', { value: 100, configurable: true, writable: true })
        scroller.getBoundingClientRect = () => createRect(50, 0, 500, 400)
        document.body.appendChild(scroller)

        el.scrollTarget = '#custom-scroller'
        el.updateHash = false
        el.indicatorFit = 'full'
        await el.updateComplete

        pushStateSpy.mockClear()
        items[0].getItemBounds = () => createRect(0, 0, 0, 0)
        items[0].shadowRoot!.querySelector('a')!.click()
        await el.updateComplete
        await vi.advanceTimersByTimeAsync(0)
        expect(scrollerScrollTo).toHaveBeenCalled()
        expect(pushStateSpy).not.toHaveBeenCalled()
        expect(indicator.style.opacity).toBe('0')

        // Cancelable mdc-on-this-page-item-click can prevent default anchor navigation
        el.addEventListener('mdc-on-this-page-item-click', (e) => e.preventDefault(), { once: true })
        items[1].shadowRoot!.querySelector('a')!.click()
        await el.updateComplete
    })

    it('tracks scroll spy positions (top, middle, bottom) and ResizeObserver updates', async () => {
        const ro = mockResizeObserver()

        const scroller = document.createElement('div')
        let currentScrollTop = 0
        Object.defineProperty(scroller, 'scrollTop', { get: () => currentScrollTop, configurable: true })
        Object.defineProperty(scroller, 'clientHeight', { value: 400, configurable: true })
        Object.defineProperty(scroller, 'scrollHeight', { value: 2000, configurable: true })
        scroller.getBoundingClientRect = () => createRect(0, 0, 600, 400)

        const s1 = document.createElement('section')
        s1.id = 's1'
        const s2 = document.createElement('section')
        s2.id = 's2'
        const s3 = document.createElement('section')
        s3.id = 's3'
        scroller.append(s1, s2, s3)
        document.body.appendChild(scroller)

        const el = await fixture<OnThisPage>(html`
            <mdc-on-this-page scroll-offset="50">
                <mdc-on-this-page-item href="#s1">S1</mdc-on-this-page-item>
                <mdc-on-this-page-item href="#s2">S2</mdc-on-this-page-item>
                <mdc-on-this-page-item href="#s3">S3</mdc-on-this-page-item>
            </mdc-on-this-page>
        `)
        el.scrollTarget = scroller
        await el.updateComplete

        // Stub section positions relative to scroller
        s1.getBoundingClientRect = () => createRect(100 - currentScrollTop)
        s2.getBoundingClientRect = () => createRect(500 - currentScrollTop)
        s3.getBoundingClientRect = () => createRect(1000 - currentScrollTop)

        // Trigger scroll to middle (s2 passed reading line: 500 <= 500 + 50)
        currentScrollTop = 500
        scroller.dispatchEvent(new Event('scroll'))
        await new Promise((r) => requestAnimationFrame(r))
        await el.updateComplete
        expect(el.activeIndex).toBe(1)

        // Trigger scroll near bottom -> activates last item (index 2)
        currentScrollTop = 1580
        scroller.dispatchEvent(new Event('scroll'))
        await new Promise((r) => requestAnimationFrame(r))
        await el.updateComplete
        expect(el.activeIndex).toBe(2)

        // Trigger scroll near top -> activates first item (index 0)
        currentScrollTop = 5
        scroller.dispatchEvent(new Event('scroll'))
        await new Promise((r) => requestAnimationFrame(r))
        await el.updateComplete
        expect(el.activeIndex).toBe(0)

        // ResizeObserver recalculates indicator position
        const items = Array.from(el.querySelectorAll('mdc-on-this-page-item')) as OnThisPageItem[]
        const itemsContainer = el.shadowRoot!.querySelector<HTMLElement>('.items')!
        itemsContainer.getBoundingClientRect = () => createRect(0, 0, 200, 200)
        items[0].getItemBounds = () => createRect(10, 0, 100, 28)
        ro.trigger(itemsContainer)
        await flushMicrotasks()
        expect(el.shadowRoot!.querySelector<HTMLElement>('.indicator')!.style.opacity).toBe('1')

        ro.restore()
    })

    it('auto-discovers headings from content-selector and updates naturally when headings change dynamically', async () => {
        const main = document.createElement('main')
        main.innerHTML = `
            <h2>Getting Started</h2>
            <h3>Installation</h3>
            <h4>CLI</h4>
            <h5>Flags</h5>
        `
        document.body.appendChild(main)

        const el = await fixture<OnThisPage>(html`
            <mdc-on-this-page auto-discover content-selector="main"></mdc-on-this-page>
        `)
        await el.updateComplete
        await flushMicrotasks()

        let renderedItems = Array.from(
            el.shadowRoot!.querySelectorAll('mdc-on-this-page-item'),
        ) as OnThisPageItem[]
        expect(renderedItems).toHaveLength(4)
        expect(renderedItems[0].href).toBe('#getting-started')
        expect(renderedItems[0].level).toBe(1)
        expect(renderedItems[1].level).toBe(2)
        expect(renderedItems[2].level).toBe(3)
        expect(renderedItems[3].level).toBe(4)

        // Dynamically append a new heading to main -> MutationObserver updates discovered items
        const h2 = document.createElement('h2')
        h2.textContent = 'Advanced Usage'
        main.appendChild(h2)
        await flushMicrotasks()
        await el.updateComplete

        renderedItems = Array.from(
            el.shadowRoot!.querySelectorAll('mdc-on-this-page-item'),
        ) as OnThisPageItem[]
        expect(renderedItems).toHaveLength(5)
        expect(renderedItems[4].href).toBe('#advanced-usage')
        expect(renderedItems[4].index).toBe(4)
    })
})
