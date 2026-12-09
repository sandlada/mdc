// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import { getOverlayTree } from '../../utils/overlay'
import './tooltip-box'
import '../tooltip/tooltip'
import type { MDCTooltipBox } from './tooltip-box'
import type { MDCTooltip } from '../tooltip/tooltip'

describe('mdc-tooltip-box (DOM)', () => {
    afterEach(() => {
        getOverlayTree(document).clear()
    })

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

    it('syncs resolved position direction on slotted tooltip and omits focus-return and scroll-dismiss', async () => {
        const other = document.createElement('button')
        other.id = 'other-focus'
        other.textContent = 'Other'
        document.body.appendChild(other)

        const box = await fixture<MDCTooltipBox>(html`
            <mdc-tooltip-box quick placement="right-start" trigger="manual">
                <button id="tip-btn">Anchor</button>
                <mdc-tooltip slot="tooltip">Tip</mdc-tooltip>
            </mdc-tooltip-box>
        `)
        const tooltip = box.querySelector<MDCTooltip>('mdc-tooltip')!
        await box.updateComplete
        await tooltip.updateComplete

        const tipBtn = box.querySelector<HTMLButtonElement>('#tip-btn')!
        tipBtn.focus()
        await box.show()
        await box.updateComplete
        expect(box.open).toBe(true)
        expect(tooltip.hasAttribute('managed')).toBe(true)
        expect(tooltip.hasAttribute('open')).toBe(true)
        expect(tooltip.getAttribute('position')).toBeTruthy()

        // Omitting scroll-dismiss: scrolling does not close tooltip-box
        window.dispatchEvent(new Event('scroll'))
        await new Promise((r) => setTimeout(r, 20))
        expect(box.open).toBe(true)

        // Omitting focus-return: Escape closes without restoring focus to the opener
        other.focus()
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await new Promise((r) => setTimeout(r, 20))
        expect(box.open).toBe(false)
        expect(document.activeElement).toBe(other)
        other.remove()
    })
})
