// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from 'vitest'
import { fixture } from '../../utils/testing/fixture'
import './switch'
import type { MDCSwitch } from './switch'

describe('mdc-switch (DOM)', () => {
    it('renders internal checkbox input with switch role and reflects selected state', async () => {
        const el = await fixture<MDCSwitch>('<mdc-switch></mdc-switch>')
        const input = el.shadowRoot!.querySelector('input')!

        expect(input).not.toBeNull()
        expect(input.getAttribute('role')).toBe('switch')
        expect(el.selected).toBe(false)
        expect(input.checked).toBe(false)

        el.selected = true
        await el.updateComplete
        expect(el.hasAttribute('selected')).toBe(true)
        expect(input.checked).toBe(true)
    })

    it('toggles selected on input change and redispatches change event', async () => {
        const el = await fixture<MDCSwitch>('<mdc-switch></mdc-switch>')
        const input = el.shadowRoot!.querySelector('input')!
        const onChange = vi.fn()
        el.addEventListener('change', onChange)

        input.checked = true
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        input.dispatchEvent(new Event('change', { bubbles: true }))
        await el.updateComplete

        expect(el.selected).toBe(true)
        expect(onChange).toHaveBeenCalledTimes(1)
    })

    it('does not toggle when disabled', async () => {
        const el = await fixture<MDCSwitch>('<mdc-switch disabled></mdc-switch>')
        const input = el.shadowRoot!.querySelector('input')!

        expect(input.disabled).toBe(true)
        input.click()
        await el.updateComplete

        expect(el.selected).toBe(false)
    })

    it('renders icons according to hide-selected-icon and show-unselected-icon', async () => {
        const el = await fixture<MDCSwitch>('<mdc-switch selected show-unselected-icon></mdc-switch>')
        expect(el.shadowRoot!.querySelector('.icon-selected')).not.toBeNull()

        el.hideSelectedIcon = true
        await el.updateComplete
        expect(el.shadowRoot!.querySelector('.icon-selected')).toBeNull()

        el.selected = false
        await el.updateComplete
        expect(el.shadowRoot!.querySelector('.icon-unselected')).not.toBeNull()
    })

    it('supports soft-disabled without disabling native input and applies disabled-cursor', async () => {
        const el = await fixture<MDCSwitch>('<mdc-switch soft-disabled disabled-cursor></mdc-switch>')
        const onChange = vi.fn()
        el.addEventListener('change', onChange)

        const input = el.shadowRoot!.querySelector('input')!
        expect(input.disabled).toBe(false)
        expect(input.getAttribute('aria-disabled')).toBe('true')
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
        expect(getComputedStyle(input).cursor).toBe('not-allowed')

        input.click()
        await el.updateComplete
        expect(el.selected).toBe(false)
        expect(onChange).not.toHaveBeenCalled()
    })

    describe('Keyboard, Focus & ARIA', () => {
        it('delegates focus() and blur() to inner input and keeps soft-disabled focusable', async () => {
            const el = await fixture<MDCSwitch>('<mdc-switch></mdc-switch>')
            const input = el.shadowRoot!.querySelector('input')!

            el.focus()
            expect(el.shadowRoot!.activeElement).toBe(input)
            el.blur()
            expect(el.shadowRoot!.activeElement).toBeNull()

            const soft = await fixture<MDCSwitch>('<mdc-switch soft-disabled></mdc-switch>')
            const softInput = soft.shadowRoot!.querySelector('input')!
            soft.focus()
            expect(soft.shadowRoot!.activeElement).toBe(softInput)
        })

        it('blocks Space key activation when soft-disabled', async () => {
            const el = await fixture<MDCSwitch>('<mdc-switch soft-disabled></mdc-switch>')
            const input = el.shadowRoot!.querySelector('input')!
            const event = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
            input.dispatchEvent(event)
            expect(event.defaultPrevented).toBe(true)
            expect(el.selected).toBe(false)
        })

        it('delegates aria-label, aria-invalid, and required to inner switch input', async () => {
            const el = await fixture<MDCSwitch>('<mdc-switch required aria-label="Dark mode" aria-invalid="true"></mdc-switch>')
            const input = el.shadowRoot!.querySelector('input')!
            expect(input.getAttribute('role')).toBe('switch')
            expect(input.getAttribute('aria-label')).toBe('Dark mode')
            expect(input.getAttribute('aria-invalid')).toBe('true')
            expect(input.required).toBe(true)
        })
    })
})
