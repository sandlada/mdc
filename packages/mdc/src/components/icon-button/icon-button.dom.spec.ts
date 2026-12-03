// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture, type LitElementLike } from '../../utils/testing/fixture'
import './icon-button'
import './toggle-icon-button'
import type { MDCIconButton } from './icon-button'
import type { MDCToggleIconButton } from './toggle-icon-button'

describe('mdc-icon-button (DOM)', () => {
    it('triggers click when enabled and blocks when disabled', async () => {
        const el = await fixture<MDCIconButton>(html`<mdc-icon-button></mdc-icon-button>`)
        const onClick = vi.fn()
        el.addEventListener('click', onClick)

        const button = el.shadowRoot?.querySelector('button')
        button?.click()
        expect(onClick).toHaveBeenCalledTimes(1)

        el.disabled = true
        await el.updateComplete
        button?.click()
        expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('blocks click when soft-disabled and exposes aria-disabled="true"', async () => {
        const el = await fixture<MDCIconButton>(html`<mdc-icon-button soft-disabled></mdc-icon-button>`)
        const onClick = vi.fn()
        el.addEventListener('click', onClick)

        const button = el.shadowRoot!.querySelector('button')!
        expect(button.disabled).toBe(false)
        expect(button.getAttribute('aria-disabled')).toBe('true')

        button.click()
        expect(onClick).not.toHaveBeenCalled()
    })

    it('delegates focus() and blur() to the inner button', async () => {
        const el = await fixture<MDCIconButton>(html`<mdc-icon-button></mdc-icon-button>`)
        const button = el.shadowRoot!.querySelector('button')!

        el.focus()
        expect(el.shadowRoot!.activeElement).toBe(button)

        el.blur()
        expect(el.shadowRoot!.activeElement).toBeNull()
    })

    it('delegates aria-label, aria-haspopup, and aria-expanded to inner button', async () => {
        const el = await fixture<MDCIconButton>(html`
            <mdc-icon-button aria-label="Settings" aria-haspopup="dialog" aria-expanded="false"></mdc-icon-button>
        `)
        const button = el.shadowRoot!.querySelector('button')!
        expect(button.getAttribute('aria-label')).toBe('Settings')
        expect(button.getAttribute('aria-haspopup')).toBe('dialog')
        expect(button.getAttribute('aria-expanded')).toBe('false')
    })

    describe('mdc-toggle-icon-button', () => {
        it('sets role, aria-checked, aria-required, and aria-disabled', async () => {
            const el = await fixture<MDCToggleIconButton>(html`
                <mdc-toggle-icon-button aria-label="Favorite" required></mdc-toggle-icon-button>
            `)
            const button = el.shadowRoot!.querySelector('button')!
            expect(button.getAttribute('role')).toBe('checkbox')
            expect(button.getAttribute('aria-checked')).toBe('false')
            expect(button.getAttribute('aria-required')).toBe('true')
            expect(button.getAttribute('aria-disabled')).toBe('false')
            expect(button.getAttribute('aria-label')).toBe('Favorite')

            el.checked = true
            el.softDisabled = true
            await el.updateComplete
            expect(button.getAttribute('aria-checked')).toBe('true')
            expect(button.getAttribute('aria-disabled')).toBe('true')
        })

        it('toggles checked state on click and respects disabled', async () => {
            const el = await fixture<MDCToggleIconButton>(html`<mdc-toggle-icon-button></mdc-toggle-icon-button>`)
            el.click()
            await el.updateComplete
            expect(el.checked).toBe(true)

            el.disabled = true
            await el.updateComplete
            el.click()
            await el.updateComplete
            expect(el.checked).toBe(true)
        })

        it('navigates and selects type="radio" with Arrow keys skipping disabled', async () => {
            const group = await fixture<LitElementLike>(html`
                <div>
                    <mdc-toggle-icon-button type="radio" name="icon-grp" value="1" checked></mdc-toggle-icon-button>
                    <mdc-toggle-icon-button type="radio" name="icon-grp" value="2" disabled></mdc-toggle-icon-button>
                    <mdc-toggle-icon-button type="radio" name="icon-grp" value="3"></mdc-toggle-icon-button>
                </div>
            `)
            const items = Array.from(group.querySelectorAll('mdc-toggle-icon-button')) as MDCToggleIconButton[]
            await Promise.all(items.map((item) => item.updateComplete))

            items[0].focus()
            items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, composed: true }))
            await Promise.all(items.map((item) => item.updateComplete))

            expect(items[2].checked).toBe(true)
            expect(items[0].checked).toBe(false)
        })
    })
})
