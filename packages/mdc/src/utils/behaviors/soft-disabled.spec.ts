// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { LitElement, html } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { describe, expect, it } from 'vitest'
import { fixture } from '../testing/fixture'
import { mixinSoftDisabled } from './soft-disabled'

@customElement('test-soft-disabled-el')
class TestSoftDisabledEl extends mixinSoftDisabled(LitElement) {
    @property({ type: Boolean, reflect: true })
    public disabled = false

    protected override render() {
        return html`<button>Item</button>`
    }
}

describe('mixinSoftDisabled', () => {
    it('defaults softDisabled to false and reflects soft-disabled attribute', async () => {
        const el = await fixture<TestSoftDisabledEl>(html`<test-soft-disabled-el></test-soft-disabled-el>`)

        expect(el.softDisabled).toBe(false)
        expect(el.hasAttribute('soft-disabled')).toBe(false)
        expect(el.isDisabledOrSoftDisabled).toBe(false)

        el.softDisabled = true
        await el.updateComplete
        expect(el.hasAttribute('soft-disabled')).toBe(true)
        expect(el.isDisabledOrSoftDisabled).toBe(true)
        expect(el.disabled).toBe(false)
    })

    it('reports isDisabledOrSoftDisabled true when either disabled or softDisabled is true', async () => {
        const el = await fixture<TestSoftDisabledEl>(html`<test-soft-disabled-el disabled></test-soft-disabled-el>`)
        expect(el.isDisabledOrSoftDisabled).toBe(true)

        el.disabled = false
        el.softDisabled = true
        await el.updateComplete
        expect(el.isDisabledOrSoftDisabled).toBe(true)
    })

    it('blocks click events in capture phase when softDisabled is true', async () => {
        const el = await fixture<TestSoftDisabledEl>(html`<test-soft-disabled-el soft-disabled></test-soft-disabled-el>`)
        let clicked = false
        el.addEventListener('click', () => {
            clicked = true
        })

        el.shadowRoot!.querySelector('button')!.click()
        expect(clicked).toBe(false)
    })

    it('cleans up click listeners on disconnect and re-attaches on reconnect', async () => {
        const el = await fixture<TestSoftDisabledEl>(html`<test-soft-disabled-el soft-disabled></test-soft-disabled-el>`)
        let clicked = 0
        el.addEventListener('click', () => {
            clicked++
        })

        el.remove()
        // Disconnected: AbortController aborted, so host listener no longer intercepts
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
        expect(clicked).toBe(1)

        // Reconnect: new AbortController re-attaches listeners
        document.body.appendChild(el)
        el.shadowRoot!.querySelector('button')!.click()
        expect(clicked).toBe(1)
        el.remove()
    })
})
