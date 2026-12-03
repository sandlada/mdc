// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { fixture } from '../../utils/testing/fixture'
import './progress-indicator'
import type { MDCProgressIndicator } from './progress-indicator'

describe('mdc-progress-indicator (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('renders linear determinate progressbar with ARIA attributes and is non-focusable', async () => {
        const el = await fixture<MDCProgressIndicator>(
            html`<mdc-progress-indicator value="0.4" max="1" aria-label="Upload progress"></mdc-progress-indicator>`
        )
        const bar = el.shadowRoot!.querySelector('[role="progressbar"]')!

        expect(bar).not.toBeNull()
        expect(bar.getAttribute('aria-valuemin')).toBe('0')
        expect(bar.getAttribute('aria-valuemax')).toBe('1')
        expect(bar.getAttribute('aria-valuenow')).toBe('0.4')
        expect(bar.classList.contains('linear')).toBe(true)
        expect(bar.classList.contains('indeterminate')).toBe(false)
        expect(el.tabIndex).toBe(-1)
    })

    it('omits aria-valuenow when indeterminate and supports circular variant', async () => {
        const el = await fixture<MDCProgressIndicator>(
            html`<mdc-progress-indicator variant="circular" indeterminate circular-size="large"></mdc-progress-indicator>`
        )
        const bar = el.shadowRoot!.querySelector('[role="progressbar"]')!

        expect(bar.classList.contains('circular')).toBe(true)
        expect(bar.classList.contains('indeterminate')).toBe(true)
        expect(bar.hasAttribute('aria-valuenow')).toBe(false)
        expect(el.getAttribute('circular-size')).toBe('large')
    })

    it('updates aria-valuenow and scaleX transform when value changes', async () => {
        const el = await fixture<MDCProgressIndicator>(
            html`<mdc-progress-indicator value="25" max="100"></mdc-progress-indicator>`
        )
        const bar = el.shadowRoot!.querySelector('[role="progressbar"]')!
        expect(bar.getAttribute('aria-valuenow')).toBe('25')
        expect(bar.getAttribute('aria-valuemax')).toBe('100')

        el.value = 75
        await el.updateComplete
        expect(bar.getAttribute('aria-valuenow')).toBe('75')
        const primaryBar = el.shadowRoot!.querySelector<HTMLElement>('.primary-bar')!
        expect(primaryBar.style.transform).toContain('scaleX(75%)')
    })
})
