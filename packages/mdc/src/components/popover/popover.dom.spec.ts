// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './popover'
import type { MDCPopover } from './popover'

describe('mdc-popover (DOM)', () => {
    it('sets role="dialog", aria-modal, aria-label, and syncs trigger aria-haspopup/aria-expanded', async () => {
        const el = await fixture<MDCPopover>(html`
            <mdc-popover label="Details" modal quick>
                <button slot="trigger" id="pop-trigger">Info</button>
                <p>Popover body</p>
            </mdc-popover>
        `)
        await el.updateComplete

        const trigger = el.querySelector<HTMLButtonElement>('#pop-trigger')!
        const surface = el.shadowRoot?.querySelector('[role="dialog"]')
        expect(surface).not.toBeNull()
        expect(surface?.getAttribute('aria-modal')).toBe('true')
        expect(surface?.getAttribute('aria-label')).toBe('Details')
        expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
        expect(trigger.getAttribute('aria-expanded')).toBe('false')

        await el.show()
        await el.updateComplete
        expect(el.open).toBe(true)
        expect(trigger.getAttribute('aria-expanded')).toBe('true')

        await el.hide()
        await el.updateComplete
        expect(el.open).toBe(false)
        expect(trigger.getAttribute('aria-expanded')).toBe('false')
    })

    it('toggles on trigger click, closes on Escape, and restores focus to trigger', async () => {
        const el = await fixture<MDCPopover>(html`
            <mdc-popover quick closable>
                <button slot="trigger" id="pop-btn">Toggle</button>
                <button id="inside-btn">Inside</button>
            </mdc-popover>
        `)
        await el.updateComplete

        const trigger = el.querySelector<HTMLButtonElement>('#pop-btn')!
        trigger.focus()
        trigger.click()
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(true)

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(false)
        expect(document.activeElement).toBe(trigger)
    })

    it('closes via close button when closable and supports focus trigger mode', async () => {
        const el = await fixture<MDCPopover>(html`
            <mdc-popover quick closable trigger="focus">
                <button slot="trigger" id="focus-trigger">Focus me</button>
                <p>Help</p>
            </mdc-popover>
        `)
        await el.updateComplete

        const trigger = el.querySelector<HTMLButtonElement>('#focus-trigger')!
        trigger.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(true)

        const closeBtn = el.shadowRoot?.querySelector<HTMLElement>('.close-btn')
        expect(closeBtn).not.toBeNull()
        closeBtn?.click()
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(false)
    })
})
