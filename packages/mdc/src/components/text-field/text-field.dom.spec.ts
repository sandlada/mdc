// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { GlobalMDCContextProvider } from '../../utils/context-provider'
import { createFormFixture, fixture, pressKey } from '../../utils/testing/fixture'
import './text-field'
import type { MDCTextField } from './text-field'
import type { MDCField } from '../field/field'

describe('mdc-text-field (DOM)', () => {
    it('renders label and reflects value changes on input and change', async () => {
        const el = await fixture<MDCTextField>(html`<mdc-text-field label="Email"></mdc-text-field>`)
        const onInput = vi.fn()
        const onChange = vi.fn()
        el.addEventListener('input', onInput)
        el.addEventListener('change', onChange)

        const input = el.shadowRoot?.querySelector('input')
        expect(input).not.toBeNull()

        if (input) {
            input.value = 'test@example.com'
            input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
            input.dispatchEvent(new Event('change', { bubbles: true }))
        }
        await el.updateComplete

        expect(el.value).toBe('test@example.com')
        expect(onInput).toHaveBeenCalledTimes(1)
        expect(onChange).toHaveBeenCalledTimes(1)

        const field = el.shadowRoot?.querySelector('mdc-field') as MDCField
        expect(field.populated).toBe(true)
    })

    it('marks inner input as disabled when disabled attribute is set', async () => {
        const el = await fixture<MDCTextField>(html`<mdc-text-field disabled></mdc-text-field>`)
        const input = el.shadowRoot?.querySelector('input')
        expect(input?.disabled).toBe(true)
    })

    it('shows clear button when clearable and populated, and clears on click', async () => {
        const el = await fixture<MDCTextField>(html`<mdc-text-field label="Search" value="hello" clearable></mdc-text-field>`)
        const onInput = vi.fn()
        const onChange = vi.fn()
        el.addEventListener('input', onInput)
        el.addEventListener('change', onChange)

        const clearBtn = el.shadowRoot?.querySelector('.clear-button') as HTMLButtonElement | null
        expect(clearBtn).not.toBeNull()

        clearBtn?.click()
        await el.updateComplete

        expect(el.value).toBe('')
        expect(onInput).toHaveBeenCalledTimes(1)
        expect(onChange).toHaveBeenCalledTimes(1)
        expect(el.shadowRoot?.querySelector('.clear-button')).toBeNull()
    })

    it('computes counter text from value length and maxlength', async () => {
        const el = await fixture<MDCTextField>(html`
            <mdc-text-field label="Bio" counter maxlength="20" value="hello"></mdc-text-field>
        `)
        const field = el.shadowRoot?.querySelector('mdc-field') as MDCField
        expect(field.counterText).toBe('5 / 20')
    })

    it('renders textarea and configures multiline + resizable on mdc-field', async () => {
        const el = await fixture<MDCTextField>(html`
            <mdc-text-field variant="outlined" label="Notes" type="textarea" rows="4"></mdc-text-field>
        `)
        const textarea = el.shadowRoot?.querySelector('textarea')
        expect(textarea).not.toBeNull()
        expect(Number(textarea?.rows)).toBe(4)

        const field = el.shadowRoot?.querySelector('mdc-field') as MDCField
        expect(field.variant).toBe('outlined')
        expect(field.multiline).toBe(true)
        expect(field.resizable).toBe(true)
    })

    it('propagates error state and errorText to mdc-field', async () => {
        const el = await fixture<MDCTextField>(html`
            <mdc-text-field label="Username" error error-text="Required field"></mdc-text-field>
        `)
        const field = el.shadowRoot?.querySelector('mdc-field') as MDCField
        expect(field.invalid).toBe(true)
        expect(field.errorText).toBe('Required field')
    })

    it('resets value to initial attribute value on reset()', async () => {
        const el = await fixture<MDCTextField>(html`<mdc-text-field value="initial"></mdc-text-field>`)
        el.value = 'modified'
        await el.updateComplete
        expect(el.value).toBe('modified')

        el.reset()
        await el.updateComplete
        expect(el.value).toBe('initial')
    })

    it('hides placeholder while label is resting and reveals it on focus', async () => {
        const el = await fixture<MDCTextField>(html`
            <mdc-text-field label="With placeholder" placeholder="placeholder@domain.com"></mdc-text-field>
        `)
        const input = el.shadowRoot?.querySelector('input') as HTMLInputElement
        expect(input.classList.contains('hide-placeholder')).toBe(true)

        input.dispatchEvent(new Event('focus'))
        await el.updateComplete
        expect(input.classList.contains('hide-placeholder')).toBe(false)

        input.dispatchEvent(new Event('blur'))
        await el.updateComplete
        expect(input.classList.contains('hide-placeholder')).toBe(true)
    })

    it('supports soft-disabled without disabling native input and applies disabled-cursor', async () => {
        const el = await fixture<MDCTextField>(html`
            <mdc-text-field soft-disabled disabled-cursor value="hello" clearable></mdc-text-field>
        `)
        const input = el.shadowRoot!.querySelector('input')!
        expect(input.disabled).toBe(false)
        expect(input.readOnly).toBe(true)
        expect(input.getAttribute('aria-disabled')).toBe('true')
        expect(el.shadowRoot!.querySelector('.clear-button')).toBeNull()
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
        expect(getComputedStyle(input).cursor).toBe('not-allowed')
    })

    describe('Focus & ARIA', () => {
        it('delegates focus() and blur() to inner input or textarea', async () => {
            const el = await fixture<MDCTextField>(html`<mdc-text-field label="Name"></mdc-text-field>`)
            const input = el.shadowRoot!.querySelector('input')!

            el.focus()
            expect(el.shadowRoot!.activeElement).toBe(input)
            el.blur()
            expect(el.shadowRoot!.activeElement).toBeNull()

            const area = await fixture<MDCTextField>(html`<mdc-text-field type="textarea" label="Bio"></mdc-text-field>`)
            const textarea = area.shadowRoot!.querySelector('textarea')!
            area.focus()
            expect(area.shadowRoot!.activeElement).toBe(textarea)
        })

        it('sets aria-label, aria-invalid, and aria-disabled on inner input', async () => {
            const el = await fixture<MDCTextField>(html`
                <mdc-text-field label="Email" error error-text="Invalid" required></mdc-text-field>
            `)
            const input = el.shadowRoot!.querySelector('input')!
            expect(input.getAttribute('aria-label')).toBe('Email')
            expect(input.getAttribute('aria-invalid')).toBe('true')
            expect(input.required).toBe(true)

            el.softDisabled = true
            await el.updateComplete
            expect(input.getAttribute('aria-disabled')).toBe('true')
        })

        it('gives clear button an accessible aria-label', async () => {
            const el = await fixture<MDCTextField>(html`<mdc-text-field value="abc" clearable></mdc-text-field>`)
            const clearBtn = el.shadowRoot!.querySelector('.clear-button')!
            expect(clearBtn.getAttribute('aria-label')).toBe('Clear text')
        })
    })

    describe('Password toggle & autosize textarea', () => {
        afterEach(() => {
            GlobalMDCContextProvider.reset()
        })

        it('renders accessible password toggle mdc-icon-button with localized aria-label and aria-pressed', async () => {
            GlobalMDCContextProvider.attach({
                locale: 'zh-CN',
                messages: {
                    textField: {
                        showPassword: '显示密码',
                        hidePassword: '隐藏密码',
                    },
                },
            })

            const el = await fixture<MDCTextField>(html`
                <mdc-text-field label="Password" type="password" toggle-password value="secret"></mdc-text-field>
            `)
            const input = el.shadowRoot!.querySelector('input')!
            const toggle = el.shadowRoot!.querySelector('.password-toggle') as HTMLElement

            expect(input.type).toBe('password')
            expect(toggle).not.toBeNull()
            expect(toggle.tagName).toBe('MDC-ICON-BUTTON')
            expect(toggle.getAttribute('aria-label')).toBe('显示密码')
            expect(toggle.getAttribute('aria-pressed')).toBe('false')

            toggle.click()
            await el.updateComplete

            expect(input.type).toBe('text')
            expect(toggle.getAttribute('aria-label')).toBe('隐藏密码')
            expect(toggle.getAttribute('aria-pressed')).toBe('true')

            // Switching away from password hides toggle and resets visibility
            el.type = 'text'
            await el.updateComplete
            expect(el.shadowRoot!.querySelector('.password-toggle')).toBeNull()
        })

        it('resets password visibility when reset() is called', async () => {
            const el = await fixture<MDCTextField>(html`
                <mdc-text-field label="Password" type="password" toggle-password value="secret"></mdc-text-field>
            `)
            const input = el.shadowRoot!.querySelector('input')!
            const toggle = el.shadowRoot!.querySelector('.password-toggle') as HTMLElement

            toggle.click()
            await el.updateComplete
            expect(input.type).toBe('text')
            expect(toggle.getAttribute('aria-pressed')).toBe('true')

            el.reset()
            await el.updateComplete
            expect(input.type).toBe('password')
            expect(toggle.getAttribute('aria-pressed')).toBe('false')
        })

        it('applies autosize class and min-rows / max-rows bounds on textarea', async () => {
            const el = await fixture<MDCTextField>(html`
                <mdc-text-field label="Bio" type="textarea" autosize min-rows="3" max-rows="7"></mdc-text-field>
            `)
            const textarea = el.shadowRoot!.querySelector('textarea')!
            const field = el.shadowRoot!.querySelector('mdc-field') as MDCField

            expect(textarea.classList.contains('autosize')).toBe(true)
            expect(Number(textarea.rows)).toBe(3)
            expect(textarea.style.minHeight).toBe('calc(3 * var(--_input-text-leading))')
            expect(textarea.style.maxHeight).toBe('calc(7 * var(--_input-text-leading))')
            expect(field.multiline).toBe(true)
            expect(field.resizable).toBe(false)
        })
    })

    describe('Variants, slots, counter, selection & numeric/date APIs', () => {
        it('supports filled and outlined variants, prefix/suffix text, supporting text, and slots', async () => {
            const el = await fixture<MDCTextField>(html`
                <mdc-text-field
                    variant="outlined"
                    label="Price"
                    prefix-text="$"
                    suffix-text="USD"
                    supporting-text="Enter amount"
                >
                    <span slot="leading-icon">L</span>
                    <span slot="prefix">P</span>
                    <span slot="trailing-icon">T</span>
                    <span slot="supporting-text">Help</span>
                    <span slot="counter">0/10</span>
                </mdc-text-field>
            `)
            const field = el.shadowRoot!.querySelector('mdc-field') as MDCField
            expect(field.variant).toBe('outlined')
            expect(field.prefixText).toBe('$')
            expect(field.suffixText).toBe('USD')
            expect(field.supportingText).toBe('Enter amount')

            el.variant = 'filled'
            await el.updateComplete
            expect(field.variant).toBe('filled')

            expect(el.querySelector('[slot="leading-icon"]')?.textContent).toBe('L')
            expect(el.querySelector('[slot="prefix"]')?.textContent).toBe('P')
            expect(el.querySelector('[slot="trailing-icon"]')?.textContent).toBe('T')
            expect(el.querySelector('[slot="supporting-text"]')?.textContent).toBe('Help')
            expect(el.querySelector('[slot="counter"]')?.textContent).toBe('0/10')
        })

        it('computes counterText for counter without maxlength and custom counter-text', async () => {
            const el = await fixture<MDCTextField>(html`<mdc-text-field counter value="abcd"></mdc-text-field>`)
            expect(el.getComputedCounterText()).toBe('4')

            el.counterText = 'Custom 4'
            await el.updateComplete
            expect(el.getComputedCounterText()).toBe('Custom 4')

            el.counterText = ''
            el.counter = false
            await el.updateComplete
            expect(el.getComputedCounterText()).toBe('')
        })

        it('supports select(), setSelectionRange(), setRangeText(), and selection properties', async () => {
            const el = await fixture<MDCTextField>(html`<mdc-text-field value="hello world"></mdc-text-field>`)
            const onSelect = vi.fn()
            el.addEventListener('select', onSelect)

            el.select()
            expect(onSelect).toHaveBeenCalledTimes(1)

            el.setSelectionRange(0, 5, 'forward')
            expect(el.selectionStart).toBe(0)
            expect(el.selectionEnd).toBe(5)
            expect(el.selectionDirection).toBe('forward')

            el.selectionStart = 2
            el.selectionEnd = 4
            el.selectionDirection = 'backward'
            expect(el.selectionStart).toBe(2)
            expect(el.selectionEnd).toBe(4)

            el.setRangeText('XY', 0, 2, 'select')
            expect(el.value).toBe('XYllo world')

            el.setRangeText('Z', 2, 5)
            expect(el.value).toBe('XYZ world')

            el.setSelectionRange(0, 3)
            el.setRangeText('ABC')
            expect(el.value).toBe('ABC world')
        })

        it('supports stepUp(), stepDown(), valueAsNumber, valueAsDate, and custom labels', async () => {
            const num = await fixture<MDCTextField>(html`
                <mdc-text-field type="number" min="0" max="10" step="2" value="4" clearable clear-label="Wipe"></mdc-text-field>
            `)
            expect(num.valueAsNumber).toBe(4)
            num.stepUp()
            expect(num.value).toBe('6')
            num.stepDown()
            expect(num.value).toBe('4')
            num.valueAsNumber = 8
            expect(num.value).toBe('8')
            expect(num.shadowRoot!.querySelector('.clear-button')!.getAttribute('aria-label')).toBe('Wipe')

            const dateField = await fixture<MDCTextField>(html`<mdc-text-field type="date"></mdc-text-field>`)
            dateField.valueAsDate = new Date('2026-03-15T00:00:00Z')
            expect(dateField.value).toBe('2026-03-15')
            expect(dateField.valueAsDate?.toISOString().startsWith('2026-03-15')).toBe(true)

            const area = await fixture<MDCTextField>(html`<mdc-text-field type="textarea" value="42"></mdc-text-field>`)
            expect(area.valueAsNumber).toBe(42)
            expect(area.valueAsDate).toBeNull()

            const pw = await fixture<MDCTextField>(html`
                <mdc-text-field type="password" toggle-password show-password-label="Reveal" hide-password-label="Mask"></mdc-text-field>
            `)
            const toggle = pw.shadowRoot!.querySelector('.password-toggle') as HTMLElement
            expect(toggle.getAttribute('aria-label')).toBe('Reveal')
            toggle.click()
            await pw.updateComplete
            expect(toggle.getAttribute('aria-label')).toBe('Mask')
        })
    })

    describe('Soft-disabled keyboard/input blocking & Form validation', () => {
        it('blocks printable keydown, input, change, and password toggle when soft-disabled', async () => {
            const el = await fixture<MDCTextField>(html`
                <mdc-text-field type="password" toggle-password soft-disabled value="secret"></mdc-text-field>
            `)
            const input = el.shadowRoot!.querySelector('input')!
            const onChange = vi.fn()
            el.addEventListener('change', onChange)

            const charKey = pressKey(input, 'a')
            expect(charKey.defaultPrevented).toBe(true)

            const navKey = pressKey(input, 'ArrowLeft')
            expect(navKey.defaultPrevented).toBe(false)

            const shortcutKey = pressKey(input, 'a', { ctrlKey: true })
            expect(shortcutKey.defaultPrevented).toBe(false)

            input.value = 'hacked'
            const inputEv = new Event('input', { bubbles: true, cancelable: true, composed: true })
            input.dispatchEvent(inputEv)
            input.dispatchEvent(new Event('change', { bubbles: true }))
            expect(inputEv.defaultPrevented).toBe(true)
            expect(input.value).toBe('secret')
            expect(el.value).toBe('secret')
            expect(onChange).not.toHaveBeenCalled()

            const toggle = el.shadowRoot!.querySelector('.password-toggle') as HTMLElement
            toggle.click()
            await el.updateComplete
            expect(input.type).toBe('password')
        })

        it('validates required, minlength, maxlength, pattern, step, and textarea via createFormFixture', async () => {
            const requiredForm = await createFormFixture<MDCTextField>(html`
                <mdc-text-field name="username" required auto-validate></mdc-text-field>
            `)
            const input = requiredForm.element.shadowRoot!.querySelector('input')!
            input.dispatchEvent(new Event('blur'))
            await requiredForm.element.updateComplete
            expect(requiredForm.element.isInvalid()).toBe(true)
            expect(requiredForm.element.getErrorText()).not.toBe('')
            expect(await requiredForm.submit()).toBe(false)

            requiredForm.element.value = 'alice'
            await requiredForm.element.updateComplete
            expect(requiredForm.element.checkValidity()).toBe(true)
            expect(requiredForm.element.getErrorText()).toBe('')
            expect(requiredForm.getFormData().get('username')).toBe('alice')
            expect(await requiredForm.submit()).toBe(true)

            await requiredForm.reset()
            expect(requiredForm.element.value).toBe('')

            // Pattern & number step validation
            const patternField = await fixture<MDCTextField>(html`
                <mdc-text-field pattern="[0-9]{3}" value="abc"></mdc-text-field>
            `)
            expect(patternField.checkValidity()).toBe(false)
            expect(patternField.validity.patternMismatch).toBe(true)
            patternField.value = '123'
            await patternField.updateComplete
            expect(patternField.checkValidity()).toBe(true)

            const stepField = await fixture<MDCTextField>(html`
                <mdc-text-field type="number" min="0" max="10" step="2" value="3"></mdc-text-field>
            `)
            expect(stepField.checkValidity()).toBe(false)
            expect(stepField.validity.stepMismatch).toBe(true)
            stepField.value = '4'
            await stepField.updateComplete
            expect(stepField.checkValidity()).toBe(true)

            // Minlength & maxlength on dirty rendered input
            const lenField = await fixture<MDCTextField>(html`
                <mdc-text-field minlength="3" maxlength="5"></mdc-text-field>
            `)
            const lenInput = lenField.shadowRoot!.querySelector('input')!
            lenInput.value = 'ab'
            lenInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
            await lenField.updateComplete
            expect(lenField.checkValidity()).toBe(false)
            expect(lenField.validity.tooShort).toBe(true)

            // Textarea validation + formDisabledCallback + formStateRestoreCallback
            const areaForm = await createFormFixture<MDCTextField>(html`
                <mdc-text-field name="bio" type="textarea" required value="initial"></mdc-text-field>
            `)
            expect(areaForm.element.checkValidity()).toBe(true)
            areaForm.element.value = ''
            await areaForm.element.updateComplete
            expect(areaForm.element.checkValidity()).toBe(false)

            areaForm.element.formStateRestoreCallback('restored bio')
            await areaForm.element.updateComplete
            expect(areaForm.element.value).toBe('restored bio')

            areaForm.element.formDisabledCallback(true)
            await areaForm.element.updateComplete
            expect(areaForm.element.disabled).toBe(true)
            areaForm.element.formDisabledCallback(false)
            await areaForm.element.updateComplete
            expect(areaForm.element.disabled).toBe(false)
        })
    })
})
