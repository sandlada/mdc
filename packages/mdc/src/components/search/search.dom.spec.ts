// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { describe, expect, it, vi } from 'vitest'
import { fixture, oneEvent } from '../../utils/testing/fixture'
import './search-bar'
import './search-view'
import type { MDCSearchBar } from './search-bar'
import type { MDCSearchView } from './search-view'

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

    it('renders role="search", aria-placeholder, and coordinates with mdc-search-view', async () => {
        const wrapper = document.createElement('div')
        wrapper.innerHTML = `
            <mdc-search-bar id="bar" for="view" supporting-text="Search docs"></mdc-search-bar>
            <mdc-search-view id="view" supporting-text="Search docs"></mdc-search-view>
        `
        document.body.appendChild(wrapper)
        const bar = wrapper.querySelector('#bar') as MDCSearchBar
        const view = wrapper.querySelector('#view') as MDCSearchView
        bar.searchView = view
        await bar.updateComplete
        await view.updateComplete

        const searchEl = bar.shadowRoot!.querySelector('.search')!
        const inputEl = bar.shadowRoot!.querySelector('input')!
        expect(searchEl.getAttribute('role')).toBe('search')
        expect(inputEl.getAttribute('aria-placeholder')).toBe('Search docs')
        expect(inputEl.getAttribute('aria-haspopup')).toBe('dialog')
        expect(inputEl.getAttribute('aria-expanded')).toBe('false')

        const openPromise = oneEvent(view, 'opened')
        await view.show()
        await openPromise
        await bar.updateComplete
        expect(view.open).toBe(true)
        expect(inputEl.getAttribute('aria-expanded')).toBe('true')
    })
})
