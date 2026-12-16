// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture, mockElementAnimate, oneEvent, type MockElementAnimateController } from '../../utils/testing/fixture'
import { BaseFab } from './internal/base-fab'
import './fab'
import type { MDCFab } from './fab'

class TestBaseFab extends BaseFab {}
if (!customElements.get('test-base-fab-harness')) {
    customElements.define('test-base-fab-harness', TestBaseFab)
}

describe('mdc-fab (DOM)', () => {
    let animateController: MockElementAnimateController | null = null

    afterEach(() => {
        animateController?.restore()
        animateController = null
    })

    it('renders with variant, size, and extended attributes', async () => {
        const el = await fixture<MDCFab>(html`<mdc-fab variant="primary" size="large" extended><span>Create</span></mdc-fab>`)
        expect(el.variant).toBe('primary')
        expect(el.size).toBe('large')
        expect(el.extended).toBe(true)
        const button = el.shadowRoot?.querySelector('button')
        expect(button).not.toBeNull()
        expect(button?.classList.contains('primary')).toBe(true)
        expect(button?.classList.contains('large')).toBe(true)
        expect(button?.classList.contains('extended')).toBe(true)
    })

    it('toggles extended expand/collapse and trailing-icon ordering', async () => {
        const el = await fixture<MDCFab>(html`
            <mdc-fab extended>
                <span slot="icon">+</span>
                <span>Create</span>
            </mdc-fab>
        `)
        const button = el.shadowRoot!.querySelector('button')!
        const childrenLeading = Array.from(button.children).map((node) => node.className)
        expect(childrenLeading.indexOf('icon')).toBeLessThan(childrenLeading.indexOf('label'))

        el.trailingIcon = true
        await el.updateComplete
        const childrenTrailing = Array.from(button.children).map((node) => node.className)
        expect(childrenTrailing.indexOf('icon')).toBeGreaterThan(childrenTrailing.indexOf('label'))

        el.extended = false
        await el.updateComplete
        expect(button.classList.contains('extended')).toBe(false)
    })

    it('updates has-icon and has-label classes naturally when slotted elements are added or removed', async () => {
        const el = await fixture<MDCFab>(html`<mdc-fab></mdc-fab>`)
        const button = el.shadowRoot!.querySelector('button')!

        expect(button.classList.contains('has-icon')).toBe(false)
        expect(button.classList.contains('has-label')).toBe(false)

        const icon = document.createElement('span')
        icon.slot = 'icon'
        icon.textContent = 'add'
        const label = document.createElement('span')
        label.textContent = 'Add'
        el.append(icon, label)

        await new Promise((resolve) => setTimeout(resolve, 0))
        await el.updateComplete
        expect(button.classList.contains('has-icon')).toBe(true)
        expect(button.classList.contains('has-label')).toBe(true)

        icon.remove()
        label.remove()
        await new Promise((resolve) => setTimeout(resolve, 0))
        await el.updateComplete
        expect(button.classList.contains('has-icon')).toBe(false)
        expect(button.classList.contains('has-label')).toBe(false)
    })

    it('delegates focus() and blur() to the inner button', async () => {
        const el = await fixture<MDCFab>(html`<mdc-fab aria-label="Add"></mdc-fab>`)
        const button = el.shadowRoot!.querySelector('button')!

        el.focus()
        expect(el.shadowRoot!.activeElement).toBe(button)

        el.blur()
        expect(el.shadowRoot!.activeElement).toBeNull()
    })

    it('delegates aria-label, aria-haspopup, and aria-expanded and toggles icon aria-hidden', async () => {
        const el = await fixture<MDCFab>(html`
            <mdc-fab aria-label="Compose" aria-haspopup="menu" aria-expanded="false"></mdc-fab>
        `)
        const button = el.shadowRoot!.querySelector('button')!
        const iconWrapper = el.shadowRoot!.querySelector('.icon')!
        expect(button.getAttribute('aria-label')).toBe('Compose')
        expect(button.getAttribute('aria-haspopup')).toBe('menu')
        expect(button.getAttribute('aria-expanded')).toBe('false')
        expect(iconWrapper.getAttribute('aria-hidden')).toBe('false')

        const unlabeled = await fixture<MDCFab>(html`<mdc-fab></mdc-fab>`)
        expect(unlabeled.shadowRoot!.querySelector('.icon')!.getAttribute('aria-hidden')).toBe('true')
    })

    it('dispatches click event when inner button or host is activated', async () => {
        const el = await fixture<MDCFab>(html`<mdc-fab aria-label="Add"></mdc-fab>`)
        const onClick = vi.fn()
        el.addEventListener('click', onClick)

        el.shadowRoot!.querySelector('button')!.click()
        expect(onClick).toHaveBeenCalledTimes(1)

        el.click()
        expect(onClick).toHaveBeenCalledTimes(2)
    })

    it('supports show(), close(), and open property lifecycle with animations', async () => {
        animateController = mockElementAnimate()
        const el = await fixture<MDCFab>(html`<mdc-fab aria-label="Add"></mdc-fab>`)

        const openSpy = vi.fn()
        const openedSpy = vi.fn()
        const closeSpy = vi.fn()
        const closedSpy = vi.fn()
        el.addEventListener('open', openSpy)
        el.addEventListener('opened', openedSpy)
        el.addEventListener('close', closeSpy)
        el.addEventListener('closed', closedSpy)

        const openedPromise = oneEvent(el, 'opened')
        el.open = true
        await Promise.resolve()
        await el.updateComplete
        animateController.finishAll()
        await openedPromise

        expect(el.open).toBe(true)
        expect(el.hasAttribute('show')).toBe(true)
        expect(openSpy).toHaveBeenCalledTimes(1)
        expect(openedSpy).toHaveBeenCalledTimes(1)

        // Setting open to same value is a no-op
        el.open = true
        await el.updateComplete
        expect(openSpy).toHaveBeenCalledTimes(1)

        const closedPromise = oneEvent(el, 'closed')
        el.open = false
        await Promise.resolve()
        await el.updateComplete
        animateController.finishAll()
        await closedPromise

        expect(el.open).toBe(false)
        expect(el.hasAttribute('show')).toBe(false)
        expect(closeSpy).toHaveBeenCalledTimes(1)
        expect(closedSpy).toHaveBeenCalledTimes(1)
    })

    it('respects cancelable open and close events', async () => {
        animateController = mockElementAnimate()
        const el = await fixture<MDCFab>(html`<mdc-fab aria-label="Add"></mdc-fab>`)
        const openedSpy = vi.fn()
        const closedSpy = vi.fn()
        el.addEventListener('opened', openedSpy)
        el.addEventListener('closed', closedSpy)

        el.addEventListener('open', (e) => e.preventDefault(), { once: true })
        await el.show()
        expect(el.open).toBe(false)
        expect(el.hasAttribute('show')).toBe(false)
        expect(openedSpy).not.toHaveBeenCalled()

        const showPromise = el.show()
        await Promise.resolve()
        await el.updateComplete
        animateController.finishAll()
        await showPromise
        expect(el.open).toBe(true)

        el.addEventListener('close', (e) => e.preventDefault(), { once: true })
        await el.close()
        expect(el.open).toBe(true)
        expect(el.hasAttribute('show')).toBe(true)
        expect(closedSpy).not.toHaveBeenCalled()
    })

    it('aborts in-flight animation when close() interrupts show()', async () => {
        animateController = mockElementAnimate()
        const el = await fixture<MDCFab>(html`<mdc-fab aria-label="Add"></mdc-fab>`)
        const openedSpy = vi.fn()
        const closedSpy = vi.fn()
        el.addEventListener('opened', openedSpy)
        el.addEventListener('closed', closedSpy)

        const showPromise = el.show()
        await Promise.resolve()
        await el.updateComplete
        expect(animateController.animations.length).toBe(1)

        const closePromise = el.close()
        await Promise.resolve()
        await el.updateComplete
        animateController.finishAll()
        await Promise.all([showPromise, closePromise])

        expect(openedSpy).not.toHaveBeenCalled()
        expect(closedSpy).toHaveBeenCalledTimes(1)
        expect(el.open).toBe(false)
        expect(el.hasAttribute('show')).toBe(false)
    })

    it('handles disconnected close() and show() queued prior to connection', async () => {
        animateController = mockElementAnimate()
        const el = document.createElement('mdc-fab') as MDCFab
        el.setAttribute('aria-label', 'Queued')

        const openedSpy = vi.fn()
        el.addEventListener('opened', openedSpy)

        // Calling close() while disconnected resets open without emitting events
        await el.close()
        expect(el.open).toBe(false)

        // Calling show() before connected waits for connectedCallback
        const showPromise = el.show()
        document.body.appendChild(el)
        await el.updateComplete
        await Promise.resolve()
        animateController.finishAll()
        await showPromise

        expect(el.open).toBe(true)
        expect(openedSpy).toHaveBeenCalledTimes(1)

        // Disconnecting mid-close invalidates the in-flight generation and skips closed
        const closedSpy = vi.fn()
        el.addEventListener('closed', closedSpy)
        const closePromise = el.close()
        el.remove()
        await closePromise
        expect(closedSpy).not.toHaveBeenCalled()
        expect(el.open).toBe(true)

        // Calling close() while already disconnected resets open without emitting events
        await el.close()
        expect(el.open).toBe(false)
        expect(closedSpy).not.toHaveBeenCalled()
    })

    it('aborts in-flight close() when show() interrupts it and handles disconnect before updateComplete', async () => {
        animateController = mockElementAnimate()
        const el = await fixture<MDCFab>(html`<mdc-fab aria-label="Add"></mdc-fab>`)
        const openedSpy = vi.fn()
        const closedSpy = vi.fn()
        el.addEventListener('opened', openedSpy)
        el.addEventListener('closed', closedSpy)

        const initialShow = el.show()
        await Promise.resolve()
        await el.updateComplete
        animateController.finishAll()
        await initialShow

        const closePromise = el.close()
        await Promise.resolve()
        await el.updateComplete

        const showPromise = el.show()
        await Promise.resolve()
        await el.updateComplete
        animateController.finishAll()
        await Promise.all([closePromise, showPromise])

        expect(closedSpy).not.toHaveBeenCalled()
        expect(openedSpy).toHaveBeenCalledTimes(2)
        expect(el.open).toBe(true)

        // Disconnecting before updateComplete resolves cancels show() early
        const pendingShow = el.show()
        el.remove()
        await pendingShow
        expect(openedSpy).toHaveBeenCalledTimes(2)
    })

    it('renders BaseFab button directly with and without aria attributes', async () => {
        const plain = await fixture<TestBaseFab>(html`<test-base-fab-harness></test-base-fab-harness>`)
        const plainBtn = plain.shadowRoot!.querySelector('button')!
        expect(plainBtn.hasAttribute('aria-label')).toBe(false)
        expect(plainBtn.hasAttribute('aria-haspopup')).toBe(false)
        expect(plainBtn.hasAttribute('aria-expanded')).toBe(false)

        const labeled = await fixture<TestBaseFab>(html`
            <test-base-fab-harness aria-label="Create" aria-haspopup="menu" aria-expanded="true"></test-base-fab-harness>
        `)
        const labeledBtn = labeled.shadowRoot!.querySelector('button')!
        expect(labeledBtn.getAttribute('aria-label')).toBe('Create')
        expect(labeledBtn.getAttribute('aria-haspopup')).toBe('menu')
        expect(labeledBtn.getAttribute('aria-expanded')).toBe('true')
    })
})
