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
})
