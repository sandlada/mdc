// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { describe, expect, it, vi } from 'vitest'
import { fixture } from '../../utils/testing/fixture'
import './search-bar'
import type { MDCSearchBar } from './search-bar'

describe('mdc-search-bar (DOM)', () => {
    it('supports soft-disabled without disabling native input or pointer-events', async () => {
        const el = await fixture<MDCSearchBar>(html`<mdc-search-bar soft-disabled></mdc-search-bar>`)
        const onInput = vi.fn()
        el.addEventListener('input', onInput)

        const input = el.shadowRoot!.querySelector('input')!
        const container = el.shadowRoot!.querySelector('.search')!
        expect(el.disabled).toBe(false)
        expect(el.softDisabled).toBe(true)
        expect(input.disabled).toBe(false)
        expect(input.readOnly).toBe(true)
        expect(input.getAttribute('aria-disabled')).toBe('true')
        expect(getComputedStyle(container).pointerEvents).not.toBe('none')

        input.dispatchEvent(new Event('input', { bubbles: true }))
        expect(onInput).not.toHaveBeenCalled()
    })

    it('applies not-allowed cursor via disabled-cursor without blocking clicks', async () => {
        const el = await fixture<MDCSearchBar>(html`<mdc-search-bar disabled-cursor></mdc-search-bar>`)
        const onClick = vi.fn()
        el.addEventListener('click', onClick)

        const input = el.shadowRoot!.querySelector('input')!
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
        expect(getComputedStyle(input).cursor).toBe('not-allowed')

        input.click()
        expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('keeps host not-allowed cursor when both disabled and disabled-cursor are set', async () => {
        const el = await fixture<MDCSearchBar>(html`<mdc-search-bar disabled disabled-cursor></mdc-search-bar>`)
        expect(getComputedStyle(el).pointerEvents).toBe('auto')
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
    })
})
