// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { destroyLiveAnnouncer } from '../../utils/aria'
import { GlobalMDCContextProvider } from '../../utils/context-provider'
import { DefaultMDCLocaleMessages } from '../../utils/i18n'
import {
    createFormFixture,
    fixture,
    mockElementAnimate,
    pressKey,
    simulatePointerDrag,
    waitForUpdates,
    type LitElementLike,
    type MockElementAnimateController,
} from '../../utils/testing/fixture'
import './time-picker'
import type { TimePicker } from './time-picker'

describe('mdc-time-picker (DOM)', () => {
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

    const flushPickerUpdates = async (el: TimePicker): Promise<void> => {
        await el.updateComplete
        const nested = Array.from(el.shadowRoot?.querySelectorAll<LitElementLike>('mdc-button, mdc-icon-button, mdc-ripple') ?? [])
        await waitForUpdates(...nested)
        const deepRipples = nested.flatMap((node) => Array.from(node.shadowRoot?.querySelectorAll<LitElementLike>('mdc-ripple') ?? []))
        await waitForUpdates(...deepRipples)
    }

    it('satisfies Custom Elements constructor spec and supports remove/re-append/cloneNode lifecycle', async () => {
        const el = document.createElement('mdc-time-picker')
        expect(el.attributes.length).toBe(0)
        expect(el.childNodes.length).toBe(0)

        document.body.appendChild(el)
        await el.updateComplete
        expect(el.shadowRoot).not.toBeNull()

        el.remove()
        document.body.appendChild(el)
        await el.updateComplete
        expect(el.isConnected).toBe(true)

        const clone = el.cloneNode(true) as TimePicker
        document.body.appendChild(clone)
        await clone.updateComplete
        expect(clone.shadowRoot).not.toBeNull()
    })

    it('renders dial with role="radiogroup" and hour/minute buttons with aria-pressed', async () => {
        const el = await fixture<TimePicker>(html`<mdc-time-picker open></mdc-time-picker>`)
        await flushPickerUpdates(el)

        const dial = el.shadowRoot!.querySelector('[role="radiogroup"]')
        expect(dial).not.toBeNull()
        expect(dial?.getAttribute('tabindex')).toBe('0')
        expect(dial?.getAttribute('aria-label')).toBe('Select hours')

        const dialLabels = el.shadowRoot!.querySelectorAll('.dial-label')
        expect(dialLabels.length).toBe(12)
        expect(dialLabels[0]!.hasAttribute('aria-pressed')).toBe(true)
    })

    it('supports show(), close(), cancelable open/close, confirm, dismiss, and dialog cancel', async () => {
        const el = await fixture<TimePicker>(html`
            <mdc-time-picker headline="Alarm" confirm-label="Set" dismiss-label="Back"></mdc-time-picker>
        `)
        await flushPickerUpdates(el)
        expect(el.shadowRoot!.querySelector('.headline')?.textContent).toBe('Alarm')

        el.addEventListener('open', (e) => e.preventDefault(), { once: true })
        await el.show()
        expect(el.open).toBe(false)

        let openedCount = 0
        el.addEventListener('opened', () => { openedCount++ })
        await el.show()
        await flushPickerUpdates(el)
        expect(el.open).toBe(true)
        expect(openedCount).toBe(1)

        await el.show()
        expect(openedCount).toBe(1)

        el.addEventListener('close', (e) => e.preventDefault(), { once: true })
        await el.close()
        expect(el.open).toBe(true)

        let dismissed = 0
        let closed = 0
        el.addEventListener('dismiss', () => { dismissed++ })
        el.addEventListener('closed', () => { closed++ })
        el.shadowRoot!.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }))
        await flushPickerUpdates(el)
        await new Promise((r) => setTimeout(r, 0))
        expect(dismissed).toBe(1)
        expect(closed).toBe(1)
        expect(el.open).toBe(false)

        await el.close()
        expect(closed).toBe(1)

        // Confirm button commits pending time
        await el.show()
        await flushPickerUpdates(el)
        const h5 = Array.from(el.shadowRoot!.querySelectorAll<HTMLButtonElement>('.dial-label')).find((b) => b.textContent?.trim() === '5')!
        h5.click()
        await flushPickerUpdates(el)

        let confirmed: { hour: number, minute: number } | null = null
        el.addEventListener('confirm', (e: Event) => {
            confirmed = (e as CustomEvent<{ hour: number, minute: number }>).detail
        })
        const actionButtons = el.shadowRoot!.querySelectorAll<HTMLElement>('.actions mdc-button')
        actionButtons[1]!.click()
        await flushPickerUpdates(el)
        await new Promise((r) => setTimeout(r, 0))
        expect(confirmed).toEqual({ hour: 17, minute: 0 })
        expect(el.hour).toBe(17)
        expect(el.open).toBe(false)
    })

    it('supports dial pointer drag in 12h and 24h modes and keyboard stepping on the dial', async () => {
        const el = await fixture<TimePicker>(html`<mdc-time-picker .hour=${12} .minute=${0} open></mdc-time-picker>`)
        await flushPickerUpdates(el)
        const dial = el.shadowRoot!.querySelector<HTMLElement>('.dial')!
        vi.spyOn(dial, 'getBoundingClientRect').mockReturnValue({
            left: 0,
            top: 0,
            width: 256,
            height: 256,
            right: 256,
            bottom: 256,
            x: 0,
            y: 0,
            toJSON: () => ({}),
        })

        // Drag from 12 o'clock (128, 24) to 3 o'clock (232, 128) -> hour 15 (3 PM since default hour=12 is PM), then auto-advances to minute
        simulatePointerDrag(dial, {
            from: { x: 128, y: 24 },
            to: { x: 232, y: 128 },
            steps: 3,
        })
        await flushPickerUpdates(el)
        expect(el.pendingTime.hour).toBe(15)
        expect(el.selection).toBe('minute')

        // Drag in minute mode to 6 o'clock (128, 232) -> minute 30
        simulatePointerDrag(dial, {
            from: { x: 232, y: 128 },
            to: { x: 128, y: 232 },
            steps: 3,
        })
        await flushPickerUpdates(el)
        expect(el.pendingTime.minute).toBe(30)

        // Keyboard stepping in minute mode (normal & Shift+5min)
        pressKey(dial, 'ArrowUp')
        await flushPickerUpdates(el)
        expect(el.pendingTime.minute).toBe(31)

        pressKey(dial, 'ArrowUp', { shiftKey: true })
        await flushPickerUpdates(el)
        expect(el.pendingTime.minute).toBe(36)

        pressKey(dial, 'ArrowDown', { shiftKey: true })
        await flushPickerUpdates(el)
        expect(el.pendingTime.minute).toBe(31)

        // Switch back to hour selection and step hours via keyboard
        el.shadowRoot!.querySelectorAll<HTMLButtonElement>('.time-cell')[0]!.click()
        await flushPickerUpdates(el)
        expect(el.selection).toBe('hour')

        pressKey(dial, 'ArrowRight')
        await flushPickerUpdates(el)
        expect(el.pendingTime.hour).toBe(16)

        pressKey(dial, 'ArrowLeft')
        await flushPickerUpdates(el)
        expect(el.pendingTime.hour).toBe(15)

        // Switch to 24h mode and drag on inner ring (radius 50 < 86) at 3 o'clock -> hour 15, then auto-advances to minute
        el.is24Hour = true
        await flushPickerUpdates(el)
        simulatePointerDrag(dial, {
            from: { x: 128, y: 78 },
            to: { x: 178, y: 128 },
            steps: 2,
        })
        await flushPickerUpdates(el)
        expect(el.pendingTime.hour).toBe(15)
        expect(el.selection).toBe('minute')

        // Switch back to hour mode to verify inner-ring 68px track length for hour 15
        el.shadowRoot!.querySelectorAll<HTMLButtonElement>('.time-cell')[0]!.click()
        await flushPickerUpdates(el)
        const trackStyle = el.shadowRoot!.querySelector<HTMLElement>('.dial-track')?.getAttribute('style') ?? ''
        expect(trackStyle).toContain('68px')
    })

    it('supports period toggling (AM/PM), mode toggling (dial/input), and manual minute dial clicks', async () => {
        const el = await fixture<TimePicker>(html`
            <mdc-time-picker .hour=${9} .minute=${15} .autoSwitchToMinute=${false} open></mdc-time-picker>
        `)
        await flushPickerUpdates(el)

        // Clicking an hour keeps selection='hour' when autoSwitchToMinute=false
        const h4 = Array.from(el.shadowRoot!.querySelectorAll<HTMLButtonElement>('.dial-label')).find((b) => b.textContent?.trim() === '4')!
        h4.click()
        await flushPickerUpdates(el)
        expect(el.selection).toBe('hour')
        expect(el.pendingTime.hour).toBe(4)

        // Toggle PM period
        let periodDetail = ''
        el.addEventListener('period-change', (e: Event) => {
            periodDetail = (e as CustomEvent<{ period: string }>).detail.period
        })
        const periodButtons = el.shadowRoot!.querySelectorAll<HTMLButtonElement>('.period-button')
        periodButtons[1]!.click()
        await flushPickerUpdates(el)
        expect(periodDetail).toBe('pm')
        expect(el.pendingTime.hour).toBe(16)

        // Switch to minute selector and click minute label 45
        el.shadowRoot!.querySelectorAll<HTMLButtonElement>('.time-cell')[1]!.click()
        await flushPickerUpdates(el)
        const m45 = Array.from(el.shadowRoot!.querySelectorAll<HTMLButtonElement>('.dial-label')).find((b) => b.textContent?.trim() === '45')!
        m45.click()
        await flushPickerUpdates(el)
        expect(el.pendingTime.minute).toBe(45)

        // Toggle entry mode dial -> input -> dial
        const modeToggle = el.shadowRoot!.querySelector<HTMLElement>('.entry-toggle')!
        modeToggle.click()
        await flushPickerUpdates(el)
        expect(el.variant).toBe('input')
        expect(el.headline).toBe('Enter time')

        modeToggle.click()
        await flushPickerUpdates(el)
        expect(el.variant).toBe('dial')
        expect(el.headline).toBe('Select time')
    })

    it('supports soft-disabled without pointer-events: none and blocks show/confirm/interactions', async () => {
        const el = await fixture<TimePicker>(html`<mdc-time-picker soft-disabled></mdc-time-picker>`)
        await flushPickerUpdates(el)
        const container = el.shadowRoot!.querySelector('.container') as HTMLElement
        expect(el.disabled).toBe(false)
        expect(el.softDisabled).toBe(true)
        expect(container.getAttribute('aria-disabled')).toBe('true')
        expect(getComputedStyle(container).pointerEvents).not.toBe('none')

        await el.show()
        expect(el.open).toBe(false)
        await expect(el.confirm()).rejects.toThrow('Time picker is disabled')
    })

    it('applies not-allowed cursor via disabled-cursor', async () => {
        const el = await fixture<TimePicker>(html`<mdc-time-picker disabled-cursor></mdc-time-picker>`)
        const timeCell = el.shadowRoot!.querySelector('.time-cell') as HTMLElement
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
        expect(getComputedStyle(timeCell).cursor).toBe('not-allowed')
    })

    it('keeps host not-allowed cursor when both disabled and disabled-cursor are set', async () => {
        const el = await fixture<TimePicker>(html`<mdc-time-picker disabled disabled-cursor></mdc-time-picker>`)
        expect(getComputedStyle(el).pointerEvents).toBe('auto')
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
    })

    it('renders Figma standard mode-toggle icon button, zero-padded 12h selector, and hides toggle when show-mode-toggle is false', async () => {
        const el = await fixture<TimePicker>(html`<mdc-time-picker .hour=${7} .minute=${0} open></mdc-time-picker>`)
        await flushPickerUpdates(el)
        const toggle = el.shadowRoot!.querySelector('.entry-toggle')
        expect(toggle?.getAttribute('variant')).toBe('standard')
        const hourCell = el.shadowRoot!.querySelector('.time-cell')
        expect(hourCell?.textContent?.trim()).toBe('07')

        el.showModeToggle = false
        await flushPickerUpdates(el)
        expect(el.shadowRoot!.querySelector('.entry-toggle')).toBeNull()
    })

    it('renders 24h dial with outer 12,1..11 and inner 00,13..23 rings and auto-advances on hour selection', async () => {
        const el = await fixture<TimePicker>(html`<mdc-time-picker is-24-hour .hour=${20} .minute=${0} open></mdc-time-picker>`)
        await flushPickerUpdates(el)
        const innerLabels = Array.from(el.shadowRoot!.querySelectorAll('.dial-label.inner')).map((n) => n.textContent?.trim())
        expect(innerLabels).toContain('00')
        expect(innerLabels).toContain('20')
        expect(innerLabels).not.toContain('12')

        const hour3 = Array.from(el.shadowRoot!.querySelectorAll<HTMLButtonElement>('.dial-label:not(.inner)')).find((b) => b.textContent?.trim() === '3')
        expect(hour3).toBeDefined()
        hour3!.click()
        await flushPickerUpdates(el)
        expect(el.selection).toBe('minute')
    })

    it('validates keyboard input inline for hour/minute errors and blocks confirm until valid', async () => {
        const el = await fixture<TimePicker>(html`<mdc-time-picker variant="input" is-24-hour open></mdc-time-picker>`)
        await flushPickerUpdates(el)
        const inputs = el.shadowRoot!.querySelectorAll<HTMLInputElement>('.input-cell')
        expect(inputs.length).toBe(2)

        inputs[0]!.value = '99'
        inputs[0]!.dispatchEvent(new Event('input', { bubbles: true }))
        inputs[0]!.dispatchEvent(new Event('change', { bubbles: true }))
        await flushPickerUpdates(el)
        expect(el.errorText).toBe('Enter a valid hour')
        expect(inputs[0]!.getAttribute('aria-invalid')).toBe('true')

        // Confirm button does not close while invalid
        el.shadowRoot!.querySelectorAll<HTMLElement>('.actions mdc-button')[1]!.click()
        await flushPickerUpdates(el)
        expect(el.open).toBe(true)

        inputs[0]!.value = '08'
        inputs[0]!.dispatchEvent(new Event('input', { bubbles: true }))
        inputs[1]!.value = '75'
        inputs[1]!.dispatchEvent(new Event('input', { bubbles: true }))
        inputs[1]!.dispatchEvent(new Event('change', { bubbles: true }))
        await flushPickerUpdates(el)
        expect(el.errorText).toBe('Enter a valid minute')
        expect(inputs[1]!.getAttribute('aria-invalid')).toBe('true')

        inputs[1]!.value = '30'
        inputs[1]!.dispatchEvent(new Event('input', { bubbles: true }))
        inputs[1]!.dispatchEvent(new Event('change', { bubbles: true }))
        await flushPickerUpdates(el)
        expect(el.errorText).toBe('')
        await el.confirm()
        expect(el.hour).toBe(8)
        expect(el.minute).toBe(30)
    })

    it('integrates with forms via createFormFixture (submission, reset, and state restore)', async () => {
        const fixtureForm = await createFormFixture<TimePicker>(html`
            <form>
                <mdc-time-picker name="meeting"></mdc-time-picker>
            </form>
        `)
        expect(fixtureForm.getFormData().get('meeting')).toBe('12:00')

        fixtureForm.element.setTime(7, 45)
        await flushPickerUpdates(fixtureForm.element)
        expect(fixtureForm.getFormData().get('meeting')).toBe('07:45')
        expect(await fixtureForm.submit()).toBe(true)

        await fixtureForm.reset()
        expect(fixtureForm.element.hour).toBe(12)
        expect(fixtureForm.element.minute).toBe(0)
        expect(fixtureForm.getFormData().get('meeting')).toBe('12:00')

        fixtureForm.element.formStateRestoreCallback('18:20')
        await flushPickerUpdates(fixtureForm.element)
        expect(fixtureForm.element.hour).toBe(18)
        expect(fixtureForm.element.minute).toBe(20)

        // Invalid restore state does not corrupt time
        fixtureForm.element.formStateRestoreCallback('99:99')
        await flushPickerUpdates(fixtureForm.element)
        expect(fixtureForm.element.hour).toBe(18)
    })

    it('respects locale 24h defaults, message overrides, horizontal orientation, and Tab focus trap', async () => {
        GlobalMDCContextProvider.attach({
            locale: 'de-DE',
            messages: {
                timePicker: {
                    ...DefaultMDCLocaleMessages.timePicker,
                    headline: 'Zeit wählen',
                    hourOptionLabel: '{hour} Uhr',
                    minuteOptionLabel: '{minute} Min',
                    oclockOptionLabel: '{hour} Uhr 12h',
                },
            },
        })
        const el = await fixture<TimePicker>(html`
            <mdc-time-picker orientation="horizontal" disable-elevation open></mdc-time-picker>
        `)
        await flushPickerUpdates(el)
        expect(el.is24Hour).toBe(true)
        expect(el.hasAttribute('is-24-hour')).toBe(true)
        expect(el.shadowRoot!.querySelector('.headline')?.textContent).toBe('Zeit wählen')
        const firstDialOption = el.shadowRoot!.querySelector('.dial-label')
        expect(firstDialOption?.getAttribute('aria-label')).toContain('Uhr')

        const dialog = el.shadowRoot!.querySelector('dialog')!
        pressKey(dialog, 'Tab')
        pressKey(dialog, 'Tab', { shiftKey: true })
        el.noFocusTrap = true
        await flushPickerUpdates(el)
        pressKey(dialog, 'Tab')
    })
})
