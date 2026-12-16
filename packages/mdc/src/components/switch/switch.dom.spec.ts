// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { createFormFixture, fixture, pressKey } from '../../utils/testing/fixture'
import '../focus-ring/focus-ring'
import type { MDCFocusRing } from '../focus-ring/focus-ring'
import '../ripple/ripple'
import type { MDCRipple } from '../ripple/ripple'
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

    it('toggles selected on input change, host click, and redispatches change event', async () => {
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

        // Clicking host activates the inner input
        el.click()
        await el.updateComplete
        expect(el.selected).toBe(false)
    })

    it('respects preventDefault() on host change/input listeners without breaking state', async () => {
        const el = await fixture<MDCSwitch>('<mdc-switch></mdc-switch>')
        const input = el.shadowRoot!.querySelector('input')!

        el.addEventListener('change', (e) => e.preventDefault())
        el.addEventListener('input', (e) => e.preventDefault())

        input.checked = true
        const inputEv = new Event('input', { bubbles: true, cancelable: true, composed: true })
        input.dispatchEvent(inputEv)
        const changeEv = new Event('change', { bubbles: true, cancelable: true })
        input.dispatchEvent(changeEv)
        await el.updateComplete

        expect(el.selected).toBe(true)
        expect(changeEv.defaultPrevented).toBe(true)
    })

    it('does not toggle when disabled and ignores host click', async () => {
        const el = await fixture<MDCSwitch>('<mdc-switch disabled></mdc-switch>')
        const input = el.shadowRoot!.querySelector('input')!

        expect(input.disabled).toBe(true)
        input.click()
        el.click()
        await el.updateComplete

        expect(el.selected).toBe(false)
    })

    it('renders icons according to hide-selected-icon, show-unselected-icon, and custom slots', async () => {
        const el = await fixture<MDCSwitch>(html`
            <mdc-switch selected show-unselected-icon>
                <span slot="icon-selected">ON</span>
                <span slot="icon-unselected">OFF</span>
            </mdc-switch>
        `)
        const selectedSlot = el.shadowRoot!.querySelector('slot.icon-selected') as HTMLSlotElement
        expect(selectedSlot).not.toBeNull()
        expect(selectedSlot.assignedElements()[0]?.textContent).toBe('ON')

        el.hideSelectedIcon = true
        await el.updateComplete
        expect(el.shadowRoot!.querySelector('.icon-selected')).toBeNull()

        el.selected = false
        await el.updateComplete
        const unselectedSlot = el.shadowRoot!.querySelector('slot.icon-unselected') as HTMLSlotElement
        expect(unselectedSlot).not.toBeNull()
        expect(unselectedSlot.assignedElements()[0]?.textContent).toBe('OFF')
    })

    it('supports soft-disabled without disabling native input, blocks input/change/click, and applies disabled-cursor', async () => {
        const el = await fixture<MDCSwitch>('<mdc-switch soft-disabled disabled-cursor></mdc-switch>')
        const onChange = vi.fn()
        el.addEventListener('change', onChange)

        const input = el.shadowRoot!.querySelector('input')!
        expect(input.disabled).toBe(false)
        expect(input.getAttribute('aria-disabled')).toBe('true')
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
        expect(getComputedStyle(input).cursor).toBe('not-allowed')

        input.click()
        el.click()
        input.checked = true
        const inputEv = new Event('input', { bubbles: true, cancelable: true, composed: true })
        input.dispatchEvent(inputEv)
        input.dispatchEvent(new Event('change', { bubbles: true }))
        await el.updateComplete

        expect(inputEv.defaultPrevented).toBe(true)
        expect(input.checked).toBe(false)
        expect(el.selected).toBe(false)
        expect(onChange).not.toHaveBeenCalled()
    })

    describe('Keyboard, Pointer, Focus & ARIA', () => {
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

        it('tracks pointer hover and keyboard focus visuals including clearing on disabled/focusout', async () => {
            const el = await fixture<MDCSwitch>('<mdc-switch></mdc-switch>')
            const ripple = el.shadowRoot!.querySelector('mdc-ripple') as MDCRipple
            const focusRing = el.shadowRoot!.querySelector('mdc-focus-ring') as MDCFocusRing

            // Pointer hover updates ripple
            el.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }))
            expect(ripple.hovered).toBe(true)
            el.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }))
            expect(ripple.hovered).toBe(false)

            // Modifier key does not enter keyboard mode; plain Tab/Space does
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }))
            el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
            el.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
            await Promise.resolve()

            // Now enter keyboard mode with Space / Tab
            pressKey(el, ' ')
            pressKey(el, 'ArrowUp')
            el.focus()
            el.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
            await Promise.resolve()
            expect(focusRing.focused).toBe(true)
            expect(ripple.focused).toBe(true)

            // Disabling clears keyboard visuals and ripple states
            el.disabled = true
            await el.updateComplete
            const updatedRipple = el.shadowRoot!.querySelector('mdc-ripple') as MDCRipple
            expect(focusRing.focused).toBe(false)
            expect(updatedRipple.focused).toBe(false)
            expect(updatedRipple.hovered).toBe(false)

            // Pointerenter while disabled is ignored
            el.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }))
            expect(updatedRipple.hovered).toBe(false)

            // Soft-disabled visual keydown keeps focus ring active on Tab, clears on focusout
            el.disabled = false
            el.softDisabled = true
            await el.updateComplete
            pressKey(el, 'Tab')
            await Promise.resolve()
            expect(focusRing.focused).toBe(true)

            el.blur()
            el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
            await Promise.resolve()
            expect(focusRing.focused).toBe(false)
        })

        it('blocks Space key activation while allowing navigation keys when soft-disabled', async () => {
            const el = await fixture<MDCSwitch>('<mdc-switch soft-disabled></mdc-switch>')
            const input = el.shadowRoot!.querySelector('input')!

            const spaceEvent = pressKey(input, ' ')
            expect(spaceEvent.defaultPrevented).toBe(true)
            expect(el.selected).toBe(false)

            const tabEvent = pressKey(input, 'Tab')
            expect(tabEvent.defaultPrevented).toBe(false)

            const shortcutEvent = pressKey(input, ' ', { ctrlKey: true })
            expect(shortcutEvent.defaultPrevented).toBe(false)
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

    describe('Form integration', () => {
        it('submits value in FormData only when selected and omits when unselected', async () => {
            const formFixture = await createFormFixture<MDCSwitch>(html`
                <mdc-switch name="notifications" value="enabled"></mdc-switch>
            `)
            expect(formFixture.getFormData().get('notifications')).toBeNull()

            formFixture.element.selected = true
            await formFixture.element.updateComplete
            expect(formFixture.getFormData().get('notifications')).toBe('enabled')
        })

        it('validates required state with checkValidity(), reportValidity(), and form submit', async () => {
            const formFixture = await createFormFixture<MDCSwitch>(html`
                <mdc-switch name="terms" required></mdc-switch>
            `)
            const onInvalid = vi.fn()
            formFixture.element.addEventListener('invalid', onInvalid)

            expect(formFixture.element.checkValidity()).toBe(false)
            expect(formFixture.element.validity.valueMissing).toBe(true)
            expect(formFixture.element.reportValidity()).toBe(false)
            expect(onInvalid).toHaveBeenCalledTimes(2)
            expect(await formFixture.submit()).toBe(false)

            formFixture.element.selected = true
            await formFixture.element.updateComplete
            expect(formFixture.element.checkValidity()).toBe(true)
            expect(formFixture.element.validity.valid).toBe(true)
            expect(await formFixture.submit()).toBe(true)
        })

        it('resets to default-selected state on form.reset() and restores form state', async () => {
            const formFixture = await createFormFixture<MDCSwitch>(html`
                <mdc-switch name="autosave" default-selected selected></mdc-switch>
            `)
            formFixture.element.selected = false
            await formFixture.element.updateComplete
            expect(formFixture.element.selected).toBe(false)

            await formFixture.reset()
            expect(formFixture.element.selected).toBe(true)

            formFixture.element.formStateRestoreCallback('false')
            await formFixture.element.updateComplete
            expect(formFixture.element.selected).toBe(false)

            formFixture.element.formStateRestoreCallback('true')
            await formFixture.element.updateComplete
            expect(formFixture.element.selected).toBe(true)
        })
    })
})
