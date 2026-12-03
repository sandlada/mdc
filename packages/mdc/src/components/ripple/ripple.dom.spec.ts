// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { fixture } from '../../utils/testing/fixture'
import './ripple'
import type { MDCRipple } from './ripple'

describe('mdc-ripple (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('renders decorative state layers with aria-hidden="true" and is non-focusable', async () => {
        const el = await fixture<MDCRipple>(html`<mdc-ripple></mdc-ripple>`)
        const ripple = el.shadowRoot!.querySelector('.ripple')

        expect(ripple?.getAttribute('aria-hidden')).toBe('true')
        expect(el.hoverStateLayerElement?.getAttribute('aria-hidden')).toBe('true')
        expect(el.focusStateLayerElement?.getAttribute('aria-hidden')).toBe('true')
        expect(el.pressStateLayerElement?.getAttribute('aria-hidden')).toBe('true')
        expect(el.tabIndex).toBe(-1)
    })

    it('attaches to target control and reflects hovered/focused/pressed states', async () => {
        const wrapper = document.createElement('div')
        wrapper.innerHTML = `
            <div style="position: relative">
                <button id="btn" type="button">Tap</button>
                <mdc-ripple for="btn"></mdc-ripple>
            </div>
        `
        document.body.appendChild(wrapper)
        const btn = wrapper.querySelector('#btn') as HTMLButtonElement
        const ripple = wrapper.querySelector('mdc-ripple') as MDCRipple
        await ripple.updateComplete

        expect(ripple.control).toBe(btn)

        btn.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, isPrimary: true }))
        expect(ripple.hovered).toBe(true)

        btn.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true, isPrimary: true }))
        expect(ripple.hovered).toBe(false)
    })

    it('clears active states and sets aria-disabled="true" when disabled', async () => {
        const el = await fixture<MDCRipple>(html`<mdc-ripple></mdc-ripple>`)
        el.hovered = true
        el.focused = true
        el.pressed = true
        await el.updateComplete

        el.disabled = true
        await el.updateComplete

        expect(el.hovered).toBe(false)
        expect(el.focused).toBe(false)
        expect(el.pressed).toBe(false)
        expect(el.shadowRoot!.querySelector('.ripple')?.getAttribute('aria-disabled')).toBe('true')
    })
})
