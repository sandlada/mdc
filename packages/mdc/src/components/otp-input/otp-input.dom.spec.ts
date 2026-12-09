// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CreateValidator } from '../../utils/behaviors'
import { GetFormValue } from '../../utils/form'
import { fixture } from '../../utils/testing/fixture'
import './otp-input'
import type { MDCOtpInput } from './otp-input'
import type { IMDCOtpInputCompleteDetail, IMDCOtpInputStateDetail } from './otp-input.interface'

const createSlottedInput = async (): Promise<MDCOtpInput> => fixture<MDCOtpInput>(html`
    <mdc-otp-input
        name="code"
        aria-label="Verification code"
        .value=${'123'}
        .length=${6}
    >
        <div data-otp-slot></div>
        <div data-otp-slot></div>
        <div data-otp-slot></div>
        <span aria-hidden="true">-</span>
        <div data-otp-slot></div>
        <div data-otp-slot></div>
        <div data-otp-slot></div>
    </mdc-otp-input>
`)

afterEach(() => {
    document.body.innerHTML = ''
})

const getValidity = (el: MDCOtpInput) => el[CreateValidator]().getValidity().validity

describe('mdc-otp-input (DOM headless)', () => {
    it('renders only a single native input and default slot with zero built-in UI chrome', async () => {
        const el = await createSlottedInput()
        await el.updateComplete

        expect(el.shadowRoot!.querySelector('mdc-field')).toBeNull()
        expect(el.shadowRoot!.querySelector('.cell')).toBeNull()
        expect(el.shadowRoot!.querySelector('slot')).not.toBeNull()

        const input = el.shadowRoot!.querySelector('input')!
        expect(el.shadowRoot!.querySelectorAll('input')).toHaveLength(1)
        expect(input.type).toBe('text')
        expect(input.getAttribute('inputmode')).toBe('numeric')
        expect(input.getAttribute('autocomplete')).toBe('one-time-code')
        expect(input.getAttribute('maxlength')).toBe('6')
        expect(input.getAttribute('aria-label')).toBe('Verification code')
        expect(el[GetFormValue]()).toBe('123')
    })

    it('projects per-slot data attributes and display characters onto slotted [data-otp-slot] elements', async () => {
        const el = await createSlottedInput()
        await el.updateComplete

        const slots = Array.from(el.querySelectorAll<HTMLElement>('[data-otp-slot]'))
        expect(slots).toHaveLength(6)
        expect(slots[0].getAttribute('data-index')).toBe('0')
        expect(slots[0].getAttribute('data-char')).toBe('1')
        expect(slots[0].textContent).toBe('1')
        expect(slots[0].hasAttribute('data-filled')).toBe(true)
        expect(slots[0].getAttribute('aria-hidden')).toBe('true')
        expect(slots[3].hasAttribute('data-filled')).toBe(false)
        expect(slots[3].textContent).toBe('')

        const input = el.shadowRoot!.querySelector('input')!
        input.dispatchEvent(new FocusEvent('focus'))
        await el.updateComplete

        expect(el.hasAttribute('data-focused')).toBe(true)
        expect(slots[3].hasAttribute('data-active')).toBe(true)
        expect(slots[3].hasAttribute('data-caret')).toBe(true)
        expect(el.activeIndex).toBe(3)
    })

    it('supports nested [data-otp-char] targets and data-otp-manual opt-out', async () => {
        const el = await fixture<MDCOtpInput>(html`
            <mdc-otp-input .length=${2} .value=${'45'}>
                <div data-otp-slot>
                    <span data-otp-char></span>
                    <i class="caret"></i>
                </div>
                <div data-otp-slot data-otp-manual>custom</div>
            </mdc-otp-input>
        `)
        await el.updateComplete

        const slots = Array.from(el.querySelectorAll<HTMLElement>('[data-otp-slot]'))
        expect(slots[0].querySelector('[data-otp-char]')?.textContent).toBe('4')
        expect(slots[1].getAttribute('data-char')).toBe('5')
        expect(slots[1].textContent).toBe('custom')
    })

    it('dispatches complete and otp-state-change events and exposes immutable slots snapshot', async () => {
        const el = await fixture<MDCOtpInput>(html`<mdc-otp-input .length=${4}></mdc-otp-input>`)
        await el.updateComplete

        const onComplete = vi.fn<(e: CustomEvent<IMDCOtpInputCompleteDetail>) => void>()
        const onStateChange = vi.fn<(e: CustomEvent<IMDCOtpInputStateDetail>) => void>()
        el.addEventListener('complete', onComplete as EventListener)
        el.addEventListener('otp-state-change', onStateChange as EventListener)

        const input = el.shadowRoot!.querySelector('input')!
        input.value = '12a34'
        input.selectionStart = 5
        input.selectionEnd = 5
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        await el.updateComplete

        expect(el.value).toBe('1234')
        expect(el.isComplete).toBe(true)
        expect(el.hasAttribute('data-complete')).toBe(true)
        expect(el.slots.map((s) => s.char)).toEqual(['1', '2', '3', '4'])
        expect(onComplete).toHaveBeenCalledTimes(1)
        expect(onComplete.mock.calls[0][0].detail).toEqual({ value: '1234' })
        expect(onStateChange).toHaveBeenCalled()
    })

    it('supports masked mode with custom mask-char and custom regex pattern', async () => {
        const el = await createSlottedInput()
        el.masked = true
        el.maskChar = '*'
        el.pattern = '[0-9A-F]'
        el.value = '1A9Z'
        await el.updateComplete

        const input = el.shadowRoot!.querySelector('input')!
        expect(input.type).toBe('password')
        expect(el.value).toBe('1A9')

        const slots = Array.from(el.querySelectorAll<HTMLElement>('[data-otp-slot]'))
        expect(slots[0].textContent).toBe('*')
        expect(slots[1].textContent).toBe('*')
        expect(slots[3].textContent).toBe('')
    })

    it('validates required, incomplete, and form lifecycle callbacks', async () => {
        const el = await createSlottedInput()
        el.setAttribute('value', '12')

        el.required = true
        el.value = ''
        await el.updateComplete
        expect(getValidity(el).valueMissing).toBe(true)

        el.required = false
        el.value = '123'
        await el.updateComplete
        expect(getValidity(el).tooShort).toBe(true)

        el.value = '123456'
        await el.updateComplete
        expect(Object.values(getValidity(el)).every((flag) => !flag)).toBe(true)

        el.select()
        await el.updateComplete
        expect(el.slots.every((slot) => slot.isSelected)).toBe(true)

        el.formDisabledCallback(true)
        expect(el.disabled).toBe(true)
        el.formDisabledCallback(false)
        el.formStateRestoreCallback('987654')
        expect(el.value).toBe('987654')
        el.formResetCallback()
        expect(el.value).toBe('12')
    })

    it('clears rejected characters from native input even when sanitized value is unchanged', async () => {
        const el = await createSlottedInput()
        await el.updateComplete
        const input = el.shadowRoot!.querySelector('input')!

        input.value = '123a'
        input.selectionStart = 4
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        await el.updateComplete

        expect(el.value).toBe('123')
        expect(input.value).toBe('123')
    })
})
