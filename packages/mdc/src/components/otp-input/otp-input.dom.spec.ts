// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { CreateValidator } from '../../utils/behaviors'
import { GetFormValue } from '../../utils/form'
import { fixture } from '../../utils/testing/fixture'
import './otp-input'
import type { MDCOtpInput } from './otp-input'

const createInput = async (): Promise<MDCOtpInput> => fixture<MDCOtpInput>(html`
    <mdc-otp-input
        name="code"
        label="Verification code"
        .value=${'123'}
        .length=${6}
    ></mdc-otp-input>
`)

afterEach(() => {
    document.body.innerHTML = ''
})

const getValidity = (el: MDCOtpInput) => el[CreateValidator]().getValidity().validity

describe('mdc-otp-input (DOM)', () => {
    it('renders one native input over six visual cells', async () => {
        const el = await createInput()
        await el.updateComplete

        const input = el.shadowRoot!.querySelector('input')!
        expect(el.shadowRoot!.querySelectorAll('input')).toHaveLength(1)
        expect(input.type).toBe('text')
        expect(input.getAttribute('inputmode')).toBe('numeric')
        expect(input.getAttribute('autocomplete')).toBe('one-time-code')
        expect(input.getAttribute('maxlength')).toBe('6')
        expect(el.shadowRoot!.querySelectorAll('.cell')).toHaveLength(6)

        const cells = Array.from(el.shadowRoot!.querySelectorAll('.cell'))
        expect(cells[0]?.textContent?.trim()).toBe('1')
        expect(cells[2]?.textContent?.trim()).toBe('3')
        expect(cells[3]?.textContent?.trim()).toBe('')
        expect(el[GetFormValue]()).toBe('123')
    })

    it('sanitizes pasted values, advances the active cell, and reports completion', async () => {
        const el = await createInput()
        await el.updateComplete
        const input = el.shadowRoot!.querySelector('input')!

        input.value = '12a456789'
        input.selectionStart = 6
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        await el.updateComplete

        expect(el.value).toBe('124567')
        expect(el.isComplete).toBe(true)
        const activeCell = el.shadowRoot!.querySelector('.cell.active')
        expect(activeCell?.textContent?.trim()).toBe('7')
    })

    it('masks cell contents while keeping one native password input', async () => {
        const el = await createInput()
        el.masked = true
        await el.updateComplete

        const input = el.shadowRoot!.querySelector('input')!
        expect(input.type).toBe('password')
        const cells = Array.from(el.shadowRoot!.querySelectorAll('.cell'))
        expect(cells[0]?.textContent?.trim()).toBe('•')
        expect(cells[1]?.textContent?.trim()).toBe('•')
        expect(cells[3]?.textContent?.trim()).toBe('')
    })

    it('validates required and incomplete codes', async () => {
        const el = await createInput()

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
        const validity = getValidity(el)
        expect(Object.values(validity).every((flag) => !flag)).toBe(true)
    })

    it('clears rejected characters from native input even when sanitized value is unchanged', async () => {
        const el = await createInput()
        await el.updateComplete
        const input = el.shadowRoot!.querySelector('input')!

        input.value = '123a'
        input.selectionStart = 4
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        await el.updateComplete

        expect(el.value).toBe('123')
        expect(input.value).toBe('123')
    })

    it('supports groupSize dividers, focus caret state, dynamic length/numeric sanitization, and form callbacks', async () => {
        const el = await createInput()
        el.setAttribute('value', '12')
        el.groupSize = 2
        el.numeric = false
        el.value = 'A1B2C3'
        await el.updateComplete

        const cells = Array.from(el.shadowRoot!.querySelectorAll('.cell'))
        expect(cells[1]?.classList.contains('group-end')).toBe(true)
        expect(cells[5]?.classList.contains('group-end')).toBe(false)

        el.numeric = true
        el.length = 2
        await el.updateComplete
        expect(el.value).toBe('12')

        const input = el.shadowRoot!.querySelector('input')!
        input.dispatchEvent(new FocusEvent('focus'))
        await el.updateComplete
        expect(el.shadowRoot!.querySelector('.cells')?.classList.contains('focused')).toBe(true)

        input.dispatchEvent(new FocusEvent('blur'))
        await el.updateComplete
        expect(el.shadowRoot!.querySelector('.cells')?.classList.contains('focused')).toBe(false)

        el.formDisabledCallback(true)
        expect(el.disabled).toBe(true)
        el.formDisabledCallback(false)
        el.formStateRestoreCallback('98')
        expect(el.value).toBe('98')
        el.formResetCallback()
        expect(el.value).toBe('12')
    })
})
