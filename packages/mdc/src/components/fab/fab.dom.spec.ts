// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './fab'
import type { MDCFab } from './fab'

describe('mdc-fab (DOM)', () => {
    it('renders with variant, size, and extended attributes', async () => {
        const el = await fixture<MDCFab>(html`<mdc-fab variant="primary" size="large" extended><span>Create</span></mdc-fab>`)
        expect(el.variant).toBe('primary')
        expect(el.size).toBe('large')
        expect(el.extended).toBe(true)
        expect(el.shadowRoot?.querySelector('button')).not.toBeNull()
    })

    it('delegates focus() and blur() to the inner button', async () => {
        const el = await fixture<MDCFab>(html`<mdc-fab aria-label="Add"></mdc-fab>`)
        const button = el.shadowRoot!.querySelector('button')!

        el.focus()
        expect(el.shadowRoot!.activeElement).toBe(button)

        el.blur()
        expect(el.shadowRoot!.activeElement).toBeNull()
    })

    it('delegates aria-label, aria-haspopup, and aria-expanded to the inner button', async () => {
        const el = await fixture<MDCFab>(html`
            <mdc-fab aria-label="Compose" aria-haspopup="menu" aria-expanded="false"></mdc-fab>
        `)
        const button = el.shadowRoot!.querySelector('button')!
        expect(button.getAttribute('aria-label')).toBe('Compose')
        expect(button.getAttribute('aria-haspopup')).toBe('menu')
        expect(button.getAttribute('aria-expanded')).toBe('false')
    })

    it('dispatches click event when activated', async () => {
        const el = await fixture<MDCFab>(html`<mdc-fab aria-label="Add"></mdc-fab>`)
        const onClick = vi.fn()
        el.addEventListener('click', onClick)

        el.shadowRoot!.querySelector('button')!.click()
        expect(onClick).toHaveBeenCalledTimes(1)
    })
})
