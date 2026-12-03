// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { fixture, oneEvent } from '../../utils/testing/fixture'
import './loading-indicator'
import type { MDCLoadingIndicator } from './loading-indicator'

describe('mdc-loading-indicator (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('renders determinate progressbar with ARIA attributes and is non-focusable', async () => {
        const el = await fixture<MDCLoadingIndicator>(
            html`<mdc-loading-indicator progress="0.5" aria-label="Loading content"></mdc-loading-indicator>`
        )
        const bar = el.shadowRoot!.querySelector('[role="progressbar"]')!

        expect(bar).not.toBeNull()
        expect(bar.getAttribute('aria-valuemin')).toBe('0')
        expect(bar.getAttribute('aria-valuemax')).toBe('1')
        expect(bar.getAttribute('aria-valuenow')).toBe('0.5')
        expect(el.tabIndex).toBe(-1)
        expect(el.shadowRoot!.querySelector('svg.indicator')?.getAttribute('aria-hidden')).toBe('true')
    })

    it('omits aria-valuenow when indeterminate and fires loading-indicator-complete at progress >= 1', async () => {
        const el = await fixture<MDCLoadingIndicator>(
            html`<mdc-loading-indicator indeterminate></mdc-loading-indicator>`
        )
        const bar = el.shadowRoot!.querySelector('[role="progressbar"]')!
        expect(bar.hasAttribute('aria-valuenow')).toBe(false)
        expect(bar.classList.contains('indeterminate')).toBe(true)

        el.indeterminate = false
        await el.updateComplete
        const completePromise = oneEvent<CustomEvent>(el, 'loading-indicator-complete')
        el.progress = 1
        const evt = await completePromise
        await el.updateComplete

        expect(evt.detail.value).toBe(1)
        expect(bar.getAttribute('aria-valuenow')).toBe('1')
    })

    it('supports contained and variant styling classes', async () => {
        const el = await fixture<MDCLoadingIndicator>(
            html`<mdc-loading-indicator contained variant="tertiary"></mdc-loading-indicator>`
        )
        const container = el.shadowRoot!.querySelector('.container')!
        expect(container.classList.contains('contained')).toBe(true)
        expect(container.classList.contains('variant-tertiary')).toBe(true)
    })
})
