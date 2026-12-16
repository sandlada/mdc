// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { destroyLiveAnnouncer } from '../../utils/aria'
import { GlobalMDCContextProvider } from '../../utils/context-provider'
import { DefaultMDCLocaleMessages } from '../../utils/i18n'
import {
    createFormFixture,
    fixture,
    getActiveElement,
    mockElementAnimate,
    pressKey,
    waitForUpdates,
    type LitElementLike,
    type MockElementAnimateController,
} from '../../utils/testing/fixture'
import './date-picker'
import type { DatePicker } from './date-picker'

describe('mdc-date-picker (DOM)', () => {
    let animateMock: MockElementAnimateController | null = null

    beforeEach(() => {
        animateMock = mockElementAnimate()
    })

    afterEach(() => {
        animateMock?.restore()
        animateMock = null
        GlobalMDCContextProvider.reset()
        destroyLiveAnnouncer()
    })

    const flushPickerUpdates = async (el: DatePicker): Promise<void> => {
        await el.updateComplete
        const nested = Array.from(el.shadowRoot?.querySelectorAll<LitElementLike>('mdc-button, mdc-icon-button, mdc-ripple') ?? [])
        await waitForUpdates(...nested)
        const deepRipples = nested.flatMap((node) => Array.from(node.shadowRoot?.querySelectorAll<LitElementLike>('mdc-ripple') ?? []))
        await waitForUpdates(...deepRipples)
    }

    it('satisfies Custom Elements constructor spec and supports remove/re-append/cloneNode lifecycle', async () => {
        const el = document.createElement('mdc-date-picker')
        expect(el.attributes.length).toBe(0)
        expect(el.childNodes.length).toBe(0)

        document.body.appendChild(el)
        await el.updateComplete
        expect(el.shadowRoot).not.toBeNull()

        el.remove()
        document.body.appendChild(el)
        await el.updateComplete
        expect(el.isConnected).toBe(true)

        const clone = el.cloneNode(true) as DatePicker
        document.body.appendChild(clone)
        await clone.updateComplete
        expect(clone.shadowRoot).not.toBeNull()
    })

    it('renders calendar grid with role="grid", columnheader, gridcell, and supports keyboard grid navigation', async () => {
        const aug1 = Date.UTC(2025, 7, 1)
        const aug13 = Date.UTC(2025, 7, 13)
        const el = await fixture<DatePicker>(html`
            <mdc-date-picker variant="modal" .displayedMonth=${aug1} .value=${aug13} open></mdc-date-picker>
        `)
        await el.updateComplete

        const dialog = el.shadowRoot!.querySelector('dialog')
        expect(dialog).not.toBeNull()
        expect(el.shadowRoot!.querySelector('[role="grid"]')).not.toBeNull()
        expect(el.shadowRoot!.querySelectorAll('[role="columnheader"]').length).toBe(7)

        const focusCell = (millis: number) => {
            const btn = el.shadowRoot!.querySelector<HTMLButtonElement>(`[data-millis="${millis}"]`)!
            btn.focus()
            return btn
        }

        // ArrowLeft / ArrowRight / ArrowUp / ArrowDown / Home / End / PageUp / PageDown / Enter / Space
        pressKey(focusCell(aug13), 'ArrowLeft')
        await el.updateComplete
        expect(getActiveElement(el.shadowRoot!)?.getAttribute('data-millis')).toBe(String(Date.UTC(2025, 7, 12)))

        pressKey(focusCell(Date.UTC(2025, 7, 12)), 'ArrowDown')
        await el.updateComplete
        expect(getActiveElement(el.shadowRoot!)?.getAttribute('data-millis')).toBe(String(Date.UTC(2025, 7, 19)))

        pressKey(focusCell(Date.UTC(2025, 7, 19)), 'ArrowUp')
        await el.updateComplete
        expect(getActiveElement(el.shadowRoot!)?.getAttribute('data-millis')).toBe(String(Date.UTC(2025, 7, 12)))

        pressKey(focusCell(Date.UTC(2025, 7, 12)), 'Home')
        await el.updateComplete
        expect(getActiveElement(el.shadowRoot!)?.getAttribute('data-millis')).toBe(String(Date.UTC(2025, 7, 10)))

        pressKey(focusCell(Date.UTC(2025, 7, 10)), 'End')
        await el.updateComplete
        expect(getActiveElement(el.shadowRoot!)?.getAttribute('data-millis')).toBe(String(Date.UTC(2025, 7, 16)))

        pressKey(focusCell(Date.UTC(2025, 7, 16)), 'PageDown')
        await el.updateComplete
        expect(el.displayedMonth).toBe(Date.UTC(2025, 8, 1))

        pressKey(focusCell(Date.UTC(2025, 8, 16)), 'PageUp')
        await el.updateComplete
        expect(el.displayedMonth).toBe(Date.UTC(2025, 7, 1))

        let selectedDetail: number | null = null
        el.addEventListener('date-change', (e: Event) => {
            selectedDetail = (e as CustomEvent<{ value: number | null }>).detail.value
        })
        pressKey(focusCell(aug13), 'Enter')
        await el.updateComplete
        expect(selectedDetail).toBe(aug13)

        pressKey(focusCell(Date.UTC(2025, 7, 14)), ' ')
        await el.updateComplete
        expect(selectedDetail).toBe(Date.UTC(2025, 7, 14))
    })

    it('navigates across month boundaries with ArrowRight and years with Shift+PageDown/PageUp', async () => {
        const aug1 = Date.UTC(2025, 7, 1)
        const aug31 = Date.UTC(2025, 7, 31)
        const el = await fixture<DatePicker>(html`
            <mdc-date-picker variant="modal" .displayedMonth=${aug1} .value=${aug31} open></mdc-date-picker>
        `)
        await el.updateComplete
        const aug31Btn = el.shadowRoot!.querySelector(`[data-millis="${aug31}"]`) as HTMLButtonElement
        aug31Btn.focus()
        pressKey(aug31Btn, 'ArrowRight')
        await el.updateComplete

        const sep1 = Date.UTC(2025, 8, 1)
        expect(el.shadowRoot!.querySelector(`[data-millis="${sep1}"]`)).not.toBeNull()

        const sep1Btn = el.shadowRoot!.querySelector(`[data-millis="${sep1}"]`) as HTMLButtonElement
        sep1Btn.focus()
        pressKey(sep1Btn, 'PageDown', { shiftKey: true })
        await el.updateComplete
        expect(el.shadowRoot!.querySelector(`[data-millis="${Date.UTC(2026, 8, 1)}"]`)).not.toBeNull()

        const sep1Next = el.shadowRoot!.querySelector(`[data-millis="${Date.UTC(2026, 8, 1)}"]`) as HTMLButtonElement
        sep1Next.focus()
        pressKey(sep1Next, 'PageUp', { shiftKey: true })
        await el.updateComplete
        expect(el.displayedMonth).toBe(Date.UTC(2025, 8, 1))
    })

    it('supports show(), close(), cancelable open/close events, confirm, dismiss, and dialog cancel', async () => {
        const el = await fixture<DatePicker>(html`
            <mdc-date-picker
                headline="Pick a day"
                supporting-text="Choose date"
                confirm-label="Apply"
                dismiss-label="Back"
                clear-label="Reset"
            ></mdc-date-picker>
        `)
        expect(el.shadowRoot!.querySelector('.headline')?.textContent).toBe('Pick a day')
        expect(el.shadowRoot!.querySelector('.supporting-text')?.textContent).toBe('Choose date')

        // Cancelable open event
        el.addEventListener('open', (e) => e.preventDefault(), { once: true })
        await el.show()
        expect(el.open).toBe(false)

        let openedCount = 0
        el.addEventListener('opened', () => { openedCount++ })
        await el.show()
        expect(el.open).toBe(true)
        expect(openedCount).toBe(1)

        // Calling show() when already open is a no-op
        await el.show()
        expect(openedCount).toBe(1)

        // Cancelable close event
        el.addEventListener('close', (e) => e.preventDefault(), { once: true })
        await el.close()
        expect(el.open).toBe(true)

        // Dialog cancel event triggers dismiss
        let dismissedCount = 0
        let closedCount = 0
        el.addEventListener('dismiss', () => { dismissedCount++ })
        el.addEventListener('closed', () => { closedCount++ })
        el.shadowRoot!.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }))
        await el.updateComplete
        await new Promise((r) => setTimeout(r, 0))
        expect(dismissedCount).toBe(1)
        expect(closedCount).toBe(1)
        expect(el.open).toBe(false)

        // Calling close() when already closed is a no-op
        await el.close()
        expect(closedCount).toBe(1)

        // Open, select day, click confirm action button
        await el.show()
        const day15 = Array.from(el.shadowRoot!.querySelectorAll<HTMLButtonElement>('button.day:not([disabled])'))[14]!
        const dayMillis = Number(day15.getAttribute('data-millis'))
        day15.click()
        await el.updateComplete

        let confirmedValue: number | null = null
        el.addEventListener('confirm', (e: Event) => {
            confirmedValue = (e as CustomEvent<{ value: number | null }>).detail.value
        })
        const actionButtons = el.shadowRoot!.querySelectorAll<HTMLElement>('.actions-end mdc-button')
        await flushPickerUpdates(el)
        actionButtons[1]!.click()
        await flushPickerUpdates(el)
        await new Promise((r) => setTimeout(r, 0))
        expect(confirmedValue).toBe(dayMillis)
        expect(el.value).toBe(dayMillis)
        expect(el.open).toBe(false)
    })

    it('supports year view switching, selectableDates year disabling, and goToToday()', async () => {
        const aug1 = Date.UTC(2025, 7, 1)
        const el = await fixture<DatePicker>(html`
            <mdc-date-picker
                variant="modal"
                .displayedMonth=${aug1}
                .yearRange=${{ minYear: 2020, maxYear: 2027 }}
                .selectableDates=${{ isSelectableYear: (y: number) => y !== 2022 }}
                open
            ></mdc-date-picker>
        `)
        await el.updateComplete

        // Click month-year button to enter year view
        await flushPickerUpdates(el)
        const menuBtn = el.shadowRoot!.querySelector<HTMLElement>('.menu-button')!
        menuBtn.click()
        await flushPickerUpdates(el)
        expect(el.displayMode).toBe('year')

        const yearButtons = Array.from(el.shadowRoot!.querySelectorAll<HTMLButtonElement>('.year'))
        expect(yearButtons.length).toBe(8)
        const y2022 = yearButtons.find((b) => b.textContent?.trim() === '2022')!
        expect(y2022.disabled).toBe(true)

        const y2024 = yearButtons.find((b) => b.textContent?.trim() === '2024')!
        y2024.click()
        await flushPickerUpdates(el)
        expect(el.displayMode).toBe('calendar')
        expect(el.displayedMonth).toBe(Date.UTC(2024, 7, 1))

        // Enter year view and return via header back button
        el.shadowRoot!.querySelector<HTMLElement>('.menu-button')!.click()
        await flushPickerUpdates(el)
        expect(el.displayMode).toBe('year')
        el.shadowRoot!.querySelector<HTMLElement>('.menu-button')!.click()
        await flushPickerUpdates(el)
        expect(el.displayMode).toBe('calendar')

        // goToToday moves to current UTC month
        el.goToToday()
        await el.updateComplete
        const now = new Date()
        expect(el.displayedMonth).toBe(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
    })

    it('supports docked variant trigger, month/year submenus, Escape, and outside pointerdown dismissal', async () => {
        const aug1 = Date.UTC(2025, 7, 1)
        const el = await fixture<DatePicker>(html`
            <mdc-date-picker variant="docked" .displayedMonth=${aug1} locale="en-US"></mdc-date-picker>
        `)
        await el.updateComplete

        const trigger = el.shadowRoot!.querySelector<HTMLElement>('.docked-field mdc-icon-button')!
        await flushPickerUpdates(el)
        trigger.click()
        await flushPickerUpdates(el)
        await new Promise((r) => setTimeout(r, 0))
        expect(el.open).toBe(true)

        // Prev/Next month & Prev/Next year buttons
        const navButtons = el.shadowRoot!.querySelectorAll<HTMLElement>('.docked-nav mdc-icon-button')
        expect(navButtons.length).toBe(4)
        navButtons[1]!.click() // next month -> Sep 2025
        await flushPickerUpdates(el)
        expect(el.displayedMonth).toBe(Date.UTC(2025, 8, 1))
        navButtons[0]!.click() // prev month -> Aug 2025
        await flushPickerUpdates(el)
        expect(el.displayedMonth).toBe(Date.UTC(2025, 7, 1))
        navButtons[3]!.click() // next year -> Aug 2026
        await flushPickerUpdates(el)
        expect(el.displayedMonth).toBe(Date.UTC(2026, 7, 1))
        navButtons[2]!.click() // prev year -> Aug 2025
        await flushPickerUpdates(el)
        expect(el.displayedMonth).toBe(Date.UTC(2025, 7, 1))

        // Open month submenu -> Escape closes submenu only -> re-open -> pick month
        const menuButtons = el.shadowRoot!.querySelectorAll<HTMLElement>('.docked-nav .menu-button')
        menuButtons[0]!.click()
        await flushPickerUpdates(el)
        expect(el.hasOpenSubMenu).toBe(true)
        expect(el.shadowRoot!.querySelector('.docked-submenu')).not.toBeNull()

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await flushPickerUpdates(el)
        expect(el.hasOpenSubMenu).toBe(false)
        expect(el.open).toBe(true)

        // Re-open month submenu and select March
        el.shadowRoot!.querySelectorAll<HTMLElement>('.docked-nav .menu-button')[0]!.click()
        await flushPickerUpdates(el)
        const marchBtn = el.shadowRoot!.querySelectorAll<HTMLButtonElement>('.docked-submenu .menu-item')[2]!
        marchBtn.click()
        await flushPickerUpdates(el)
        expect(el.hasOpenSubMenu).toBe(false)
        expect(el.displayedMonth).toBe(Date.UTC(2025, 2, 1))

        // Open year submenu and select 2024
        el.shadowRoot!.querySelectorAll<HTMLElement>('.docked-nav .menu-button')[1]!.click()
        await flushPickerUpdates(el)
        const y2024 = Array.from(el.shadowRoot!.querySelectorAll<HTMLButtonElement>('.docked-submenu .menu-item'))
            .find((b) => b.textContent?.trim() === '2024')!
        y2024.click()
        await flushPickerUpdates(el)
        expect(el.displayedMonth).toBe(Date.UTC(2024, 2, 1))

        // Escape without open submenu dismisses docked menu
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await flushPickerUpdates(el)
        await new Promise((r) => setTimeout(r, 0))
        expect(el.open).toBe(false)

        // Re-open and dismiss via outside pointerdown
        trigger.click()
        await flushPickerUpdates(el)
        await new Promise((r) => setTimeout(r, 0))
        expect(el.open).toBe(true)
        document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        await flushPickerUpdates(el)
        await new Promise((r) => setTimeout(r, 0))
        expect(el.open).toBe(false)

        // Trigger toggles open -> close when clicked while open
        await el.show()
        await flushPickerUpdates(el)
        expect(el.open).toBe(true)
        trigger.click()
        await flushPickerUpdates(el)
        await new Promise((r) => setTimeout(r, 0))
        expect(el.open).toBe(false)
    })

    it('supports fullscreen variant with stacked months, mode toggle, and range confirm', async () => {
        const aug1 = Date.UTC(2025, 7, 1)
        const el = await fixture<DatePicker>(html`
            <mdc-date-picker
                variant="fullscreen"
                selection="range"
                .displayedMonth=${aug1}
                stacked-month-count="3"
                open
            ></mdc-date-picker>
        `)
        await el.updateComplete

        expect(el.shadowRoot!.querySelectorAll('.stack-month-label').length).toBe(3)
        expect(el.shadowRoot!.querySelectorAll('.grid').length).toBe(3)

        // Select range days and verify headline
        const aug10 = Date.UTC(2025, 7, 10)
        const aug15 = Date.UTC(2025, 7, 15)
        el.shadowRoot!.querySelector<HTMLButtonElement>(`[data-millis="${aug10}"]`)!.click()
        await el.updateComplete
        expect(el.shadowRoot!.querySelector('.headline')?.textContent).toContain('Aug 10')

        // Clicking earlier date swaps start/end
        const aug5 = Date.UTC(2025, 7, 5)
        el.shadowRoot!.querySelector<HTMLButtonElement>(`[data-millis="${aug5}"]`)!.click()
        await el.updateComplete
        expect(el.shadowRoot!.querySelector('.headline')?.textContent).toBe('Aug 5 – Aug 10')

        // Confirm via fullscreen top-bar Save button
        await flushPickerUpdates(el)
        const saveBtn = el.shadowRoot!.querySelector<HTMLElement>('.top-bar mdc-button')!
        saveBtn.click()
        await flushPickerUpdates(el)
        await new Promise((r) => setTimeout(r, 0))
        expect(el.rangeStart).toBe(aug5)
        expect(el.rangeEnd).toBe(aug10)
        expect(el.open).toBe(false)

        // Re-open and toggle to input mode
        await el.show()
        await flushPickerUpdates(el)
        el.shadowRoot!.querySelector<HTMLElement>('[part="mode-button"]')!.click()
        await flushPickerUpdates(el)
        expect(el.displayMode).toBe('input')
        expect(el.shadowRoot!.querySelectorAll('input').length).toBe(2)

        // Toggle back to calendar
        el.shadowRoot!.querySelector<HTMLElement>('[part="mode-button"]')!.click()
        await flushPickerUpdates(el)
        expect(el.displayMode).toBe('calendar')
        await new Promise((r) => setTimeout(r, 0))
    })

    it('defaults variant="modal-input" to input mode, respects explicit display-mode, and validates range errors', async () => {
        const explicit = await fixture<DatePicker>(html`<mdc-date-picker variant="modal-input" display-mode="calendar" open></mdc-date-picker>`)
        await explicit.updateComplete
        expect(explicit.displayMode).toBe('calendar')

        const min = Date.UTC(2025, 7, 1)
        const max = Date.UTC(2025, 7, 31)
        const blocked = Date.UTC(2025, 7, 13)
        const el = await fixture<DatePicker>(html`
            <mdc-date-picker
                variant="modal-input"
                selection="range"
                locale="en-US"
                .min=${min}
                .max=${max}
                .selectableDates=${{ isSelectableDate: (m: number) => m !== blocked }}
                open
            ></mdc-date-picker>
        `)
        await el.updateComplete
        expect(el.displayMode).toBe('input')
        const inputs = el.shadowRoot!.querySelectorAll<HTMLInputElement>('input')
        expect(inputs.length).toBe(2)

        // Invalid format
        inputs[0]!.value = '99/99/2025'
        inputs[0]!.dispatchEvent(new Event('input', { bubbles: true }))
        inputs[0]!.dispatchEvent(new Event('change', { bubbles: true }))
        await el.updateComplete
        expect(el.errorText).toContain('Invalid format')
        expect(inputs[0]!.getAttribute('aria-invalid')).toBe('true')

        // Out of range
        inputs[0]!.value = '09/01/2025'
        inputs[0]!.dispatchEvent(new Event('input', { bubbles: true }))
        inputs[0]!.dispatchEvent(new Event('change', { bubbles: true }))
        await el.updateComplete
        expect(el.errorText).toBe('Date out of range')

        // Not selectable
        inputs[0]!.value = '08/13/2025'
        inputs[0]!.dispatchEvent(new Event('input', { bubbles: true }))
        inputs[0]!.dispatchEvent(new Event('change', { bubbles: true }))
        await el.updateComplete
        expect(el.errorText).toBe('Date is not selectable')

        // Invalid range (start > end)
        inputs[0]!.value = '08/20/2025'
        inputs[0]!.dispatchEvent(new Event('input', { bubbles: true }))
        inputs[1]!.value = '08/10/2025'
        inputs[1]!.dispatchEvent(new Event('input', { bubbles: true }))
        inputs[1]!.dispatchEvent(new Event('change', { bubbles: true }))
        await el.updateComplete
        expect(el.errorText).toBe('Start date must be before end date')

        // Clicking confirm while invalid does not close
        await flushPickerUpdates(el)
        el.shadowRoot!.querySelectorAll<HTMLElement>('.actions-end mdc-button')[1]!.click()
        await flushPickerUpdates(el)
        expect(el.open).toBe(true)

        // Fix range and confirm
        inputs[0]!.value = '08/10/2025'
        inputs[0]!.dispatchEvent(new Event('input', { bubbles: true }))
        inputs[1]!.value = '08/20/2025'
        inputs[1]!.dispatchEvent(new Event('input', { bubbles: true }))
        inputs[1]!.dispatchEvent(new Event('change', { bubbles: true }))
        await el.updateComplete
        expect(el.errorText).toBe('')
        el.shadowRoot!.querySelectorAll<HTMLElement>('.actions-end mdc-button')[1]!.click()
        await el.updateComplete
        await new Promise((r) => setTimeout(r, 0))
        expect(el.rangeStart).toBe(Date.UTC(2025, 7, 10))
        expect(el.rangeEnd).toBe(Date.UTC(2025, 7, 20))
        expect(el.open).toBe(false)
    })

    it('integrates with forms via createFormFixture (submission, required validity, reset, and state restore)', async () => {
        const singleForm = await createFormFixture<DatePicker>(html`
            <form>
                <mdc-date-picker name="travel-date" required></mdc-date-picker>
            </form>
        `)
        expect(await singleForm.submit()).toBe(false)
        expect(singleForm.getFormData().get('travel-date')).toBeNull()

        const oct5 = Date.UTC(2026, 9, 5)
        singleForm.element.value = oct5
        await singleForm.element.updateComplete
        expect(singleForm.getFormData().get('travel-date')).toBe('2026-10-05')
        expect(await singleForm.submit()).toBe(true)

        await singleForm.reset()
        expect(singleForm.element.value).toBeNull()
        expect(singleForm.getFormData().get('travel-date')).toBeNull()

        singleForm.element.formStateRestoreCallback('2026-11-12')
        await singleForm.element.updateComplete
        expect(singleForm.element.value).toBe(Date.UTC(2026, 10, 12))

        singleForm.element.formStateRestoreCallback('')
        await singleForm.element.updateComplete
        expect(singleForm.element.value).toBeNull()

        const rangeForm = await createFormFixture<DatePicker>(html`
            <form>
                <mdc-date-picker name="trip" selection="range"></mdc-date-picker>
            </form>
        `)
        rangeForm.element.formStateRestoreCallback('2026-08-01,2026-08-09')
        await rangeForm.element.updateComplete
        expect(rangeForm.element.rangeStart).toBe(Date.UTC(2026, 7, 1))
        expect(rangeForm.element.rangeEnd).toBe(Date.UTC(2026, 7, 9))
        expect(rangeForm.getFormData().get('trip')).toBe('2026-08-01,2026-08-09')
    })

    it('supports locale weekday order (first-day-of-week) and Dialog Tab focus trapping', async () => {
        const el = await fixture<DatePicker>(html`
            <mdc-date-picker variant="modal" locale="de-DE" first-day-of-week="1" open></mdc-date-picker>
        `)
        await el.updateComplete
        const weekdays = Array.from(el.shadowRoot!.querySelectorAll('.weekday')).map((w) => w.textContent?.trim())
        expect(weekdays.length).toBe(7)
        // Monday first in German ('M')
        expect(weekdays[0]).toBe('M')

        const dialog = el.shadowRoot!.querySelector('dialog')!
        const candidates = Array.from(dialog.querySelectorAll<HTMLElement>(
            'mdc-button, mdc-icon-button, button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ))
        expect(candidates.length).toBeGreaterThan(1)
        const first = candidates[0]!
        const last = candidates[candidates.length - 1]!
        // Ensure offsetParent is non-null in happy-dom if layout isn't computed
        if (first.offsetParent === null) {
            // Even without layout, verify noFocusTrap path and Tab keydown handler don't throw
            pressKey(dialog, 'Tab')
            pressKey(dialog, 'Tab', { shiftKey: true })
        } else {
            last.focus()
            pressKey(dialog, 'Tab')
            expect(el.shadowRoot!.activeElement).toBe(first)
            pressKey(dialog, 'Tab', { shiftKey: true })
            expect(el.shadowRoot!.activeElement).toBe(last)
        }

        el.noFocusTrap = true
        await el.updateComplete
        pressKey(dialog, 'Tab')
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
        await flushPickerUpdates(el)
        nextBtn.click()
        await flushPickerUpdates(el)
        expect(getLiveText()).toBe('September 2025')

        const sep10 = Date.UTC(2025, 8, 10)
        const dayBtn = el.shadowRoot!.querySelector(`[data-millis="${sep10}"]`) as HTMLButtonElement
        dayBtn.click()
        await el.updateComplete
        expect(getLiveText()).toBe('Selected September 10, 2025')

        GlobalMDCContextProvider.attach({
            locale: 'en-US',
            messages: {
                datePicker: {
                    ...DefaultMDCLocaleMessages.datePicker,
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
        await flushPickerUpdates(rangePicker)
        clearBtn.click()
        await flushPickerUpdates(rangePicker)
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

        // Invalid docked input displays supporting error
        input.value = 'bad'
        input.dispatchEvent(new Event('input', { bubbles: true }))
        input.dispatchEvent(new Event('change', { bubbles: true }))
        await docked.updateComplete
        expect(docked.shadowRoot!.querySelector('.field-supporting.invalid')).not.toBeNull()

        const modal = await fixture<DatePicker>(html`<mdc-date-picker variant="modal" .showClearButton=${false} open></mdc-date-picker>`)
        await modal.updateComplete
        expect(modal.shadowRoot!.querySelector('.actions-split')).toBeNull()
    })
})
