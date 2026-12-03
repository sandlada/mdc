// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './on-this-page'
import './on-this-page-item'
import type { OnThisPage } from './on-this-page'
import type { OnThisPageItem } from './on-this-page-item'

describe('mdc-on-this-page (DOM)', () => {
    it('renders nav landmark with aria-label, role="list", and aria-current on active item', async () => {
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
        el.shadowRoot?.querySelector('slot:not([name])')?.dispatchEvent(new Event('slotchange'))
        await el.updateComplete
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
        el.shadowRoot?.querySelector('slot:not([name])')?.dispatchEvent(new Event('slotchange'))
        await el.updateComplete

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
        el.shadowRoot?.querySelector('slot:not([name])')?.dispatchEvent(new Event('slotchange'))

        expect(items[1].shadowRoot?.querySelector('a')?.getAttribute('tabindex')).toBe('-1')
        expect(items[2].shadowRoot?.querySelector('a')?.getAttribute('tabindex')).toBe('0')

        items[1].shadowRoot?.querySelector('a')?.click()
        items[2].shadowRoot?.querySelector('a')?.click()
        await el.updateComplete
        expect(el.activeIndex).toBe(0)
    })
})
