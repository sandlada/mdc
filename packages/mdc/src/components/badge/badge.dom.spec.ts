// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { fixture, oneEvent } from '../../utils/testing/fixture'
import './badge'
import type { MDCBadge } from './badge'

describe('mdc-badge (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('renders small dot badge by default and is non-focusable', async () => {
        const el = await fixture<MDCBadge>(html`<mdc-badge></mdc-badge>`)

        expect(el.size).toBe('small')
        expect(el.effectiveSize).toBe('small')
        expect(el.hasLabel).toBe(false)
        expect(el.tabIndex).toBe(-1)
        expect(el.shadowRoot!.querySelector('.container')?.classList.contains('small')).toBe(true)
        expect(el.shadowRoot!.querySelector('.label')?.textContent).toBe('')
    })

    it('renders large badge with numeric value, max overflow, and explicit label', async () => {
        const el = await fixture<MDCBadge>(html`<mdc-badge size="large" value="120" max="99"></mdc-badge>`)

        expect(el.hasLabel).toBe(true)
        expect(el.isOverflow).toBe(true)
        expect(el.shadowRoot!.querySelector('.label')?.textContent).toBe('99+')

        el.label = 'NEW'
        await el.updateComplete
        expect(el.isOverflow).toBe(false)
        expect(el.shadowRoot!.querySelector('.label')?.textContent).toBe('NEW')
    })

    it('dispatches change, size-change, overflow-change, and auto-size events', async () => {
        const el = await fixture<MDCBadge>(html`<mdc-badge size="large" value="5" max="10" auto-size-on-zero></mdc-badge>`)

        const changePromise = oneEvent<CustomEvent>(el, 'change')
        const autoSizePromise = oneEvent<CustomEvent>(el, 'auto-size')
        el.value = 0
        const changeEvent = await changePromise
        const autoSizeEvent = await autoSizePromise
        await el.updateComplete

        expect(changeEvent.detail.value).toBe(0)
        expect(autoSizeEvent.detail.effectiveSize).toBe('small')
        expect(autoSizeEvent.detail.isZero).toBe(true)
        expect(el.effectiveSize).toBe('small')

        const overflowPromise = oneEvent<CustomEvent>(el, 'overflow-change')
        el.value = 25
        const overflowEvent = await overflowPromise
        expect(overflowEvent.detail.isOverflow).toBe(true)
        expect(overflowEvent.detail.displayText).toBe('10+')
    })

    it('supports ARIA label attributes on host', async () => {
        const el = await fixture<MDCBadge>(html`<mdc-badge size="large" value="3" aria-label="3 unread notifications"></mdc-badge>`)
        expect(el.getAttribute('aria-label')).toBe('3 unread notifications')
    })
})
