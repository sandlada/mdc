// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { fixture } from '../../utils/testing/fixture'
import './expressive-progress-indicator'
import type { MDCExpressiveProgressIndicator } from './expressive-progress-indicator'

describe('mdc-expressive-progress-indicator (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('renders linear determinate progressbar with ARIA attributes and is non-focusable', async () => {
        const el = await fixture<MDCExpressiveProgressIndicator>(
            html`<mdc-expressive-progress-indicator value="0.6" max="1" aria-label="Syncing"></mdc-expressive-progress-indicator>`
        )
        const bar = el.shadowRoot!.querySelector('[role="progressbar"]')!

        expect(bar).not.toBeNull()
        expect(bar.getAttribute('aria-valuemin')).toBe('0')
        expect(bar.getAttribute('aria-valuemax')).toBe('1')
        expect(bar.getAttribute('aria-valuenow')).toBe('0.6')
        expect(bar.classList.contains('linear')).toBe(true)
        expect(el.tabIndex).toBe(-1)
    })

    it('omits aria-valuenow when indeterminate and switches between linear and circular', async () => {
        const el = await fixture<MDCExpressiveProgressIndicator>(
            html`<mdc-expressive-progress-indicator variant="circular" indeterminate circular-size="small"></mdc-expressive-progress-indicator>`
        )
        const bar = el.shadowRoot!.querySelector('[role="progressbar"]')!

        expect(bar.classList.contains('circular')).toBe(true)
        expect(bar.classList.contains('indeterminate')).toBe(true)
        expect(bar.hasAttribute('aria-valuenow')).toBe(false)

        el.indeterminate = false
        el.value = 0.5
        await el.updateComplete
        expect(bar.getAttribute('aria-valuenow')).toBe('0.5')
    })
})
