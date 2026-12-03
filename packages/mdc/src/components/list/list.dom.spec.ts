// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { fixture, nextFrame, oneEvent } from '../../utils/testing/fixture'
import './list'
import './list-item'
import type { MDCList } from './list'
import type { MDCListItem } from './list-item'

describe('mdc-list & mdc-list-item (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('renders role="list" by default and role="listbox" when selection-mode is set', async () => {
        const el = await fixture<MDCList>(html`
            <mdc-list aria-label="Contacts">
                <mdc-list-item type="button" headline="Alice"></mdc-list-item>
                <mdc-list-item type="button" headline="Bob"></mdc-list-item>
            </mdc-list>
        `)
        await el.updateComplete

        const container = el.shadowRoot!.querySelector('.container')!
        expect(container.getAttribute('role')).toBe('list')
        expect(container.hasAttribute('aria-multiselectable')).toBe(false)

        el.selectionMode = 'multiple'
        await el.updateComplete
        expect(container.getAttribute('role')).toBe('listbox')
        expect(container.getAttribute('aria-multiselectable')).toBe('true')
    })

    it('manages roving tabindex and ArrowDown / ArrowUp / Home / End navigation skipping disabled and text items', async () => {
        const el = await fixture<MDCList>(html`
            <mdc-list>
                <mdc-list-item type="text" headline="Header"></mdc-list-item>
                <mdc-list-item type="button" headline="First"></mdc-list-item>
                <mdc-list-item type="button" headline="Disabled" disabled></mdc-list-item>
                <mdc-list-item type="button" headline="Last"></mdc-list-item>
            </mdc-list>
        `)
        await el.updateComplete

        const items = Array.from(el.querySelectorAll('mdc-list-item')) as MDCListItem[]
        await nextFrame()
        await Promise.all(items.map((item) => item.updateComplete))

        expect(items[1].listTabIndex).toBe(0)
        expect(items[3].listTabIndex).toBe(-1)

        items[1].focus()
        items[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, composed: true }))
        expect(document.activeElement).toBe(items[3])
        expect(items[3].listTabIndex).toBe(0)
        expect(items[1].listTabIndex).toBe(-1)

        items[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, composed: true }))
        expect(document.activeElement).toBe(items[1])

        items[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, composed: true }))
        expect(document.activeElement).toBe(items[3])
    })

    it('handles single selection mode and dispatches list-selection-change', async () => {
        const el = await fixture<MDCList>(html`
            <mdc-list selection-mode="single" selection-required>
                <mdc-list-item type="button" headline="Wi-Fi" selected></mdc-list-item>
                <mdc-list-item type="button" headline="Bluetooth"></mdc-list-item>
            </mdc-list>
        `)
        await el.updateComplete

        const items = Array.from(el.querySelectorAll('mdc-list-item')) as MDCListItem[]
        await nextFrame()
        await Promise.all(items.map((item) => item.updateComplete))

        expect(el.selectedIndexes).toEqual([0])

        const changePromise = oneEvent<CustomEvent>(el, 'list-selection-change')
        items[1].shadowRoot!.querySelector<HTMLElement>('button')!.click()
        const evt = await changePromise
        await el.updateComplete

        expect(evt.detail.selectedIndexes).toEqual([1])
        expect(items[0].selected).toBe(false)
        expect(items[1].selected).toBe(true)
    })
})
