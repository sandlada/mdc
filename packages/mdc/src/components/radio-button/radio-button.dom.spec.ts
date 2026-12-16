// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import {
    createFormFixture,
    fixture,
    mockElementAnimate,
    pressKey,
    type LitElementLike,
    type MockElementAnimateController,
} from '../../utils/testing/fixture'
import { Internals } from '../../utils/behaviors'
import '../focus-ring/focus-ring'
import '../ripple/ripple'
import './radio-button'
import type { RadioButton } from './radio-button'

describe('mdc-radio-button (DOM)', () => {
    let animateController: MockElementAnimateController

    beforeEach(() => {
        animateController = mockElementAnimate()
    })

    afterEach(() => {
        animateController.restore()
    })

    async function waitForRadios(...radios: RadioButton[]): Promise<void> {
        await Promise.all(radios.map((r) => r.updateComplete))
        await Promise.all(radios.map((r) => r.rippleElement?.updateComplete))
    }
    it('reflects default checked, disabled, and shadowRoot', async () => {
        const el = await fixture<RadioButton>('<mdc-radio-button></mdc-radio-button>')

        expect(el.checked).toBe(false)
        expect(el.disabled).toBe(false)
        expect(el.value).toBe('on')
        expect(el.shadowRoot).not.toBeNull()
    })

    it('checks on click and dispatches input and change events', async () => {
        const el = await fixture<RadioButton>('<mdc-radio-button name="choice" value="a"></mdc-radio-button>')
        await waitForRadios(el)
        const onInput = vi.fn()
        const onChange = vi.fn()
        el.addEventListener('input', onInput)
        el.addEventListener('change', onChange)

        el.click()
        await el.updateComplete

        expect(el.checked).toBe(true)
        expect(el.hasAttribute('checked')).toBe(true)
        expect(onInput).toHaveBeenCalledTimes(1)
        expect(onChange).toHaveBeenCalledTimes(1)
    })

    it('unchecks sibling radio buttons with the same name', async () => {
        const wrapper = await fixture<LitElementLike>(`
            <div>
                <mdc-radio-button name="grp" value="1" checked></mdc-radio-button>
                <mdc-radio-button name="grp" value="2"></mdc-radio-button>
            </div>
        `)
        const [first, second] = Array.from(wrapper.querySelectorAll('mdc-radio-button')) as RadioButton[]
        await waitForRadios(first, second)

        expect(first.checked).toBe(true)
        expect(second.checked).toBe(false)

        second.click()
        await second.updateComplete
        await first.updateComplete

        expect(second.checked).toBe(true)
        expect(first.checked).toBe(false)
    })

    it('does not toggle when disabled', async () => {
        const el = await fixture<RadioButton>('<mdc-radio-button disabled></mdc-radio-button>')
        const onChange = vi.fn()
        el.addEventListener('change', onChange)

        el.click()
        await el.updateComplete

        expect(el.checked).toBe(false)
        expect(onChange).not.toHaveBeenCalled()
    })

    it('supports soft-disabled and disabled-cursor', async () => {
        const wrapper = await fixture<LitElementLike>(`
            <div>
                <mdc-radio-button name="soft" disabled></mdc-radio-button>
                <mdc-radio-button name="soft" soft-disabled disabled-cursor></mdc-radio-button>
            </div>
        `)
        const [, el] = Array.from(wrapper.querySelectorAll('mdc-radio-button')) as RadioButton[]
        const onChange = vi.fn()
        el.addEventListener('change', onChange)

        expect(el.softDisabled).toBe(true)
        expect(el.tabIndex).toBe(0)
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
        expect(getComputedStyle(el.shadowRoot!.querySelector('.touch-target')!).cursor).toBe('not-allowed')

        el.click()
        await el.updateComplete
        expect(el.checked).toBe(false)
        expect(onChange).not.toHaveBeenCalled()
    })

    describe('Keyboard navigation, Focus & ARIA', () => {
        it('exposes role="radio", aria-checked, aria-disabled, and aria-required via ElementInternals', async () => {
            const el = await fixture<RadioButton>('<mdc-radio-button required></mdc-radio-button>')
            const internals = el[Internals]
            expect(internals.role).toBe('radio')
            expect(internals.ariaChecked).toBe('false')
            expect(internals.ariaDisabled).toBe('false')
            expect(internals.ariaRequired).toBe('true')

            el.checked = true
            el.softDisabled = true
            await el.updateComplete
            expect(internals.ariaChecked).toBe('true')
            expect(internals.ariaDisabled).toBe('true')
        })

        it('navigates sibling radios with ArrowRight/ArrowDown/ArrowLeft/ArrowUp and skips disabled', async () => {
            const wrapper = await fixture<LitElementLike>(`
                <div>
                    <mdc-radio-button name="nav" value="1" checked></mdc-radio-button>
                    <mdc-radio-button name="nav" value="2" disabled></mdc-radio-button>
                    <mdc-radio-button name="nav" value="3"></mdc-radio-button>
                </div>
            `)
            const radios = Array.from(wrapper.querySelectorAll('mdc-radio-button')) as RadioButton[]
            await Promise.all(radios.map((r) => r.updateComplete))

            radios[0].focus()
            radios[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, composed: true }))
            await Promise.all(radios.map((r) => r.updateComplete))

            expect(radios[0].checked).toBe(false)
            expect(radios[1].checked).toBe(false)
            expect(radios[2].checked).toBe(true)
            expect(document.activeElement).toBe(radios[2])

            radios[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, composed: true }))
            await Promise.all(radios.map((r) => r.updateComplete))
            expect(radios[0].checked).toBe(true)
            expect(document.activeElement).toBe(radios[0])
        })

        it('manages roving tabIndex in radio group (disabled has -1, checked has 0)', async () => {
            const wrapper = await fixture<LitElementLike>(`
                <div>
                    <mdc-radio-button name="tab" value="1"></mdc-radio-button>
                    <mdc-radio-button name="tab" value="2" checked></mdc-radio-button>
                    <mdc-radio-button name="tab" value="3" disabled></mdc-radio-button>
                </div>
            `)
            const radios = Array.from(wrapper.querySelectorAll('mdc-radio-button')) as RadioButton[]
            await Promise.all(radios.map((r) => r.updateComplete))

            expect(radios[0].tabIndex).toBe(-1)
            expect(radios[1].tabIndex).toBe(0)
            expect(radios[2].tabIndex).toBe(-1)
        })

        it('cycles with ArrowDown/ArrowUp and syncs keyboard focus ring and ripple visuals', async () => {
            const wrapper = await fixture<LitElementLike>(`
                <div>
                    <mdc-radio-button name="cycle" value="a" checked></mdc-radio-button>
                    <mdc-radio-button name="cycle" value="b"></mdc-radio-button>
                    <mdc-radio-button name="cycle" value="c" soft-disabled></mdc-radio-button>
                </div>
            `)
            const radios = Array.from(wrapper.querySelectorAll('mdc-radio-button')) as RadioButton[]
            await Promise.all(radios.map((r) => r.updateComplete))

            // ArrowDown cycles from 0 -> 1 and applies keyboard focus visuals
            radios[0].focus()
            pressKey(radios[0], 'ArrowDown')
            await Promise.all(radios.map((r) => r.updateComplete))
            await Promise.resolve()

            expect(radios[1].checked).toBe(true)
            expect(document.activeElement).toBe(radios[1])
            expect(radios[1].focusRingElement?.focused).toBe(true)

            // Space key triggers press ripple visuals
            pressKey(radios[1], ' ')
            await Promise.resolve()
            expect(radios[1].focusRingElement?.focused).toBe(true)

            // focusout clears keyboard visuals
            radios[1].blur()
            radios[1].dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
            await Promise.resolve()
            expect(radios[1].focusRingElement?.focused).toBe(false)

            // Soft-disabled prevents Space activation while keeping keyboard focus visuals
            radios[2].focus()
            const spaceOnSoft = pressKey(radios[2], ' ')
            await Promise.resolve()
            expect(spaceOnSoft.defaultPrevented).toBe(true)
            expect(radios[2].checked).toBe(false)
            expect(radios[2].focusRingElement?.focused).toBe(true)

            // Pointer modality disables keyboard visuals when :focus-visible does not match
            radios[0].blur()
            radios[0].dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
            await Promise.resolve()
            document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
            const origMatches = radios[0].matches.bind(radios[0])
            vi.spyOn(radios[0], 'matches').mockImplementation((selector) =>
                selector === ':focus-visible' ? false : origMatches(selector),
            )
            radios[0].focus()
            await Promise.resolve()
            expect(radios[0].focusRingElement?.focused).toBe(false)
        })

        it('triggers touch-target click focus and respects defaultPrevented / disabled guards', async () => {
            const el = await fixture<RadioButton>('<mdc-radio-button name="touch" value="t"></mdc-radio-button>')
            await waitForRadios(el)
            const touchTarget = el.shadowRoot!.querySelector('.touch-target') as HTMLElement

            // Cancelled click does not check or focus
            el.addEventListener('click', (e) => e.preventDefault(), { once: true })
            touchTarget.click()
            await el.updateComplete
            await Promise.resolve()
            expect(document.activeElement).not.toBe(el)

            // Normal click checks the radio
            touchTarget.click()
            await el.updateComplete
            await Promise.resolve()
            expect(el.checked).toBe(true)

            // Disabled touch-target click is ignored
            const disabledRadio = await fixture<RadioButton>('<mdc-radio-button name="touch2" disabled></mdc-radio-button>')
            const disabledTouch = disabledRadio.shadowRoot!.querySelector('.touch-target') as HTMLElement
            disabledTouch.click()
            await disabledRadio.updateComplete
            expect(disabledRadio.checked).toBe(false)
        })
    })

    describe('Form association, required validity & reset', () => {
        it('submits FormData only when checked, validates required groups, and resets to default-checked', async () => {
            const formFix = await createFormFixture<RadioButton>(html`
                <form>
                    <mdc-radio-button name="plan" value="free" required></mdc-radio-button>
                    <mdc-radio-button name="plan" value="pro" default-checked></mdc-radio-button>
                </form>
            `)
            const radios = Array.from(formFix.form.querySelectorAll('mdc-radio-button')) as RadioButton[]
            await waitForRadios(...radios)

            // Initially neither is checked -> required radio fails validity & FormData has no 'plan'
            expect(formFix.getFormData().get('plan')).toBeNull()
            expect(radios[0].checkValidity()).toBe(false)
            expect(await formFix.submit()).toBe(false)

            // Selecting first radio satisfies group requirement
            radios[0].click()
            await Promise.all(radios.map((r) => r.updateComplete))
            expect(radios[0].checkValidity()).toBe(true)
            expect(formFix.getFormData().get('plan')).toBe('free')
            expect(await formFix.submit()).toBe(true)

            // Resetting restores default-checked on second radio and clears first
            await formFix.reset()
            expect(radios[0].checked).toBe(false)
            expect(radios[1].checked).toBe(true)
            expect(formFix.getFormData().get('plan')).toBe('pro')

            // formStateRestoreCallback restores checked state from string
            radios[0].formStateRestoreCallback('true')
            expect(radios[0].checked).toBe(true)
            radios[0].formStateRestoreCallback('false')
            expect(radios[0].checked).toBe(false)
        })
    })
})
