// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { fixture } from '../../utils/testing/fixture'
import './icon'
import type { MDCIcon } from './icon'

describe('mdc-icon (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('is decorative (aria-hidden="true") and non-focusable by default', async () => {
        const el = await fixture<MDCIcon>(html`<mdc-icon name="home"></mdc-icon>`)

        expect(el.getAttribute('aria-hidden')).toBe('true')
        expect(el.tabIndex).toBe(-1)
        expect(el.shadowRoot!.querySelector('.icon-container')?.textContent?.trim()).toBe('home')
    })

    it('removes aria-hidden when aria-label or aria-labelledby is provided', async () => {
        const el = await fixture<MDCIcon>(html`<mdc-icon name="search" aria-label="Search"></mdc-icon>`)

        expect(el.hasAttribute('aria-hidden')).toBe(false)
        expect(el.getAttribute('aria-label')).toBe('Search')
    })

    it('dynamically updates aria-hidden when ariaLabel changes and respects explicit aria-hidden="false"', async () => {
        const el = await fixture<MDCIcon>(html`<mdc-icon name="star"></mdc-icon>`)
        expect(el.getAttribute('aria-hidden')).toBe('true')

        el.setAttribute('aria-label', 'Favorite')
        el.ariaLabel = 'Favorite'
        await el.updateComplete
        expect(el.hasAttribute('aria-hidden')).toBe(false)

        const explicit = await fixture<MDCIcon>(html`<mdc-icon name="info" aria-hidden="false"></mdc-icon>`)
        expect(explicit.getAttribute('aria-hidden')).toBe('false')
    })

    it('renders slotted icon content and applies font variation settings', async () => {
        const el = await fixture<MDCIcon>(html`<mdc-icon filled weight="600" grade="200" optical-size="48">settings</mdc-icon>`)
        const container = el.shadowRoot!.querySelector<HTMLElement>('.icon-container')!

        expect(container.style.fontVariationSettings).toContain("'FILL' 1")
        expect(container.style.fontVariationSettings).toContain("'wght' 600")
        expect(container.style.fontVariationSettings).toContain("'GRAD' 200")
        expect(container.style.fontVariationSettings).toContain("'opsz' 48")
        expect(container.querySelector('slot')).not.toBeNull()
    })
})
