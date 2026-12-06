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
import './number-field'
import type { MDCNumberField } from './number-field'

const createField = async (): Promise<MDCNumberField> => fixture<MDCNumberField>(html`
    <form>
        <mdc-number-field
            name="quantity"
            label="Quantity"
            .locale=${'en-US'}
            .value=${'1234.5'}
            .min=${0}
            .max=${10}
            .step=${0.25}
        ></mdc-number-field>
    </form>
`).then((form) => form.querySelector<MDCNumberField>('mdc-number-field')!)

afterEach(() => {
    document.body.innerHTML = ''
})

const getValidity = (el: MDCNumberField) => el[CreateValidator]().getValidity().validity

describe('mdc-number-field (DOM)', () => {
    it('renders a decimal text input and submits the raw numeric form value', async () => {
        const el = await createField()
        const form = el.closest('form')!
        await el.updateComplete

        const input = el.shadowRoot!.querySelector('input')!
        expect(input.type).toBe('text')
        expect(input.getAttribute('inputmode')).toBe('decimal')
        expect(input.value).toBe('1,234.5')
        expect(el.value).toBe('1234.5')
        expect(el.valueAsNumber).toBe(1234.5)

        expect(el[GetFormValue]()).toBe('1234.5')
    })

    it('keeps raw editing input and formats the display after blur', async () => {
        const el = await createField()
        await el.updateComplete
        const input = el.shadowRoot!.querySelector('input')!

        input.dispatchEvent(new FocusEvent('focus'))
        input.value = '5678.25'
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        await el.updateComplete

        expect(el.value).toBe('5678.25')
        expect(input.value).toBe('5678.25')

        input.dispatchEvent(new FocusEvent('blur'))
        await el.updateComplete

        expect(el.value).toBe('5678.25')
        expect(input.value).toBe('5,678.25')
    })

    it('steps with buttons and ArrowUp / ArrowDown', async () => {
        const el = await createField()
        el.value = '1'
        await el.updateComplete

        const increase = el.shadowRoot!.querySelector('[part="increase-button"]') as HTMLElement
        const decrease = el.shadowRoot!.querySelector('[part="decrease-button"]') as HTMLElement
        const input = el.shadowRoot!.querySelector('input')!

        increase.click()
        await el.updateComplete
        expect(el.value).toBe('1.25')

        decrease.click()
        await el.updateComplete
        expect(el.value).toBe('1')

        const activeInput = el.shadowRoot!.querySelector('input')!
        const upEvent = new KeyboardEvent('keydown', {
            key: 'ArrowUp',
            bubbles: true,
            composed: true,
            cancelable: true,
        })
        activeInput.dispatchEvent(upEvent)
        await el.updateComplete
        expect(el.value).toBe('1.25')
        expect(upEvent.defaultPrevented).toBe(true)

        input.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'ArrowDown',
            bubbles: true,
            composed: true,
            cancelable: true,
        }))
        await el.updateComplete
        expect(el.value).toBe('1')
    })

    it('validates required, malformed, range, and step constraints', async () => {
        const el = await createField()

        el.required = true
        el.value = ''
        await el.updateComplete
        expect(getValidity(el).valueMissing).toBe(true)

        el.required = false
        el.value = 'not-a-number'
        await el.updateComplete
        expect(getValidity(el).badInput).toBe(true)

        el.value = '11'
        await el.updateComplete
        expect(getValidity(el).rangeOverflow).toBe(true)

        el.value = '1.3'
        await el.updateComplete
        expect(getValidity(el).stepMismatch).toBe(true)

        el.value = '1.25'
        await el.updateComplete
        const validity = getValidity(el)
        expect(Object.values(validity).every((flag) => !flag)).toBe(true)
    })

    it('supports unbounded negative stepping and negative decimal step validation', async () => {
        const el = await fixture<MDCNumberField>(html`
            <mdc-number-field label="Delta" .locale=${'en-US'} .value=${'0'} .step=${0.1}></mdc-number-field>
        `)
        await el.updateComplete

        expect(el.min).toBeNull()
        expect(el.max).toBeNull()

        el.stepDown(3)
        await el.updateComplete
        expect(el.value).toBe('-0.3')
        expect(Object.values(getValidity(el)).every((flag) => !flag)).toBe(true)

        el.setAttribute('min', '0')
        await el.updateComplete
        expect(el.min).toBe(0)
        el.removeAttribute('min')
        await el.updateComplete
        expect(el.min).toBeNull()
    })

    it('repeats stepping on pointer long-press without double stepping on release', async () => {
        vi.useFakeTimers()
        try {
            const el = await createField()
            el.value = '1'
            await el.updateComplete

            const increase = el.shadowRoot!.querySelector('[part="increase-button"]') as HTMLButtonElement
            increase.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true }))
            vi.advanceTimersByTime(400 + 80 * 2)
            increase.dispatchEvent(new PointerEvent('pointerup', { button: 0, bubbles: true }))
            increase.click()
            await el.updateComplete

            expect(el.value).toBe('1.75')
        } finally {
            vi.useRealTimers()
        }
    })

    it('supports buttonsAlignment start, readOnly, softDisabled, reset, and form callbacks', async () => {
        const el = await createField()
        el.setAttribute('value', '2')
        el.buttonsAlignment = 'start'
        el.increaseLabel = 'More'
        el.decreaseLabel = 'Less'
        await el.updateComplete

        const group = el.shadowRoot!.querySelector('[part="stepper-buttons"]')!
        expect(group.getAttribute('slot')).toBe('leading-icon')
        expect(el.shadowRoot!.querySelector('[part="increase-button"]')?.getAttribute('aria-label')).toBe('More')
        expect(el.shadowRoot!.querySelector('[part="decrease-button"]')?.getAttribute('aria-label')).toBe('Less')

        el.readOnly = true
        await el.updateComplete
        el.stepUp()
        expect(el.value).toBe('2')

        el.readOnly = false
        el.softDisabled = true
        await el.updateComplete
        el.stepUp()
        expect(el.value).toBe('2')

        el.softDisabled = false
        el.formDisabledCallback(true)
        expect(el.disabled).toBe(true)
        el.formDisabledCallback(false)
        el.formStateRestoreCallback('5.5')
        expect(el.value).toBe('5.5')
        el.formResetCallback()
        expect(el.value).toBe('2')
    })
})
