// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { fixture } from '../../utils/testing/fixture'
import './wavy-progress-indicator'
import type { MDCWavyProgressIndicator } from './wavy-progress-indicator'

describe('mdc-wavy-progress-indicator (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('renders linear determinate wavy progressbar with ARIA attributes and is non-focusable', async () => {
        const el = await fixture<MDCWavyProgressIndicator>(
            html`<mdc-wavy-progress-indicator value="0.5" max="1" aria-label="Downloading"></mdc-wavy-progress-indicator>`
        )
        const bar = el.shadowRoot!.querySelector('[role="progressbar"]')!

        expect(bar).not.toBeNull()
        expect(bar.getAttribute('aria-valuemin')).toBe('0')
        expect(bar.getAttribute('aria-valuemax')).toBe('1')
        expect(bar.getAttribute('aria-valuenow')).toBe('0.5')
        expect(bar.classList.contains('linear')).toBe(true)
        expect(el.tabIndex).toBe(-1)
    })

    it('omits aria-valuenow when indeterminate and supports circular variant', async () => {
        const el = await fixture<MDCWavyProgressIndicator>(
            html`<mdc-wavy-progress-indicator variant="circular" indeterminate circular-size="large"></mdc-wavy-progress-indicator>`
        )
        const bar = el.shadowRoot!.querySelector('[role="progressbar"]')!

        expect(bar.classList.contains('circular')).toBe(true)
        expect(bar.classList.contains('indeterminate')).toBe(true)
        expect(bar.hasAttribute('aria-valuenow')).toBe(false)

        el.indeterminate = false
        el.value = 0.8
        await el.updateComplete
        expect(bar.getAttribute('aria-valuenow')).toBe('0.8')
    })
})
