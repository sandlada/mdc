// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { createFormFixture, fixture, nextFrame, pressKey } from '../../utils/testing/fixture'
import '../focus-ring/focus-ring'
import '../ripple/ripple'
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

        it('renders ticks, value labels, fallback defaults, and aria-label start/end derivations', async () => {
            const singleDefault = await fixture<MDCLegacySlider>(html`
                <mdc-legacy-slider min="0" max="100" step="0" ticks labeled></mdc-legacy-slider>
            `)
            expect(singleDefault.value).toBe(50)
            expect(singleDefault.shadowRoot!.querySelector('.tickmarks')).not.toBeNull()
            expect(singleDefault.shadowRoot!.querySelector('.labelContent')?.textContent).toBe('50')

            const rangedDefault = await fixture<MDCLegacySlider>(html`
                <mdc-legacy-slider
                    ranged
                    min="0"
                    max="90"
                    labeled
                    value-label-start="Low"
                    value-label-end="High"
                ></mdc-legacy-slider>
            `)
            expect(rangedDefault.valueStart).toBe(30)
            expect(rangedDefault.valueEnd).toBe(60)

            const startInput = rangedDefault.shadowRoot!.querySelector('input.start') as HTMLInputElement
            const endInput = rangedDefault.shadowRoot!.querySelector('input.end') as HTMLInputElement
            expect(startInput.getAttribute('aria-label')).toBe('Low')
            expect(endInput.getAttribute('aria-label')).toBe('High')
            expect(startInput.getAttribute('aria-valuetext')).toBe('Low')
            expect(endInput.getAttribute('aria-valuetext')).toBe('High')

            rangedDefault.ariaLabel = 'Volume'
            rangedDefault.valueLabelStart = ''
            rangedDefault.valueLabelEnd = ''
            await rangedDefault.updateComplete
            expect(startInput.getAttribute('aria-label')).toBe('Volume start')
            expect(endInput.getAttribute('aria-label')).toBe('Volume end')

            const labels = rangedDefault.shadowRoot!.querySelectorAll('.labelContent')
            expect(labels[0]?.textContent).toBe('30')
            expect(labels[1]?.textContent).toBe('60')
        })

        it('blocks pointerdown, pointermove, input, and change while allowing Tab when soft-disabled', async () => {
            const single = await fixture<MDCLegacySlider>(html`<mdc-legacy-slider soft-disabled value="40"></mdc-legacy-slider>`)
            const endInput = single.shadowRoot!.querySelector('input.end') as HTMLInputElement
            const onChange = vi.fn()
            single.addEventListener('change', onChange)

            const tabEvent = pressKey(endInput, 'Tab')
            expect(tabEvent.defaultPrevented).toBe(false)

            const downEvent = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1 })
            endInput.dispatchEvent(downEvent)
            expect(downEvent.defaultPrevented).toBe(true)

            endInput.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 10, clientY: 10 }))

            endInput.value = '80'
            const inputEvent = new Event('input', { bubbles: true, cancelable: true, composed: true })
            endInput.dispatchEvent(inputEvent)
            endInput.dispatchEvent(new Event('change', { bubbles: true }))
            expect(inputEvent.defaultPrevented).toBe(true)
            expect(endInput.value).toBe('40')
            expect(single.value).toBe(40)
            expect(onChange).not.toHaveBeenCalled()

            const ranged = await fixture<MDCLegacySlider>(html`
                <mdc-legacy-slider ranged soft-disabled value-start="20" value-end="70"></mdc-legacy-slider>
            `)
            const rangedStart = ranged.shadowRoot!.querySelector('input.start') as HTMLInputElement
            rangedStart.value = '35'
            rangedStart.dispatchEvent(new Event('input', { bubbles: true, cancelable: true, composed: true }))
            expect(rangedStart.value).toBe('20')
            expect(ranged.valueStart).toBe(20)
        })

        it('handles pointer hover, down/up, host click, and keyboard action lifecycle', async () => {
            const el = await fixture<MDCLegacySlider>(html`<mdc-legacy-slider min="0" max="100" value="30"></mdc-legacy-slider>`)
            const endInput = el.shadowRoot!.querySelector('input.end') as HTMLInputElement
            const handleEnd = el.shadowRoot!.querySelector('.handle.end') as HTMLElement

            vi.spyOn(handleEnd, 'getBoundingClientRect').mockReturnValue({
                top: 0,
                left: 0,
                right: 20,
                bottom: 20,
                width: 20,
                height: 20,
                x: 0,
                y: 0,
                toJSON: () => ({}),
            })

            const pointerEnter = new PointerEvent('pointerenter', { bubbles: true, clientX: 10, clientY: 10, pointerId: 2 })
            Object.defineProperty(pointerEnter, 'x', { value: 10 })
            Object.defineProperty(pointerEnter, 'y', { value: 10 })
            endInput.dispatchEvent(pointerEnter)
            await el.updateComplete
            expect(handleEnd.classList.contains('hover')).toBe(true)

            const pointerMoveOutside = new PointerEvent('pointermove', { bubbles: true, clientX: 50, clientY: 50, pointerId: 2 })
            Object.defineProperty(pointerMoveOutside, 'x', { value: 50 })
            Object.defineProperty(pointerMoveOutside, 'y', { value: 50 })
            endInput.dispatchEvent(pointerMoveOutside)
            await el.updateComplete
            expect(handleEnd.classList.contains('hover')).toBe(false)

            endInput.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 10, clientY: 10, pointerId: 2 }))
            await el.updateComplete
            expect(handleEnd.classList.contains('hover')).toBe(true)

            endInput.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 10, clientY: 10, pointerId: 2 }))
            await nextFrame()
            await el.updateComplete

            endInput.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true, pointerId: 2 }))
            await el.updateComplete
            expect(handleEnd.classList.contains('hover')).toBe(false)

            // Keyboard keydown -> keyup finishes action cleanly
            pressKey(endInput, 'ArrowRight')
            endInput.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true }))

            // Host click forwards focus/activation to end input
            el.click()
            expect(el.shadowRoot!.activeElement).toBe(endInput)
        })

        it('clamps range handles and flips coincident handles on drag', async () => {
            const el = await fixture<MDCLegacySlider>(html`
                <mdc-legacy-slider ranged min="0" max="100" value-start="30" value-end="70"></mdc-legacy-slider>
            `)
            const startInput = el.shadowRoot!.querySelector('input.start') as HTMLInputElement
            const endInput = el.shadowRoot!.querySelector('input.end') as HTMLInputElement
            const onChange = vi.fn()
            el.addEventListener('change', onChange)

            // Focusing start brings start handle onTop
            startInput.dispatchEvent(new Event('focus'))
            await el.updateComplete
            expect(el.shadowRoot!.querySelector('.handle.start')!.classList.contains('onTop')).toBe(true)

            // Clamping via keyboard: moving start past end clamps to 70 and squelches unchanged change if already at boundary
            pressKey(startInput, 'ArrowRight')
            startInput.value = '85'
            startInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
            await el.updateComplete
            expect(el.valueStart).toBe(70)
            expect(startInput.valueAsNumber).toBe(70)

            // Re-pressing at boundary squelches change event
            startInput.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true }))
            pressKey(startInput, 'ArrowRight')
            startInput.dispatchEvent(new Event('change', { bubbles: true }))
            expect(onChange).not.toHaveBeenCalled()

            // Coincident handles (70 === 70): pointerdown on start then moving > 70 flips to endInput
            startInput.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 3 }))
            startInput.value = '90'
            startInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
            await el.updateComplete

            expect(el.valueStart).toBe(70)
            expect(el.valueEnd).toBe(90)

            startInput.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 3 }))
            await nextFrame()
            await el.updateComplete
            expect(onChange).toHaveBeenCalledTimes(1)

            // Dragging end below start clamps to start
            endInput.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 4 }))
            endInput.value = '20'
            endInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
            await el.updateComplete
            expect(el.valueEnd).toBe(70)
            endInput.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 4 }))
            await nextFrame()
        })
    })

    describe('Form integration', () => {
        it('submits single and range values in FormData, resets to defaults, and restores state', async () => {
            const singleForm = await createFormFixture<MDCLegacySlider>(html`
                <mdc-legacy-slider name="brightness" default-value="25" value="25"></mdc-legacy-slider>
            `)
            expect(singleForm.getFormData().get('brightness')).toBe('25')

            singleForm.element.value = 80
            await singleForm.element.updateComplete
            expect(singleForm.getFormData().get('brightness')).toBe('80')
            expect(await singleForm.submit()).toBe(true)

            await singleForm.reset()
            expect(singleForm.element.value).toBe(25)

            singleForm.element.formStateRestoreCallback('65')
            await singleForm.element.updateComplete
            expect(singleForm.element.value).toBe(65)
            expect(singleForm.element.range).toBe(false)

            const rangeForm = await createFormFixture<MDCLegacySlider>(html`
                <mdc-legacy-slider
                    ranged
                    name="range"
                    name-start="minPrice"
                    name-end="maxPrice"
                    default-value-start="15"
                    default-value-end="85"
                    value-start="15"
                    value-end="85"
                ></mdc-legacy-slider>
            `)
            expect(rangeForm.element.nameStart).toBe('minPrice')
            expect(rangeForm.element.nameEnd).toBe('maxPrice')
            expect(rangeForm.getFormData().get('minPrice')).toBe('15')
            expect(rangeForm.getFormData().get('maxPrice')).toBe('85')

            rangeForm.element.nameStart = 'low'
            rangeForm.element.nameEnd = 'high'
            expect(rangeForm.element.nameStart).toBe('low')
            expect(rangeForm.element.nameEnd).toBe('high')

            rangeForm.element.valueStart = 30
            rangeForm.element.valueEnd = 60
            await rangeForm.element.updateComplete
            await rangeForm.reset()
            expect(rangeForm.element.valueStart).toBe(15)
            expect(rangeForm.element.valueEnd).toBe(85)

            rangeForm.element.formStateRestoreCallback([
                ['minPrice', '10'],
                ['maxPrice', '90'],
            ])
            await rangeForm.element.updateComplete
            expect(rangeForm.element.valueStart).toBe(10)
            expect(rangeForm.element.valueEnd).toBe(90)
            expect(rangeForm.element.range).toBe(true)
        })

        it('validates step alignment and resets without default attributes', async () => {
            const stepSlider = await createFormFixture<MDCLegacySlider>(html`
                <mdc-legacy-slider name="level" min="0" max="100" step="10" value="25"></mdc-legacy-slider>
            `)
            expect(stepSlider.element.checkValidity()).toBe(false)
            expect(stepSlider.element.validity.stepMismatch).toBe(true)

            stepSlider.element.value = 30
            await stepSlider.element.updateComplete
            expect(stepSlider.element.checkValidity()).toBe(true)

            await stepSlider.reset()
            expect(stepSlider.element.value).toBe(50)

            const rangeNoDefaults = await createFormFixture<MDCLegacySlider>(html`
                <mdc-legacy-slider ranged min="0" max="90" value-start="10" value-end="80"></mdc-legacy-slider>
            `)
            await rangeNoDefaults.reset()
            expect(rangeNoDefaults.element.valueStart).toBe(30)
            expect(rangeNoDefaults.element.valueEnd).toBe(60)
        })
    })
})
