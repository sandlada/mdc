// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { fixture, getActiveElement, oneEvent } from '../../utils/testing/fixture'
import './stepper'
import type { MDCStepper } from './stepper'

const createStepper = async (linear = false): Promise<MDCStepper> => fixture<MDCStepper>(html`
    <mdc-stepper ?linear=${linear} active-step-index="0">
        <mdc-step label="Cart" completed></mdc-step>
        <div slot="step-content-0">Cart content</div>
        <mdc-step label="Shipping"></mdc-step>
        <div slot="step-content-1">Shipping content</div>
        <mdc-step label="Payment" error optional></mdc-step>
        <div slot="step-content-2">Payment content</div>
    </mdc-stepper>
`)

afterEach(() => {
    document.body.innerHTML = ''
})

const getProjectedStepContent = (el: MDCStepper, index: number): string => {
    const slot = el.shadowRoot?.querySelector<HTMLSlotElement>(
        `slot[name="step-content-${index}"]`,
    )
    return slot?.assignedElements()[0]?.textContent?.trim() ?? ''
}

describe('mdc-stepper (DOM)', () => {
    it('renders completed, active, error, and optional step states', async () => {
        const el = await createStepper()
        await el.updateComplete

        const headers = Array.from(el.shadowRoot!.querySelectorAll('button[data-step-index]'))
        expect(headers).toHaveLength(3)
        expect(headers[0]?.getAttribute('aria-current')).toBe('step')
        expect(headers[1]?.getAttribute('aria-current')).toBeNull()
        expect(headers[0]?.querySelector('.indicator mdc-icon')?.getAttribute('name')).toBe('check')
        expect(headers[2]?.querySelector('.indicator mdc-icon')?.getAttribute('name')).toBe('error')
        expect(headers[2]?.querySelector('.optional')?.textContent?.trim()).toBe('Optional')
        expect(getProjectedStepContent(el, 0)).toBe('Cart content')
        expect(el.activeStepIndex).toBe(0)
    })

    it('changes the active step and emits step-change', async () => {
        const el = await createStepper()
        await el.updateComplete

        const eventPromise = oneEvent<CustomEvent>(el, 'step-change')
        const shippingButton = el.shadowRoot!.querySelectorAll<HTMLButtonElement>(
            'button[data-step-index]',
        )[1]
        shippingButton.click()
        const event = await eventPromise
        await el.updateComplete

        expect(event.detail.activeStepIndex).toBe(1)
        expect(event.detail.previousActiveStepIndex).toBe(0)
        expect(el.activeStepIndex).toBe(1)
        expect(getProjectedStepContent(el, 1)).toBe('Shipping content')
    })

    it('blocks skipping an incomplete required step in linear mode', async () => {
        const el = await createStepper(true)
        await el.updateComplete

        const paymentButton = el.shadowRoot!.querySelectorAll<HTMLButtonElement>(
            'button[data-step-index]',
        )[2]
        paymentButton.click()
        await el.updateComplete

        expect(el.activeStepIndex).toBe(0)
        expect(getProjectedStepContent(el, 0)).toBe('Cart content')
    })

    it('moves roving focus with horizontal arrow keys', async () => {
        const el = await createStepper()
        await el.updateComplete
        const headers = Array.from(el.shadowRoot!.querySelectorAll<HTMLButtonElement>(
            'button[data-step-index]',
        ))

        headers[0]!.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'ArrowRight',
            bubbles: true,
            cancelable: true,
        }))
        await el.updateComplete

        expect(getActiveElement(document)).toBe(headers[1])
        expect(headers[1]!.tabIndex).toBe(0)
        expect(headers[0]!.tabIndex).toBe(-1)
    })

    it('renders vertical steps with content below the active header', async () => {
        const el = await createStepper()
        el.orientation = 'vertical'
        await el.updateComplete

        const list = el.shadowRoot!.querySelector('.steps')
        expect(list?.classList.contains('vertical')).toBe(true)
        const activeStep = el.shadowRoot!.querySelector('.step.active')
        expect(activeStep?.querySelector('.header')?.getAttribute('aria-current')).toBe('step')
        expect(getProjectedStepContent(el, 0)).toBe('Cart content')
    })

    it('re-renders when child mdc-step properties update and respects disabled steps in roving focus', async () => {
        const el = await createStepper(true)
        await el.updateComplete

        const steps = Array.from(el.querySelectorAll('mdc-step'))
        steps[1]!.completed = true
        steps[1]!.label = 'Shipping Ready'
        await steps[1]!.updateComplete
        await el.updateComplete

        const headers = Array.from(el.shadowRoot!.querySelectorAll<HTMLButtonElement>('button[data-step-index]'))
        expect(headers[1]?.querySelector('.indicator mdc-icon')?.getAttribute('name')).toBe('check')
        expect(headers[1]?.querySelector('.label')?.textContent?.trim()).toBe('Shipping Ready')
        expect(headers[2]?.getAttribute('aria-invalid')).toBe('true')
        expect(el.setActiveStepIndex(2)).toBe(true)
        await el.updateComplete
        expect(el.activeStepIndex).toBe(2)

        steps[0]!.disabled = true
        await steps[0]!.updateComplete
        await el.updateComplete

        headers[2]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }))
        await el.updateComplete
        expect(getActiveElement(document)).toBe(headers[1])

        headers[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }))
        await el.updateComplete
        expect(getActiveElement(document)).toBe(headers[2])
    })

    it('cancels step-change when event.preventDefault() is called', async () => {
        const el = await createStepper()
        await el.updateComplete
        el.addEventListener('step-change', (e) => e.preventDefault())

        expect(el.setActiveStepIndex(1)).toBe(false)
        expect(el.activeStepIndex).toBe(0)
    })
})
