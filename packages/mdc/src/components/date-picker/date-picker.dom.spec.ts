// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { destroyLiveAnnouncer } from '../../utils/aria'
import { GlobalMDCContextProvider } from '../../utils/context-provider'
import { fixture } from '../../utils/testing/fixture'
import './date-picker'
import type { DatePicker } from './date-picker'

describe('mdc-date-picker (DOM)', () => {
    afterEach(() => {
        GlobalMDCContextProvider.reset()
        destroyLiveAnnouncer()
    })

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

    it('supports soft-disabled on docked date picker without disabling native input or pointer-events', async () => {
        const el = await fixture<DatePicker>(html`<mdc-date-picker variant="docked" soft-disabled></mdc-date-picker>`)
        const field = el.shadowRoot!.querySelector('.docked-field') as HTMLElement
        const input = field.querySelector('input') as HTMLInputElement
        const trigger = field.querySelector('mdc-icon-button') as HTMLElement
        expect(el.disabled).toBe(false)
        expect(el.softDisabled).toBe(true)
        expect(input.disabled).toBe(false)
        expect(field.getAttribute('aria-disabled')).toBe('true')
        expect(input.getAttribute('aria-disabled')).toBe('true')
        expect(getComputedStyle(field).pointerEvents).not.toBe('none')

        trigger.click()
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

    it('announces displayed month changes and single/range date selections via LiveAnnouncer', async () => {
        const aug1 = Date.UTC(2025, 7, 1)
        const el = await fixture<DatePicker>(html`
            <mdc-date-picker variant="modal" locale="en-US" .displayedMonth=${aug1} open></mdc-date-picker>
        `)
        await el.updateComplete

        const getLiveText = () => document.body.querySelector('[aria-live="polite"]')?.textContent ?? ''

        const nextBtn = el.shadowRoot!.querySelector('.nav-buttons mdc-icon-button:last-child') as HTMLElement
        nextBtn.click()
        await el.updateComplete
        expect(getLiveText()).toBe('September 2025')

        const sep10 = Date.UTC(2025, 8, 10)
        const dayBtn = el.shadowRoot!.querySelector(`[data-millis="${sep10}"]`) as HTMLButtonElement
        dayBtn.click()
        await el.updateComplete
        expect(getLiveText()).toBe('Selected September 10, 2025')

        // Range selection updates & localized overrides
        GlobalMDCContextProvider.attach({
            locale: 'en-US',
            messages: {
                datePicker: {
                    rangeStartSelected: 'Start: {date}',
                    rangeSelected: 'Range: {start} - {end}',
                    selectionCleared: 'Cleared dates',
                },
            },
        })
        const rangePicker = await fixture<DatePicker>(html`
            <mdc-date-picker variant="modal" selection="range" .displayedMonth=${aug1} open></mdc-date-picker>
        `)
        await rangePicker.updateComplete

        const aug10 = Date.UTC(2025, 7, 10)
        const aug15 = Date.UTC(2025, 7, 15)
        ;(rangePicker.shadowRoot!.querySelector(`[data-millis="${aug10}"]`) as HTMLButtonElement).click()
        await rangePicker.updateComplete
        expect(getLiveText()).toBe('Start: August 10, 2025')

        ;(rangePicker.shadowRoot!.querySelector(`[data-millis="${aug15}"]`) as HTMLButtonElement).click()
        await rangePicker.updateComplete
        expect(getLiveText()).toBe('Range: August 10, 2025 - August 15, 2025')

        const clearBtn = rangePicker.shadowRoot!.querySelector('.actions-split > mdc-button') as HTMLElement
        clearBtn.click()
        await rangePicker.updateComplete
        expect(getLiveText()).toBe('Cleared dates')
    })

    it('renders empty non-interactive null cells for outside-month days in modal, and muted outside cells in docked', async () => {
        const aug1 = Date.UTC(2025, 7, 1)
        const modal = await fixture<DatePicker>(html`
            <mdc-date-picker variant="modal" .displayedMonth=${aug1} open></mdc-date-picker>
        `)
        await modal.updateComplete
        expect(modal.shadowRoot!.querySelectorAll('.day.outside').length).toBe(0)
        expect(modal.shadowRoot!.querySelectorAll('.day-null').length).toBeGreaterThan(0)
        expect(modal.shadowRoot!.querySelectorAll('button.day').length).toBe(31)

        const docked = await fixture<DatePicker>(html`
            <mdc-date-picker variant="docked" .displayedMonth=${aug1} open></mdc-date-picker>
        `)
        await docked.updateComplete
        expect(docked.shadowRoot!.querySelectorAll('.day.outside').length).toBeGreaterThan(0)
    })

    it('defaults variant="modal-input" to input mode and validates inline errors without throwing on input', async () => {
        const el = await fixture<DatePicker>(html`<mdc-date-picker variant="modal-input" locale="en-US" open></mdc-date-picker>`)
        await el.updateComplete
        expect(el.displayMode).toBe('input')
        const input = el.shadowRoot!.querySelector('input') as HTMLInputElement
        expect(input).not.toBeNull()

        input.value = '99/99/2025'
        input.dispatchEvent(new Event('input', { bubbles: true }))
        input.dispatchEvent(new Event('change', { bubbles: true }))
        await el.updateComplete
        expect(el.errorText.length).toBeGreaterThan(0)
        expect(input.getAttribute('aria-invalid')).toBe('true')
    })

    it('navigates across month boundaries with ArrowRight and years with Shift+PageDown', async () => {
        const aug1 = Date.UTC(2025, 7, 1)
        const aug31 = Date.UTC(2025, 7, 31)
        const el = await fixture<DatePicker>(html`
            <mdc-date-picker variant="modal" .displayedMonth=${aug1} .value=${aug31} open></mdc-date-picker>
        `)
        await el.updateComplete
        const aug31Btn = el.shadowRoot!.querySelector(`[data-millis="${aug31}"]`) as HTMLButtonElement
        aug31Btn.focus()
        aug31Btn.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        await el.updateComplete

        const sep1 = Date.UTC(2025, 8, 1)
        expect(el.shadowRoot!.querySelector(`[data-millis="${sep1}"]`)).not.toBeNull()

        const sep1Btn = el.shadowRoot!.querySelector(`[data-millis="${sep1}"]`) as HTMLButtonElement
        sep1Btn.focus()
        sep1Btn.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', shiftKey: true, bubbles: true }))
        await el.updateComplete
        expect(el.shadowRoot!.querySelector(`[data-millis="${Date.UTC(2026, 8, 1)}"]`)).not.toBeNull()
    })

    it('supports editable docked input field and respects show-clear-button=false', async () => {
        const docked = await fixture<DatePicker>(html`<mdc-date-picker variant="docked" locale="en-US"></mdc-date-picker>`)
        await docked.updateComplete
        const input = docked.shadowRoot!.querySelector('.docked-field input') as HTMLInputElement
        expect(input).not.toBeNull()
        input.value = '08/17/2025'
        input.dispatchEvent(new Event('input', { bubbles: true }))
        input.dispatchEvent(new Event('change', { bubbles: true }))
        await docked.updateComplete
        expect(docked.value).toBe(Date.UTC(2025, 7, 17))

        const modal = await fixture<DatePicker>(html`<mdc-date-picker variant="modal" .showClearButton=${false} open></mdc-date-picker>`)
        await modal.updateComplete
        expect(modal.shadowRoot!.querySelector('.actions-split')).toBeNull()
    })
})
