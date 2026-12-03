// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { fixture } from '../../utils/testing/fixture'
import './elevation'
import type { Elevation } from './elevation'

describe('mdc-elevation (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('renders decorative shadow span with aria-hidden="true" and is non-focusable', async () => {
        const el = await fixture<Elevation>(html`<mdc-elevation></mdc-elevation>`)
        const span = el.shadowRoot!.querySelector('.elevation')

        expect(span).not.toBeNull()
        expect(span?.getAttribute('aria-hidden')).toBe('true')
        expect(el.tabIndex).toBe(-1)
    })

    it('syncs disabled and ignore-global-config attributes and properties', async () => {
        const el = await fixture<Elevation>(html`<mdc-elevation></mdc-elevation>`)
        expect(el.disabled).toBe(false)
        expect(el.hasAttribute('disabled')).toBe(false)

        el.disabled = true
        await el.updateComplete
        expect(el.disabled).toBe(true)
        expect(el.hasAttribute('disabled')).toBe(true)

        el.ignoreGlobalConfig = true
        await el.updateComplete
        expect(el.ignoreGlobalConfig).toBe(true)
        expect(el.hasAttribute('ignore-global-config')).toBe(true)
    })
})
