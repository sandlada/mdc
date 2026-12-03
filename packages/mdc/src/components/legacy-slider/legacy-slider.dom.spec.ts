// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './legacy-slider'
import type { MDCLegacySlider } from './legacy-slider'

describe('mdc-legacy-slider (DOM)', () => {
    describe('ARIA attributes', () => {
        it('renders native range input with aria-valuemin, aria-valuemax, aria-valuetext, and aria-disabled', async () => {
            const el = await fixture<MDCLegacySlider>(html`
                <mdc-legacy-slider min="0" max="100" value="40" value-label="40%" aria-label="Brightness"></mdc-legacy-slider>
            `)
            const input = el.shadowRoot!.querySelector('input[type="range"]') as HTMLInputElement
            expect(input).not.toBeNull()
            expect(input.getAttribute('aria-valuemin')).toBe('0')
            expect(input.getAttribute('aria-valuemax')).toBe('100')
            expect(input.getAttribute('aria-valuetext')).toBe('40%')
            expect(input.hasAttribute('aria-disabled')).toBe(false)

            el.softDisabled = true
            await el.updateComplete
            expect(input.getAttribute('aria-disabled')).toBe('true')
            expect(input.disabled).toBe(false)
        })

        it('sets range aria bounds for start and end inputs when range is true', async () => {
            const el = await fixture<MDCLegacySlider>(html`
                <mdc-legacy-slider ranged min="0" max="100" value-start="20" value-end="70" aria-label-start="Min" aria-label-end="Max"></mdc-legacy-slider>
            `)
            const startInput = el.shadowRoot!.querySelector('input.start') as HTMLInputElement
            const endInput = el.shadowRoot!.querySelector('input.end') as HTMLInputElement

            expect(startInput.getAttribute('aria-label')).toBe('Min')
            expect(startInput.getAttribute('aria-valuemin')).toBe('0')
            expect(startInput.getAttribute('aria-valuemax')).toBe('70')

            expect(endInput.getAttribute('aria-label')).toBe('Max')
            expect(endInput.getAttribute('aria-valuemin')).toBe('20')
            expect(endInput.getAttribute('aria-valuemax')).toBe('100')
        })
    })

    describe('Focus management', () => {
        it('delegates focus() to the end input and disables inputs when disabled', async () => {
            const el = await fixture<MDCLegacySlider>(html`<mdc-legacy-slider value="50"></mdc-legacy-slider>`)
            const endInput = el.shadowRoot!.querySelector('input.end') as HTMLInputElement

            el.focus()
            expect(el.shadowRoot!.activeElement).toBe(endInput)

            el.disabled = true
            await el.updateComplete
            expect(endInput.disabled).toBe(true)
        })
    })

    describe('Keyboard & value interaction', () => {
        it('blocks input/keydown activation when soft-disabled', async () => {
            const el = await fixture<MDCLegacySlider>(html`<mdc-legacy-slider soft-disabled value="30"></mdc-legacy-slider>`)
            const endInput = el.shadowRoot!.querySelector('input.end') as HTMLInputElement
            const onChange = vi.fn()
            el.addEventListener('change', onChange)

            const keyEvent = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
            endInput.dispatchEvent(keyEvent)
            expect(keyEvent.defaultPrevented).toBe(true)
            expect(el.value).toBe(30)
            expect(onChange).not.toHaveBeenCalled()
        })

        it('updates value and dispatches input/change events', async () => {
            const el = await fixture<MDCLegacySlider>(html`<mdc-legacy-slider min="0" max="100" value="25"></mdc-legacy-slider>`)
            const endInput = el.shadowRoot!.querySelector('input.end') as HTMLInputElement
            const onInput = vi.fn()
            const onChange = vi.fn()
            el.addEventListener('input', onInput)
            el.addEventListener('change', onChange)

            endInput.value = '60'
            endInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
            endInput.dispatchEvent(new Event('change', { bubbles: true }))
            await el.updateComplete

            expect(el.value).toBe(60)
            expect(onInput).toHaveBeenCalledTimes(1)
            expect(onChange).toHaveBeenCalledTimes(1)
        })
    })
})
