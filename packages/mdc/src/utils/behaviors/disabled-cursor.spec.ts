// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { LitElement, css, html } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { describe, expect, it, vi } from 'vitest'
import { fixture } from '../testing/fixture'
import { DisabledCursorStyles, mixinDisabledCursor } from './disabled-cursor'

@customElement('test-disabled-cursor-el')
class TestDisabledCursorEl extends mixinDisabledCursor(LitElement) {
    static override styles = [
        css`
            :host {
                display: inline-flex;
                cursor: pointer;
            }
            :host([disabled]) {
                cursor: default;
                pointer-events: none;
            }
            .inner {
                cursor: inherit;
            }
        `,
        DisabledCursorStyles,
    ]

    @property({ type: Boolean, reflect: true })
    public disabled = false

    protected override render() {
        return html`<button class="inner" ?disabled=${this.disabled}>Click</button>`
    }
}

describe('mixinDisabledCursor', () => {
    it('defaults disabledCursor to false and reflects disabled-cursor attribute', async () => {
        const el = await fixture<TestDisabledCursorEl>(html`<test-disabled-cursor-el></test-disabled-cursor-el>`)

        expect(el.disabledCursor).toBe(false)
        expect(el.hasAttribute('disabled-cursor')).toBe(false)
        expect(getComputedStyle(el).cursor).toBe('pointer')

        el.disabledCursor = true
        await el.updateComplete
        expect(el.hasAttribute('disabled-cursor')).toBe(true)
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
        expect(getComputedStyle(el.shadowRoot!.querySelector('.inner')!).cursor).toBe('not-allowed')

        el.disabledCursor = false
        await el.updateComplete
        expect(el.hasAttribute('disabled-cursor')).toBe(false)
        expect(getComputedStyle(el).cursor).toBe('pointer')
    })

    it('does not disable click or set disabled/aria-disabled when disabledCursor is true', async () => {
        const el = await fixture<TestDisabledCursorEl>(html`<test-disabled-cursor-el disabled-cursor></test-disabled-cursor-el>`)
        const onClick = vi.fn()
        el.addEventListener('click', onClick)

        expect(el.disabled).toBe(false)
        expect(el.hasAttribute('aria-disabled')).toBe(false)

        el.shadowRoot!.querySelector('button')!.click()
        expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('keeps pointer-events: auto and cursor: not-allowed on host when both disabled and disabled-cursor are set', async () => {
        const el = await fixture<TestDisabledCursorEl>(html`<test-disabled-cursor-el disabled disabled-cursor></test-disabled-cursor-el>`)

        expect(getComputedStyle(el).pointerEvents).toBe('auto')
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
    })
})
