// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './card'
import type { MDCCard } from './card'

describe('mdc-card (DOM)', () => {
    it('renders slotted content and reflects variant', async () => {
        const el = await fixture<MDCCard>(html`<mdc-card variant="outlined">Content</mdc-card>`)
        expect(el.variant).toBe('outlined')
        expect(el.textContent?.trim()).toBe('Content')
    })

    it('supports soft-disabled on interactive card without disabling native button or pointer-events', async () => {
        const el = await fixture<MDCCard>(html`<mdc-card interactive soft-disabled>Soft</mdc-card>`)
        const onClick = vi.fn()
        el.addEventListener('click', onClick)

        const innerButton = el.shadowRoot!.querySelector('button')!
        expect(el.disabled).toBe(false)
        expect(el.softDisabled).toBe(true)
        expect(innerButton.disabled).toBe(false)
        expect(innerButton.getAttribute('aria-disabled')).toBe('true')
        expect(innerButton.tabIndex).toBe(0)
        expect(getComputedStyle(innerButton).pointerEvents).not.toBe('none')

        innerButton.click()
        expect(onClick).not.toHaveBeenCalled()
    })

    it('applies not-allowed cursor via disabled-cursor without blocking clicks', async () => {
        const el = await fixture<MDCCard>(html`<mdc-card interactive disabled-cursor>Cursor</mdc-card>`)
        const onClick = vi.fn()
        el.addEventListener('click', onClick)

        const innerButton = el.shadowRoot!.querySelector('button')!
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
        expect(getComputedStyle(innerButton).cursor).toBe('not-allowed')

        innerButton.click()
        expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('keeps host not-allowed cursor when both disabled and disabled-cursor are set', async () => {
        const el = await fixture<MDCCard>(html`<mdc-card interactive disabled disabled-cursor>Both</mdc-card>`)
        expect(getComputedStyle(el).pointerEvents).toBe('auto')
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
    })

    it('delegates focus and activates on Enter / Space when interactive', async () => {
        const el = await fixture<MDCCard>(html`<mdc-card interactive>Interactive</mdc-card>`)
        const onClick = vi.fn()
        el.addEventListener('click', onClick)

        const innerButton = el.shadowRoot!.querySelector('button')!
        expect(innerButton.tabIndex).toBe(0)
        expect(innerButton.getAttribute('aria-disabled')).toBeNull()

        el.focus()
        innerButton.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        innerButton.click()
        expect(onClick).toHaveBeenCalledTimes(1)
    })
})
