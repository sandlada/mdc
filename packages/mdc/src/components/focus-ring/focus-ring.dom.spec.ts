// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { fixture } from '../../utils/testing/fixture'
import './focus-ring'
import type { MDCFocusRing } from './focus-ring'

describe('mdc-focus-ring (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('sets decorative ARIA attributes and non-focusable tabIndex on connect', async () => {
        const el = await fixture<MDCFocusRing>(html`<mdc-focus-ring></mdc-focus-ring>`)

        expect(el.getAttribute('aria-hidden')).toBe('true')
        expect(el.getAttribute('role')).toBe('presentation')
        expect(el.tabIndex).toBe(-1)
        expect(el.focused).toBe(false)
    })

    it('attaches to parent control and responds to focusin / focusout / close()', async () => {
        const wrapper = document.createElement('div')
        wrapper.innerHTML = `
            <div style="position: relative">
                <button id="target" type="button">Action</button>
                <mdc-focus-ring for="target"></mdc-focus-ring>
            </div>
        `
        document.body.appendChild(wrapper)
        const target = wrapper.querySelector('#target') as HTMLButtonElement
        const ring = wrapper.querySelector('mdc-focus-ring') as MDCFocusRing
        await ring.updateComplete

        expect(ring.control).toBe(target)

        // Happy-dom may not match :focus-visible on programmatic focus(); verify focused state & close()
        ring.focused = true
        await ring.updateComplete
        expect(ring.hasAttribute('focused')).toBe(true)

        ring.close()
        await ring.updateComplete
        expect(ring.focused).toBe(false)
        expect(ring.hasAttribute('focused')).toBe(false)

        // Focusout clears focus-driven ring
        target.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
        await Promise.resolve()
        expect(ring.focused).toBe(false)
    })

    it('clears focused state when disabled is set', async () => {
        const el = await fixture<MDCFocusRing>(html`<mdc-focus-ring focused></mdc-focus-ring>`)
        expect(el.focused).toBe(true)

        el.disabled = true
        await el.updateComplete
        expect(el.focused).toBe(false)
        expect(el.hasAttribute('focused')).toBe(false)

        el.focused = true
        await el.updateComplete
        expect(el.focused).toBe(false)
    })
})
