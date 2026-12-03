// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './tooltip-box'
import '../tooltip/tooltip'
import type { MDCTooltipBox } from './tooltip-box'
import type { MDCTooltip } from '../tooltip/tooltip'

describe('mdc-tooltip-box (DOM)', () => {
    it('wires aria-describedby on anchor to slotted mdc-tooltip id', async () => {
        const el = await fixture<MDCTooltipBox>(html`
            <mdc-tooltip-box quick>
                <button id="tip-anchor">Help</button>
                <mdc-tooltip slot="tooltip">More details</mdc-tooltip>
            </mdc-tooltip-box>
        `)
        await el.updateComplete

        const anchor = el.querySelector<HTMLButtonElement>('#tip-anchor')!
        const tooltip = el.querySelector<MDCTooltip>('mdc-tooltip')!
        await tooltip.updateComplete

        expect(tooltip.id).toBeTruthy()
        expect(anchor.getAttribute('aria-describedby')).toBe(tooltip.id)
        expect(tooltip.shadowRoot?.querySelector('[role="tooltip"]')).not.toBeNull()
    })

    it('opens on focusin in focus trigger mode and closes on Escape or focusout', async () => {
        const el = await fixture<MDCTooltipBox>(html`
            <mdc-tooltip-box quick trigger="focus" show-delay="0" hide-delay="0">
                <button id="focus-anchor">Info</button>
                <mdc-tooltip slot="tooltip">Tooltip text</mdc-tooltip>
            </mdc-tooltip-box>
        `)
        await el.updateComplete

        const anchor = el.querySelector<HTMLButtonElement>('#focus-anchor')!
        anchor.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
        await new Promise((r) => setTimeout(r, 10))
        await el.updateComplete
        expect(el.open).toBe(true)

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await new Promise((r) => setTimeout(r, 10))
        await el.updateComplete
        expect(el.open).toBe(false)

        anchor.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
        await new Promise((r) => setTimeout(r, 10))
        await el.updateComplete
        expect(el.open).toBe(true)

        anchor.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
        await new Promise((r) => setTimeout(r, 10))
        await el.updateComplete
        expect(el.open).toBe(false)
    })

    it('toggles on click when trigger="click"', async () => {
        const el = await fixture<MDCTooltipBox>(html`
            <mdc-tooltip-box quick trigger="click">
                <button id="click-anchor">Click</button>
                <mdc-tooltip slot="tooltip">Click tip</mdc-tooltip>
            </mdc-tooltip-box>
        `)
        await el.updateComplete

        const anchor = el.querySelector<HTMLButtonElement>('#click-anchor')!
        anchor.click()
        await new Promise((r) => setTimeout(r, 10))
        await el.updateComplete
        expect(el.open).toBe(true)

        anchor.click()
        await new Promise((r) => setTimeout(r, 10))
        await el.updateComplete
        expect(el.open).toBe(false)
    })
})
