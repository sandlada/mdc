// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './draggable-modal'
import type { MDCDraggableModal } from './draggable-modal'

describe('mdc-draggable-modal (DOM)', () => {
    it('drags when initiated from [data-drag-handle] and ignores non-handle mousedown', async () => {
        const el = await fixture<MDCDraggableModal>(html`
            <mdc-draggable-modal position="fixed">
                <div data-drag-handle id="handle">Drag here</div>
                <div id="body">Body</div>
            </mdc-draggable-modal>
        `)
        await el.updateComplete

        const container = el.shadowRoot?.querySelector<HTMLElement>('.draggable-container')!
        const body = el.querySelector<HTMLElement>('#body')!
        const handle = el.querySelector<HTMLElement>('#handle')!

        // Non-handle mousedown does not start drag
        body.dispatchEvent(new MouseEvent('mousedown', { clientX: 10, clientY: 10, bubbles: true, composed: true }))
        await el.updateComplete
        expect(container.style.cursor).toBe('default')

        // Handle mousedown starts drag
        handle.dispatchEvent(new MouseEvent('mousedown', { clientX: 10, clientY: 10, bubbles: true, composed: true }))
        await el.updateComplete
        expect(container.style.cursor).toBe('grabbing')

        window.dispatchEvent(new MouseEvent('mousemove', { clientX: 60, clientY: 40, bubbles: true }))
        await el.updateComplete
        expect(container.style.left).toBe('50px')
        expect(container.style.top).toBe('30px')

        window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
        await el.updateComplete
        expect(container.style.cursor).toBe('default')
    })

    it('reflects position and boundary-protection attributes', async () => {
        const el = await fixture<MDCDraggableModal>(html`
            <mdc-draggable-modal position="absolute" boundary-protection>
                <div data-drag-handle>Handle</div>
            </mdc-draggable-modal>
        `)
        await el.updateComplete

        const container = el.shadowRoot?.querySelector<HTMLElement>('.draggable-container')!
        expect(el.getAttribute('position')).toBe('absolute')
        expect(el.hasAttribute('boundary-protection')).toBe(true)
        expect(container.style.position).toBe('absolute')
    })

    it('cleans up window drag listeners when disconnected mid-drag', async () => {
        const el = await fixture<MDCDraggableModal>(html`
            <mdc-draggable-modal position="fixed">
                <div data-drag-handle id="handle">Drag here</div>
            </mdc-draggable-modal>
        `)
        await el.updateComplete

        const handle = el.querySelector<HTMLElement>('#handle')!
        handle.dispatchEvent(new MouseEvent('mousedown', { clientX: 10, clientY: 10, bubbles: true, composed: true }))
        await el.updateComplete

        const container = el.shadowRoot?.querySelector<HTMLElement>('.draggable-container')!
        expect(container.style.cursor).toBe('grabbing')

        el.remove()
        window.dispatchEvent(new MouseEvent('mousemove', { clientX: 80, clientY: 90, bubbles: true }))
        expect(container.style.left).toBe('0px')
        expect(container.style.top).toBe('0px')
    })
})
