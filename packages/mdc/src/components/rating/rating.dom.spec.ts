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
import { fixture, oneEvent } from '../../utils/testing/fixture'
import './rating'
import type { MDCRating } from './rating'

const createRating = async (): Promise<MDCRating> => fixture<MDCRating>(html`
    <mdc-rating
        name="score"
        label="Product rating"
        .value=${3.5}
        .max=${5}
        allow-half
        clearable
    ></mdc-rating>
`)

afterEach(() => {
    document.body.innerHTML = ''
})

const getValidity = (el: MDCRating) => el[CreateValidator]().getValidity().validity

describe('mdc-rating (DOM)', () => {
    it('renders slider semantics, five stars, and a localized value text', async () => {
        const el = await createRating()
        await el.updateComplete

        const root = el.shadowRoot!.querySelector('[role="slider"]')!
        expect(root.getAttribute('aria-valuemin')).toBe('0')
        expect(root.getAttribute('aria-valuemax')).toBe('5')
        expect(root.getAttribute('aria-valuenow')).toBe('3.5')
        expect(root.getAttribute('aria-valuetext')).toBe('3.5 of 5 stars')
        expect(root.getAttribute('aria-label')).toBe('Product rating')
        expect(el.shadowRoot!.querySelectorAll('.star')).toHaveLength(5)
        expect(el[GetFormValue]()).toBe('3.5')
    })

    it('steps with ArrowUp / ArrowDown and jumps with Home / End', async () => {
        const el = await createRating()
        el.value = 3.5
        await el.updateComplete
        const root = el.shadowRoot!.querySelector<HTMLElement>('[role="slider"]')!

        root.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'ArrowUp',
            bubbles: true,
            cancelable: true,
        }))
        await el.updateComplete
        expect(el.value).toBe(4)

        root.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'ArrowDown',
            bubbles: true,
            cancelable: true,
        }))
        await el.updateComplete
        expect(el.value).toBe(3.5)

        root.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'Home',
            bubbles: true,
            cancelable: true,
        }))
        await el.updateComplete
        expect(el.value).toBe(0)

        root.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'End',
            bubbles: true,
            cancelable: true,
        }))
        await el.updateComplete
        expect(el.value).toBe(5)
    })

    it('maps pointer position to half-star values and clears the current value', async () => {
        const el = await createRating()
        el.value = 0
        await el.updateComplete
        const root = el.shadowRoot!.querySelector<HTMLElement>('[role="slider"]')!
        Object.defineProperty(root, 'getBoundingClientRect', {
            value: () => ({ left: 0, width: 100, right: 100, top: 0, bottom: 0 }),
            configurable: true,
        })

        const inputPromise = oneEvent(el, 'input')
        root.dispatchEvent(new MouseEvent('click', {
            clientX: 70,
            bubbles: true,
            cancelable: true,
        }))
        await inputPromise
        await el.updateComplete
        expect(el.value).toBe(3.5)

        root.dispatchEvent(new MouseEvent('click', {
            clientX: 70,
            bubbles: true,
            cancelable: true,
        }))
        await el.updateComplete
        expect(el.value).toBe(0)
    })

    it('validates required ratings and keeps form value empty when zero', async () => {
        const el = await createRating()
        el.required = true
        el.value = 0
        await el.updateComplete
        expect(getValidity(el).valueMissing).toBe(true)
        expect(el[GetFormValue]()).toBeNull()

        el.value = 4.5
        await el.updateComplete
        const validity = getValidity(el)
        expect(Object.values(validity).every((flag) => !flag)).toBe(true)
        expect(el[GetFormValue]()).toBe('4.5')
    })

    it('supports hover preview on pointermove and restores value on pointerleave', async () => {
        const el = await createRating()
        el.value = 2
        await el.updateComplete
        const root = el.shadowRoot!.querySelector<HTMLElement>('[role="slider"]')!
        Object.defineProperty(root, 'getBoundingClientRect', {
            value: () => ({ left: 0, width: 100, right: 100, top: 0, bottom: 0 }),
            configurable: true,
        })

        root.dispatchEvent(new PointerEvent('pointermove', {
            clientX: 90,
            pointerType: 'mouse',
            bubbles: true,
        }))
        await el.updateComplete
        expect(root.classList.contains('previewing')).toBe(true)
        expect(el.value).toBe(2)
        const fills = Array.from(el.shadowRoot!.querySelectorAll<HTMLElement>('.star .fill'))
        expect(fills[4]?.style.getPropertyValue('--fill')).toBe('50%')

        root.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }))
        await el.updateComplete
        expect(root.classList.contains('previewing')).toBe(false)
        expect(fills[4]?.style.getPropertyValue('--fill')).toBe('0%')
    })

    it('blocks edits when readOnly or softDisabled, normalizes dynamic props, and supports form callbacks', async () => {
        const el = await createRating()
        el.setAttribute('value', '2')
        el.readOnly = true
        await el.updateComplete
        const root = el.shadowRoot!.querySelector<HTMLElement>('[role="slider"]')!
        expect(root.getAttribute('aria-readonly')).toBe('true')
        root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        await el.updateComplete
        expect(el.value).toBe(2)

        el.readOnly = false
        el.value = 3.5
        el.allowHalf = false
        await el.updateComplete
        expect(el.value).toBe(4)

        el.formDisabledCallback(true)
        expect(el.disabled).toBe(true)
        el.formDisabledCallback(false)
        el.formStateRestoreCallback('1')
        expect(el.value).toBe(1)
        el.formResetCallback()
        expect(el.value).toBe(2)
    })
})
