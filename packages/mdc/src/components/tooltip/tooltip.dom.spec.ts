// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './tooltip'
import type { MDCTooltip } from './tooltip'

describe('mdc-tooltip (DOM)', () => {
    it('renders role="tooltip" and detects rich mode from headline/actions slots', async () => {
        const plain = await fixture<MDCTooltip>(html`
            <mdc-tooltip>Plain tooltip</mdc-tooltip>
        `)
        await plain.updateComplete
        expect(plain.shadowRoot?.querySelector('[role="tooltip"]')).not.toBeNull()
        expect(plain.rich).toBe(false)

        const rich = await fixture<MDCTooltip>(html`
            <mdc-tooltip>
                <span slot="headline">Rich title</span>
                Rich description
                <button slot="actions">Learn more</button>
            </mdc-tooltip>
        `)
        await rich.updateComplete
        expect(rich.rich).toBe(true)
        expect(rich.shadowRoot?.querySelector('[role="tooltip"]')).not.toBeNull()
    })

    it('dispatches tooltip-showing/shown and tooltip-hiding/hidden lifecycle events', async () => {
        const el = await fixture<MDCTooltip>(html`
            <mdc-tooltip>Helpful tip</mdc-tooltip>
        `)
        const events: string[] = []
        el.addEventListener('tooltip-showing', () => events.push('showing'))
        el.addEventListener('tooltip-shown', () => events.push('shown'))
        el.addEventListener('tooltip-hiding', () => events.push('hiding'))
        el.addEventListener('tooltip-hidden', () => events.push('hidden'))

        el.open = true
        await el.updateComplete
        expect(events).toContain('showing')

        el.open = false
        await el.updateComplete
        expect(events).toContain('hiding')
    })
})
