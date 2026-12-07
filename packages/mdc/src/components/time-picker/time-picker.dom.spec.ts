// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { describe, expect, it } from 'vitest'
import { fixture } from '../../utils/testing/fixture'
import './time-picker'
import type { TimePicker } from './time-picker'

describe('mdc-time-picker (DOM)', () => {
    it('renders dial with role="radiogroup" and hour/minute buttons with aria-pressed', async () => {
        const el = await fixture<TimePicker>(html`<mdc-time-picker open></mdc-time-picker>`)
        await el.updateComplete

        const dial = el.shadowRoot!.querySelector('[role="radiogroup"]')
        expect(dial).not.toBeNull()
        expect(dial?.getAttribute('tabindex')).toBe('0')
        expect(dial?.getAttribute('aria-label')).toBe('Select hours')

        const dialLabels = el.shadowRoot!.querySelectorAll('.dial-label')
        expect(dialLabels.length).toBeGreaterThan(0)
        expect(dialLabels[0].hasAttribute('aria-pressed')).toBe(true)
    })

    it('supports soft-disabled without pointer-events: none and blocks show/confirm', async () => {
        const el = await fixture<TimePicker>(html`<mdc-time-picker soft-disabled></mdc-time-picker>`)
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
        await el.updateComplete
        const toggle = el.shadowRoot!.querySelector('.entry-toggle')
        expect(toggle?.getAttribute('variant')).toBe('standard')
        const hourCell = el.shadowRoot!.querySelector('.time-cell')
        expect(hourCell?.textContent?.trim()).toBe('07')

        el.showModeToggle = false
        await el.updateComplete
        expect(el.shadowRoot!.querySelector('.entry-toggle')).toBeNull()
    })

    it('renders 24h dial with outer 12,1..11 and inner 00,13..23 rings and auto-advances on hour selection', async () => {
        const el = await fixture<TimePicker>(html`<mdc-time-picker is-24-hour .hour=${20} .minute=${0} open></mdc-time-picker>`)
        await el.updateComplete
        const innerLabels = Array.from(el.shadowRoot!.querySelectorAll('.dial-label.inner')).map((n) => n.textContent?.trim())
        expect(innerLabels).toContain('00')
        expect(innerLabels).toContain('20')
        expect(innerLabels).not.toContain('12')

        const hour3 = Array.from(el.shadowRoot!.querySelectorAll<HTMLButtonElement>('.dial-label:not(.inner)')).find((b) => b.textContent?.trim() === '3')
        expect(hour3).toBeDefined()
        hour3!.click()
        await el.updateComplete
        expect(el.selection).toBe('minute')
    })

    it('validates keyboard input inline with error state and commits valid time on confirm', async () => {
        const el = await fixture<TimePicker>(html`<mdc-time-picker variant="input" is-24-hour open></mdc-time-picker>`)
        await el.updateComplete
        const inputs = el.shadowRoot!.querySelectorAll<HTMLInputElement>('.input-cell')
        expect(inputs.length).toBe(2)

        inputs[0]!.value = '99'
        inputs[0]!.dispatchEvent(new Event('input', { bubbles: true }))
        inputs[0]!.dispatchEvent(new Event('change', { bubbles: true }))
        await el.updateComplete
        expect(el.errorText.length).toBeGreaterThan(0)
        expect(inputs[0]!.getAttribute('aria-invalid')).toBe('true')

        inputs[0]!.value = '08'
        inputs[0]!.dispatchEvent(new Event('input', { bubbles: true }))
        inputs[1]!.value = '30'
        inputs[1]!.dispatchEvent(new Event('input', { bubbles: true }))
        inputs[1]!.dispatchEvent(new Event('change', { bubbles: true }))
        await el.updateComplete
        expect(el.errorText).toBe('')
        await el.confirm()
        expect(el.hour).toBe(8)
        expect(el.minute).toBe(30)
    })
})
