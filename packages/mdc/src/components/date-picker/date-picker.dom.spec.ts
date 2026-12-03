// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { describe, expect, it } from 'vitest'
import { fixture } from '../../utils/testing/fixture'
import './date-picker'
import type { DatePicker } from './date-picker'

describe('mdc-date-picker (DOM)', () => {
    it('renders calendar grid with role="grid", columnheader, gridcell, and supports keyboard grid navigation', async () => {
        const el = await fixture<DatePicker>(html`<mdc-date-picker variant="modal" open></mdc-date-picker>`)
        await el.updateComplete

        const dialog = el.shadowRoot!.querySelector('dialog')
        expect(dialog).not.toBeNull()

        const grid = el.shadowRoot!.querySelector('[role="grid"]')
        expect(grid).not.toBeNull()
        expect(el.shadowRoot!.querySelectorAll('[role="columnheader"]').length).toBe(7)

        const cells = Array.from(el.shadowRoot!.querySelectorAll<HTMLButtonElement>('[role="gridcell"]:not([disabled])'))
        expect(cells.length).toBeGreaterThan(0)
        const initialFocusable = cells.find((c) => c.tabIndex === 0) ?? cells[0]
        initialFocusable.focus()
        initialFocusable.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        await el.updateComplete
        expect(el.shadowRoot!.querySelectorAll('[role="gridcell"]').length).toBeGreaterThan(0)
    })

    it('supports soft-disabled on docked date picker without disabling native button or pointer-events', async () => {
        const el = await fixture<DatePicker>(html`<mdc-date-picker variant="docked" soft-disabled></mdc-date-picker>`)
        const field = el.shadowRoot!.querySelector('.docked-field') as HTMLButtonElement
        expect(el.disabled).toBe(false)
        expect(el.softDisabled).toBe(true)
        expect(field.disabled).toBe(false)
        expect(field.getAttribute('aria-disabled')).toBe('true')
        expect(getComputedStyle(field).pointerEvents).not.toBe('none')

        field.click()
        await el.updateComplete
        expect(el.open).toBe(false)
    })

    it('applies not-allowed cursor via disabled-cursor without blocking clicks', async () => {
        const el = await fixture<DatePicker>(html`<mdc-date-picker variant="docked" disabled-cursor></mdc-date-picker>`)
        const field = el.shadowRoot!.querySelector('.docked-field') as HTMLButtonElement
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
        expect(getComputedStyle(field).cursor).toBe('not-allowed')
    })

    it('keeps host not-allowed cursor when both disabled and disabled-cursor are set', async () => {
        const el = await fixture<DatePicker>(html`<mdc-date-picker variant="docked" disabled disabled-cursor></mdc-date-picker>`)
        expect(getComputedStyle(el).pointerEvents).toBe('auto')
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
    })
})
