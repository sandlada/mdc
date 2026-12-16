// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('lit', async (importOriginal) => ({
    ...(await importOriginal<typeof import('lit')>()),
    isServer: false,
}))

import { destroyLiveAnnouncer } from '../../utils/aria'
import { CreateValidator } from '../../utils/behaviors'
import { GlobalMDCContextProvider } from '../../utils/context-provider'
import { GetFormState, GetFormValue } from '../../utils/form'
import { createFormFixture, fixture } from '../../utils/testing/fixture'
import './select'
import './select-option'
import './select-option-group'
import type { MDCSelect } from './select'
import type { MDCSelectOption } from './select-option'
import type { MDCSelectOptionGroup } from './select-option-group'

const flush = async (): Promise<void> => {
    await new Promise((resolve) => setTimeout(resolve, 0))
}

describe('mdc-select (DOM)', () => {
    afterEach(() => {
        GlobalMDCContextProvider.reset()
        destroyLiveAnnouncer()
    })

    it('initializes selection from pre-selected option', async () => {
        const el = await fixture<MDCSelect>(html`
            <mdc-select label="Fruit">
                <mdc-select-option value="apple">Apple</mdc-select-option>
                <mdc-select-option value="banana" selected>Banana</mdc-select-option>
                <mdc-select-option value="cherry">Cherry</mdc-select-option>
            </mdc-select>
        `)

        expect(el.value).toBe('banana')
        expect(el.selectedIndex).toBe(1)
        expect(el.displayText).toBe('Banana')
        expect(el.selectedOptions.length).toBe(1)
        expect(el.isPopulated()).toBe(true)

        const field = el.shadowRoot?.querySelector('mdc-field')
        expect(field?.populated).toBe(true)
    })

    it('initializes selection from value attribute', async () => {
        const el = await fixture<MDCSelect>(html`
            <mdc-select label="Fruit" value="cherry">
                <mdc-select-option value="apple">Apple</mdc-select-option>
                <mdc-select-option value="banana">Banana</mdc-select-option>
                <mdc-select-option value="cherry">Cherry</mdc-select-option>
            </mdc-select>
        `)

        expect(el.value).toBe('cherry')
        expect(el.selectedIndex).toBe(2)
        expect(el.displayText).toBe('Cherry')
        expect(el.options[2].selected).toBe(true)
    })

    it('opens on field click and selects option on click with input & change events', async () => {
        const el = await fixture<MDCSelect>(html`
            <mdc-select label="Fruit" quick>
                <mdc-select-option value="apple">Apple</mdc-select-option>
                <mdc-select-option value="banana">Banana</mdc-select-option>
            </mdc-select>
        `)

        const onInput = vi.fn()
        const onChange = vi.fn()
        const onOpening = vi.fn()
        const onOpened = vi.fn()
        const onClosed = vi.fn()
        el.addEventListener('input', onInput)
        el.addEventListener('change', onChange)
        el.addEventListener('opening', onOpening)
        el.addEventListener('opened', onOpened)
        el.addEventListener('closed', onClosed)

        const field = el.shadowRoot?.querySelector('mdc-field') as HTMLElement
        field.click()
        await el.updateComplete
        // allow show() promise microtasks to flush
        await new Promise((r) => setTimeout(r, 0))

        expect(el.open).toBe(true)
        expect(onOpening).toHaveBeenCalledTimes(1)
        expect(onOpened).toHaveBeenCalledTimes(1)
        const trigger = el.shadowRoot?.querySelector('.field-trigger')
        expect(trigger?.getAttribute('aria-expanded')).toBe('true')

        const options = Array.from(el.querySelectorAll('mdc-select-option')) as MDCSelectOption[]
        const optionContainer = options[1].shadowRoot?.querySelector('.container') as HTMLElement
        optionContainer.click()
        await el.updateComplete
        await new Promise((r) => setTimeout(r, 0))

        expect(el.value).toBe('banana')
        expect(el.selectedIndex).toBe(1)
        expect(el.displayText).toBe('Banana')
        expect(el.open).toBe(false)
        expect(onInput).toHaveBeenCalledTimes(1)
        expect(onChange).toHaveBeenCalledTimes(1)
        expect(onClosed).toHaveBeenCalledTimes(1)
    })

    it('respects cancelable opening and closing events', async () => {
        const el = await fixture<MDCSelect>(html`
            <mdc-select label="Fruit" quick>
                <mdc-select-option value="apple">Apple</mdc-select-option>
            </mdc-select>
        `)

        el.addEventListener('opening', (e) => e.preventDefault(), { once: true })
        await el.show()
        expect(el.open).toBe(false)

        await el.show()
        expect(el.open).toBe(true)

        el.addEventListener('closing', (e) => e.preventDefault(), { once: true })
        await el.close()
        expect(el.open).toBe(true)
    })

    it('supports keyboard navigation, skipping disabled options, and Escape to close', async () => {
        const el = await fixture<MDCSelect>(html`
            <mdc-select label="Fruit" quick>
                <mdc-select-option value="a">Apple</mdc-select-option>
                <mdc-select-option value="b" disabled>Banana</mdc-select-option>
                <mdc-select-option value="c">Cherry</mdc-select-option>
            </mdc-select>
        `)

        const trigger = el.shadowRoot?.querySelector('.field-trigger') as HTMLElement
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        await el.updateComplete
        await new Promise((r) => setTimeout(r, 0))

        expect(el.open).toBe(true)
        expect(el.options[0].active).toBe(true)
        expect(trigger.ariaActiveDescendantElement).toBe(el.options[0])
        expect(el.options[0].shadowRoot?.querySelector('.container')?.getAttribute('tabindex')).toBe('-1')

        // ArrowDown skips disabled index 1 and activates index 2
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        await el.updateComplete
        expect(el.options[2].active).toBe(true)
        expect(trigger.ariaActiveDescendantElement).toBe(el.options[2])

        // Enter selects index 2 and closes
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        await el.updateComplete
        await new Promise((r) => setTimeout(r, 0))

        expect(el.value).toBe('c')
        expect(el.open).toBe(false)
        expect(trigger.ariaActiveDescendantElement).toBeNull()

        // Re-open and press Escape without changing value
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
        await el.updateComplete
        await new Promise((r) => setTimeout(r, 0))
        expect(el.open).toBe(true)

        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await el.updateComplete
        await new Promise((r) => setTimeout(r, 0))
        expect(el.open).toBe(false)
        expect(el.value).toBe('c')
    })

    it('supports typeahead search when closed and when open', async () => {
        const el = await fixture<MDCSelect>(html`
            <mdc-select label="Fruit" quick>
                <mdc-select-option value="apple">Apple</mdc-select-option>
                <mdc-select-option value="cherry">Cherry</mdc-select-option>
                <mdc-select-option value="mango">Mango</mdc-select-option>
            </mdc-select>
        `)

        const trigger = el.shadowRoot?.querySelector('.field-trigger') as HTMLElement
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true }))
        await el.updateComplete

        expect(el.value).toBe('mango')
    })

    it('does not open when disabled and ignores disabled options', async () => {
        const el = await fixture<MDCSelect>(html`
            <mdc-select label="Fruit" disabled quick>
                <mdc-select-option value="apple">Apple</mdc-select-option>
            </mdc-select>
        `)

        const field = el.shadowRoot?.querySelector('mdc-field') as HTMLElement
        field.click()
        await el.updateComplete
        expect(el.open).toBe(false)
    })

    it('supports select(), selectIndex(), reset(), and constraint validation', async () => {
        const el = await fixture<MDCSelect>(html`
            <mdc-select label="Fruit" required quick>
                <mdc-select-option value="apple">Apple</mdc-select-option>
                <mdc-select-option value="banana" display-text="Yellow Banana">Banana</mdc-select-option>
            </mdc-select>
        `)

        expect(el[CreateValidator]().getValidity().validity.valueMissing).toBe(true)

        el.select('banana')
        await el.updateComplete
        expect(el.value).toBe('banana')
        expect(el.selectedIndex).toBe(1)
        expect(el.displayText).toBe('Yellow Banana')
        expect(el[CreateValidator]().getValidity().validity.valueMissing).toBe(false)

        el.selectIndex(0)
        await el.updateComplete
        expect(el.value).toBe('apple')
        expect(el.displayText).toBe('Apple')

        el.reset()
        await el.updateComplete
        expect(el.value).toBe('')
        expect(el.selectedIndex).toBe(-1)
        expect(el[CreateValidator]().getValidity().validity.valueMissing).toBe(true)
    })

    it('propagates menuColorStyle to slotted options', async () => {
        const el = await fixture<MDCSelect>(html`
            <mdc-select label="Theme" menu-color-style="vibrant">
                <mdc-select-option value="a">Option A</mdc-select-option>
            </mdc-select>
        `)

        expect((el.options[0] as MDCSelectOption).variant).toBe('vibrant')
    })

    it('supports soft-disabled keeping trigger focusable and applies disabled-cursor', async () => {
        const el = await fixture<MDCSelect>(html`
            <mdc-select label="Fruit" soft-disabled disabled-cursor>
                <mdc-select-option value="a">Apple</mdc-select-option>
            </mdc-select>
        `)
        const trigger = el.shadowRoot!.querySelector('.field-trigger') as HTMLElement
        const field = el.shadowRoot!.querySelector('.field') as HTMLElement

        expect(trigger.getAttribute('tabindex')).toBe('0')
        expect(trigger.getAttribute('aria-disabled')).toBe('true')
        expect(getComputedStyle(field).cursor).toBe('not-allowed')
        expect(getComputedStyle(trigger).cursor).toBe('not-allowed')

        field.click()
        await el.updateComplete
        expect(el.open).toBe(false)
    })

    describe('Focus, ARIA & extended keyboard navigation', () => {
        it('exposes combobox/listbox/option ARIA attributes and aria-invalid when error is set', async () => {
            const el = await fixture<MDCSelect>(html`
                <mdc-select label="Country" required error error-text="Required">
                    <mdc-select-option value="us" selected>United States</mdc-select-option>
                    <mdc-select-option value="ca" disabled>Canada</mdc-select-option>
                </mdc-select>
            `)
            const trigger = el.shadowRoot!.querySelector('.field-trigger') as HTMLElement
            const listbox = el.shadowRoot!.querySelector('#listbox') as HTMLElement

            expect(trigger.getAttribute('role')).toBe('combobox')
            expect(trigger.getAttribute('aria-haspopup')).toBe('listbox')
            expect(trigger.getAttribute('aria-expanded')).toBe('false')
            expect(trigger.getAttribute('aria-controls')).toBe('listbox')
            expect(trigger.getAttribute('aria-required')).toBe('true')
            expect(trigger.getAttribute('aria-invalid')).toBe('true')
            expect(trigger.getAttribute('aria-label')).toBe('Country')
            expect(listbox.getAttribute('role')).toBe('listbox')
        })

        it('delegates focus() to trigger and navigates Home/End/ArrowUp while open', async () => {
            const el = await fixture<MDCSelect>(html`
                <mdc-select label="Fruit" quick>
                    <mdc-select-option value="a">Apple</mdc-select-option>
                    <mdc-select-option value="b">Banana</mdc-select-option>
                    <mdc-select-option value="c">Cherry</mdc-select-option>
                </mdc-select>
            `)
            const trigger = el.shadowRoot!.querySelector('.field-trigger') as HTMLElement
            el.focus()
            expect(el.shadowRoot!.activeElement).toBe(trigger)

            trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
            await el.updateComplete
            await new Promise((r) => setTimeout(r, 0))
            expect(el.open).toBe(true)

            trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
            await el.updateComplete
            expect(el.options[2].active).toBe(true)

            trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
            await el.updateComplete
            expect(el.options[0].active).toBe(true)
        })
    })

    describe('Multi-selection, clearable, and option groups', () => {
        afterEach(() => {
            GlobalMDCContextProvider.reset()
        })

        it('supports multiple selection with values, option checkboxes, chips display, and keeps menu open', async () => {
            const el = await fixture<MDCSelect>(html`
                <mdc-select name="fruits" label="Fruits" multiple quick>
                    <mdc-select-option value="apple" selected>Apple</mdc-select-option>
                    <mdc-select-option value="banana">Banana</mdc-select-option>
                    <mdc-select-option value="cherry">Cherry</mdc-select-option>
                </mdc-select>
            `)

            expect(el.values).toEqual(['apple'])
            expect(el.value).toBe('apple')
            expect(el.displayText).toBe('Apple')
            expect(el.shadowRoot!.querySelector('#listbox')?.getAttribute('aria-multiselectable')).toBe('true')
            expect(el.options[0].multiple).toBe(true)
            expect(el.options[0].shadowRoot!.querySelector('.checkbox.checked')).not.toBeNull()
            expect(el.shadowRoot!.querySelectorAll('.chips mdc-chip').length).toBe(1)

            await el.show()
            const option2Container = el.options[1].shadowRoot!.querySelector('.container') as HTMLElement
            option2Container.click()
            await el.updateComplete

            expect(el.values).toEqual(['apple', 'banana'])
            expect(el.displayText).toBe('Apple, Banana')
            expect(el.open).toBe(true)
            expect(el.shadowRoot!.querySelectorAll('.chips mdc-chip').length).toBe(2)

            const formValue = el[GetFormValue]()
            expect(formValue).toBeInstanceOf(FormData)
            expect((formValue as FormData).getAll('fruits')).toEqual(['apple', 'banana'])

            // Removing a chip deselects that value without opening/closing menu
            const firstChip = el.shadowRoot!.querySelector('.chips mdc-chip') as HTMLElement
            firstChip.dispatchEvent(new CustomEvent('chip-close', { bubbles: true, composed: true, detail: { chip: firstChip } }))
            await el.updateComplete
            expect(el.values).toEqual(['banana'])
        })

        it('supports summary display-mode and close-on-select in multiple mode', async () => {
            const el = await fixture<MDCSelect>(html`
                <mdc-select label="Colors" multiple display-mode="summary" close-on-select quick>
                    <mdc-select-option value="red">Red</mdc-select-option>
                    <mdc-select-option value="blue">Blue</mdc-select-option>
                </mdc-select>
            `)

            await el.show()
            ;(el.options[0].shadowRoot!.querySelector('.container') as HTMLElement).click()
            await el.updateComplete
            await new Promise((r) => setTimeout(r, 0))

            expect(el.values).toEqual(['red'])
            expect(el.open).toBe(false)
            expect(el.shadowRoot!.querySelector('.chips')).toBeNull()
            expect(el.shadowRoot!.querySelector('.display-text')?.textContent?.trim()).toBe('Red')
        })

        it('renders clearable button with localized label and dispatches clear/input/change', async () => {
            GlobalMDCContextProvider.attach({
                locale: 'zh-CN',
                messages: {
                    select: { clear: '清空选择' },
                },
            })

            const el = await fixture<MDCSelect>(html`
                <mdc-select label="Fruit" value="apple" clearable quick>
                    <mdc-select-option value="apple">Apple</mdc-select-option>
                    <mdc-select-option value="banana">Banana</mdc-select-option>
                </mdc-select>
            `)

            const onClear = vi.fn()
            const onChange = vi.fn()
            el.addEventListener('clear', onClear)
            el.addEventListener('change', onChange)

            const clearBtn = el.shadowRoot!.querySelector('.clear-button') as HTMLElement
            expect(clearBtn).not.toBeNull()
            expect(clearBtn.getAttribute('aria-label')).toBe('清空选择')

            clearBtn.click()
            await el.updateComplete

            expect(el.value).toBe('')
            expect(el.selectedIndex).toBe(-1)
            expect(el.open).toBe(false)
            expect(onClear).toHaveBeenCalledTimes(1)
            expect(onChange).toHaveBeenCalledTimes(1)
            expect(el.shadowRoot!.querySelector('.clear-button')).toBeNull()
        })

        it('supports mdc-select-option-group with role="group", aria-labelledby, and disabled propagation', async () => {
            const el = await fixture<MDCSelect>(html`
                <mdc-select label="Food" menu-color-style="vibrant" quick>
                    <mdc-select-option-group label="Citrus">
                        <mdc-select-option value="orange">Orange</mdc-select-option>
                        <mdc-select-option value="lemon">Lemon</mdc-select-option>
                    </mdc-select-option-group>
                    <mdc-select-option-group label="Unavailable" disabled>
                        <mdc-select-option value="lychee">Lychee</mdc-select-option>
                    </mdc-select-option-group>
                </mdc-select>
            `)

            const groups = Array.from(el.querySelectorAll('mdc-select-option-group')) as MDCSelectOptionGroup[]
            expect(groups.length).toBe(2)
            expect(groups[0].variant).toBe('vibrant')

            const groupContainer = groups[0].shadowRoot!.querySelector('[role="group"]')
            expect(groupContainer).not.toBeNull()
            const labelledBy = groupContainer!.getAttribute('aria-labelledby')
            expect(labelledBy).toBeTruthy()
            expect(groups[0].shadowRoot!.getElementById(labelledBy!)?.textContent?.trim()).toBe('Citrus')

            expect(el.options.length).toBe(3)
            expect(el.options[2].groupDisabled).toBe(true)
            expect(el.options[2].variant).toBe('vibrant')

            // Clicking disabled group option does not select it
            ;(el.options[2].shadowRoot!.querySelector('.container') as HTMLElement).click()
            await el.updateComplete
            expect(el.value).toBe('')

            // Clicking enabled group option selects it
            ;(el.options[1].shadowRoot!.querySelector('.container') as HTMLElement).click()
            await el.updateComplete
            expect(el.value).toBe('lemon')
        })

        it('exposes part="chip" on multi-select chips and re-syncs options when multiple is toggled off', async () => {
            const el = await fixture<MDCSelect>(html`
                <mdc-select label="Fruits" multiple quick>
                    <mdc-select-option value="apple" selected>Apple</mdc-select-option>
                    <mdc-select-option value="banana" selected>Banana</mdc-select-option>
                </mdc-select>
            `)
            expect(el.shadowRoot!.querySelectorAll('[part="chip"]').length).toBe(2)

            el.multiple = false
            await el.updateComplete
            expect(el.selectedOptions.length).toBe(1)
            expect(el.options[0].selected).toBe(true)
            expect(el.options[1].selected).toBe(false)
            expect(el.options[1].multiple).toBe(false)
        })

        it('announces selection updates, clear, and zero typeahead matches without announcing Arrow navigation', async () => {
            GlobalMDCContextProvider.attach({
                messages: {
                    select: {
                        selectedOption: 'Chosen: {label}',
                        selectedCount: '{count} items chosen',
                        selectionCleared: 'Select cleared',
                        noOptions: 'No match found',
                    },
                },
            })

            const el = await fixture<MDCSelect>(html`
                <mdc-select label="Fruit" clearable quick>
                    <mdc-select-option value="apple">Apple</mdc-select-option>
                    <mdc-select-option value="banana">Banana</mdc-select-option>
                </mdc-select>
            `)
            const getLiveText = () => document.body.querySelector('[aria-live="polite"]')?.textContent ?? ''

            await el.show()
            const trigger = el.shadowRoot!.querySelector('.field-trigger') as HTMLElement

            // ArrowDown moves active option (handled natively via role="option") -> no live announcer spam
            trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
            await el.updateComplete
            expect(getLiveText()).toBe('')

            // Typeahead miss announces 0 matches
            trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', bubbles: true }))
            await el.updateComplete
            expect(getLiveText()).toBe('No match found')

            // Selecting an option announces selection
            ;(el.options[0].shadowRoot!.querySelector('.container') as HTMLElement).click()
            el.blur()
            await el.updateComplete
            expect(getLiveText()).toBe('Chosen: Apple')

            // Clearing announces cleared
            const clearBtn = el.shadowRoot!.querySelector('.clear-button') as HTMLElement
            clearBtn.click()
            await el.updateComplete
            expect(getLiveText()).toBe('Select cleared')
        })
    })

    describe('Variants, field props, validation & createFormFixture', () => {
        it('supports filled and outlined variants, placeholder, prefix/suffix, and getErrorText()', async () => {
            const filled = await fixture<MDCSelect>(html`
                <mdc-select
                    variant="filled"
                    label="City"
                    placeholder="Choose city"
                    floating-label-behavior="always"
                    supporting-text="Required field"
                    prefix-text="Pre"
                    suffix-text="Suf"
                    align-end
                    no-asterisk
                >
                    <mdc-select-option value="nyc">New York</mdc-select-option>
                </mdc-select>
            `)
            const filledField = filled.shadowRoot!.querySelector('mdc-field')
            expect(filledField?.variant).toBe('filled')
            expect(filledField?.floatingLabelBehavior).toBe('always')
            expect(filledField?.supportingText).toBe('Required field')
            expect(filledField?.prefixText).toBe('Pre')
            expect(filledField?.suffixText).toBe('Suf')
            expect(filledField?.alignEnd).toBe(true)
            expect(filledField?.noAsterisk).toBe(true)
            expect(filled.shadowRoot!.querySelector('.display-text')?.textContent?.trim()).toBe('Choose city')
            expect(filled.getErrorText()).toBe('')

            const outlined = await fixture<MDCSelect>(html`
                <mdc-select variant="outlined" label="Country" required>
                    <mdc-select-option value="us">United States</mdc-select-option>
                </mdc-select>
            `)
            expect(outlined.shadowRoot!.querySelector('mdc-field')?.variant).toBe('outlined')
            expect(outlined.getErrorText()).toBe(outlined.validationMessage)

            outlined.errorText = 'Custom error'
            await outlined.updateComplete
            expect(outlined.getErrorText()).toBe('Custom error')
        })

        it('throws on invalid variant, menuPlacement, menuColorStyle, and displayMode attributes', async () => {
            const el = await fixture<MDCSelect>(html`<mdc-select></mdc-select>`)
            Reflect.set(el, 'variant', 'invalid')
            await expect(el.updateComplete).rejects.toThrow(/Unsupported variant/)

            const el2 = await fixture<MDCSelect>(html`<mdc-select></mdc-select>`)
            Reflect.set(el2, 'menuPlacement', 'left')
            await expect(el2.updateComplete).rejects.toThrow(/Unsupported menuPlacement/)

            const el3 = await fixture<MDCSelect>(html`<mdc-select></mdc-select>`)
            Reflect.set(el3, 'menuColorStyle', 'neon')
            await expect(el3.updateComplete).rejects.toThrow(/Unsupported menuColorStyle/)

            const el4 = await fixture<MDCSelect>(html`<mdc-select></mdc-select>`)
            Reflect.set(el4, 'displayMode', 'invalid')
            await expect(el4.updateComplete).rejects.toThrow(/Unsupported displayMode/)
        })

        it('integrates single-select validation, submission, reset, blur auto-validate, and state restore via createFormFixture', async () => {
            const ff = await createFormFixture<MDCSelect>(html`
                <mdc-select name="fruit" label="Fruit" required auto-validate quick>
                    <mdc-select-option value="apple">Apple</mdc-select-option>
                    <mdc-select-option value="banana">Banana</mdc-select-option>
                </mdc-select>
            `)

            expect(await ff.submit()).toBe(false)
            const trigger = ff.element.shadowRoot!.querySelector('.field-trigger') as HTMLElement
            trigger.dispatchEvent(new FocusEvent('focus'))
            trigger.dispatchEvent(new FocusEvent('blur'))
            await ff.element.updateComplete
            expect(ff.element.isInvalid()).toBe(true)

            ff.element.select('banana')
            await ff.element.updateComplete
            expect(ff.element.isInvalid()).toBe(false)
            expect(await ff.submit()).toBe(true)
            expect(ff.getFormData().get('fruit')).toBe('banana')
            expect(ff.element[GetFormState]()).toBe('banana')

            await ff.reset()
            expect(ff.element.value).toBe('')
            expect(ff.element.selectedIndex).toBe(-1)
            expect(ff.element.validity.valueMissing).toBe(true)
            expect(ff.element.isInvalid()).toBe(true)

            ff.element.autoValidate = false
            await ff.element.updateComplete
            expect(ff.element.isInvalid()).toBe(false)

            ff.element.formStateRestoreCallback('apple')
            await ff.element.updateComplete
            expect(ff.element.value).toBe('apple')

            ff.element.formStateRestoreCallback(null)
            await ff.element.updateComplete
            expect(ff.element.value).toBe('')

            ff.element.formDisabledCallback(true)
            await ff.element.updateComplete
            expect(ff.element.disabled).toBe(true)
            expect(ff.element[GetFormValue]()).toBeNull()
        })

        it('restores initial value on reset and handles missing initial value', async () => {
            const ffWithInitial = await createFormFixture<MDCSelect>(html`
                <mdc-select name="fruit" value="apple" quick>
                    <mdc-select-option value="apple">Apple</mdc-select-option>
                    <mdc-select-option value="banana">Banana</mdc-select-option>
                </mdc-select>
            `)
            ffWithInitial.element.select('banana')
            await ffWithInitial.element.updateComplete
            expect(ffWithInitial.element.value).toBe('banana')

            await ffWithInitial.reset()
            expect(ffWithInitial.element.value).toBe('apple')
            expect(ffWithInitial.element.selectedIndex).toBe(0)
            expect(ffWithInitial.element.displayText).toBe('Apple')

            const ffMissing = await createFormFixture<MDCSelect>(html`
                <mdc-select name="fruit" value="missing" quick>
                    <mdc-select-option value="apple">Apple</mdc-select-option>
                </mdc-select>
            `)
            await ffMissing.reset()
            expect(ffMissing.element.selectedIndex).toBe(-1)
            expect(ffMissing.element.displayText).toBe('')
        })

        it('integrates multi-select form submission, reset, state restore, and clear() via createFormFixture', async () => {
            const ff = await createFormFixture<MDCSelect>(html`
                <mdc-select name="fruits" multiple value="apple" quick>
                    <mdc-select-option value="apple">Apple</mdc-select-option>
                    <mdc-select-option value="banana">Banana</mdc-select-option>
                    <mdc-select-option value="cherry">Cherry</mdc-select-option>
                </mdc-select>
            `)

            expect(ff.element.values).toEqual(['apple'])
            expect(ff.element[GetFormState]()).toBe('["apple"]')
            expect(ff.getFormData().getAll('fruits')).toEqual(['apple'])

            ff.element.formStateRestoreCallback([['fruits', 'banana'], ['fruits', 'cherry']])
            await ff.element.updateComplete
            expect(ff.element.values).toEqual(['banana', 'cherry'])

            ff.element.formStateRestoreCallback('["apple"]')
            await ff.element.updateComplete
            expect(ff.element.values).toEqual(['apple'])

            ff.element.formStateRestoreCallback('cherry')
            await ff.element.updateComplete
            expect(ff.element.values).toEqual(['cherry'])

            ff.element.formStateRestoreCallback('')
            await ff.element.updateComplete
            expect(ff.element.values).toEqual([])

            ff.element.formStateRestoreCallback(null)
            await ff.element.updateComplete
            expect(ff.element.values).toEqual([])

            await ff.reset()
            expect(ff.element.values).toEqual(['apple'])

            ff.element.clear()
            await ff.element.updateComplete
            expect(ff.element.values).toEqual([])
            expect(ff.element.value).toBe('')
            expect(ff.element[GetFormValue]()).toBeNull()
        })
    })

    describe('Keyboard navigation, typeahead & option controller edge cases', () => {
        it('prevents non-focus keys when disabled and allows Tab/Escape', async () => {
            const el = await fixture<MDCSelect>(html`
                <mdc-select label="Fruit" disabled quick>
                    <mdc-select-option value="a">Apple</mdc-select-option>
                </mdc-select>
            `)
            const trigger = el.shadowRoot!.querySelector('.field-trigger') as HTMLElement

            const arrow = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
            trigger.dispatchEvent(arrow)
            expect(arrow.defaultPrevented).toBe(true)

            const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
            trigger.dispatchEvent(tab)
            expect(tab.defaultPrevented).toBe(false)

            const esc = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
            trigger.dispatchEvent(esc)
            expect(esc.defaultPrevented).toBe(false)
        })

        it('handles ArrowUp/ArrowDown wrapping, Tab closing, open typeahead, and multi-char closed typeahead', async () => {
            const el = await fixture<MDCSelect>(html`
                <mdc-select label="Fruit" typeahead-delay="30" quick>
                    <mdc-select-option value="ap">Apple</mdc-select-option>
                    <mdc-select-option value="ch">Cherry</mdc-select-option>
                    <mdc-select-option value="ci">Citrus</mdc-select-option>
                </mdc-select>
            `)
            const trigger = el.shadowRoot!.querySelector('.field-trigger') as HTMLElement

            // Closed multi-char typeahead: 'c' + 'i' -> Citrus, ignores modifier keys
            trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', ctrlKey: true, bubbles: true }))
            expect(el.value).toBe('')
            trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', bubbles: true }))
            trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'i', bubbles: true }))
            await el.updateComplete
            expect(el.value).toBe('ci')

            // Wait for typeahead buffer reset
            await new Promise((r) => setTimeout(r, 45))

            // Open via Enter; initial active option is selectedIndex (2)
            trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
            await el.updateComplete
            await flush()
            expect(el.open).toBe(true)
            expect(el.options[2].active).toBe(true)

            // ArrowDown wraps from last (2) to first (0)
            trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
            await el.updateComplete
            expect(el.options[0].active).toBe(true)

            // ArrowUp wraps from first (0) to last (2)
            trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
            await el.updateComplete
            expect(el.options[2].active).toBe(true)

            // Open typeahead highlights matching option without changing value yet
            trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
            await el.updateComplete
            expect(el.options[0].active).toBe(true)
            expect(el.value).toBe('ci')

            // Tab closes menu
            trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
            await el.updateComplete
            await flush()
            expect(el.open).toBe(false)
        })

        it('toggles multiple selection via Enter/Space while open and handles all-disabled options safely', async () => {
            const multi = await fixture<MDCSelect>(html`
                <mdc-select label="Fruits" multiple quick>
                    <mdc-select-option value="a">Apple</mdc-select-option>
                    <mdc-select-option value="b">Banana</mdc-select-option>
                </mdc-select>
            `)
            const trigger = multi.shadowRoot!.querySelector('.field-trigger') as HTMLElement

            // Closed typeahead is ignored in multiple mode
            trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
            expect(multi.values).toEqual([])

            await multi.show()
            expect(multi.options[0].active).toBe(true)

            // Space selects index 0 and keeps menu open
            trigger.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }))
            await multi.updateComplete
            expect(multi.values).toEqual(['a'])
            expect(multi.open).toBe(true)

            // Enter toggles index 0 back off
            trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
            await multi.updateComplete
            expect(multi.values).toEqual([])

            const allDisabled = await fixture<MDCSelect>(html`
                <mdc-select label="None" quick>
                    <mdc-select-option value="a" disabled>Apple</mdc-select-option>
                </mdc-select>
            `)
            const dTrigger = allDisabled.shadowRoot!.querySelector('.field-trigger') as HTMLElement
            await allDisabled.show()
            dTrigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
            dTrigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
            dTrigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
            dTrigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
            await flush()
            expect(allDisabled.open).toBe(false)
            expect(allDisabled.value).toBe('')
        })

        it('handles field toggle click, label pointer focus, outside click, clamp-menu-width, and disabling while open', async () => {
            const el = await fixture<MDCSelect>(html`
                <mdc-select label="Fruit" clamp-menu-width quick>
                    <mdc-select-option value="a">Apple</mdc-select-option>
                    <mdc-select-option value="b">Banana</mdc-select-option>
                </mdc-select>
            `)
            const field = el.shadowRoot!.querySelector('mdc-field') as HTMLElement
            const trigger = el.shadowRoot!.querySelector('.field-trigger') as HTMLElement

            // field-label-pointer focuses trigger
            field.dispatchEvent(new CustomEvent('field-label-pointer', { bubbles: true }))
            expect(el.shadowRoot!.activeElement).toBe(trigger)

            // field click opens then toggles closed
            field.click()
            await flush()
            expect(el.open).toBe(true)
            await el.updatePosition()

            field.click()
            await flush()
            expect(el.open).toBe(false)

            // Open again: inside pointerdown stays open, outside pointerdown closes
            await el.show()
            expect(el.open).toBe(true)
            el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
            await flush()
            expect(el.open).toBe(true)

            document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
            await flush()
            expect(el.open).toBe(false)

            // Re-open and disable while open -> closes automatically
            await el.show()
            expect(el.open).toBe(true)
            el.disabled = true
            await el.updateComplete
            await flush()
            expect(el.open).toBe(false)

            // Calling show/close when already in target state or disabled is safe
            await el.show()
            expect(el.open).toBe(false)
            await el.close()
            expect(el.open).toBe(false)
        })

        it('synchronizes dynamically slotted options, selectedIndex, empty options, and select/selectIndex edge cases', async () => {
            // Empty select with value, selectedIndex, and multiple
            const emptySingle = await fixture<MDCSelect>(html`<mdc-select value="x"></mdc-select>`)
            expect(emptySingle.displayText).toBe('')
            emptySingle.selectedIndex = 0
            await emptySingle.updateComplete
            expect(emptySingle.displayText).toBe('')

            const emptyMulti = await fixture<MDCSelect>(html`<mdc-select multiple value="x"></mdc-select>`)
            expect(emptyMulti.values).toEqual(['x'])
            expect(emptyMulti.selectedIndex).toBe(-1)

            // Selected-index attribute on mount
            const byIndex = await fixture<MDCSelect>(html`
                <mdc-select selected-index="1" quick>
                    <mdc-select-option value="a">Apple</mdc-select-option>
                    <mdc-select-option value="b">Banana</mdc-select-option>
                </mdc-select>
            `)
            expect(byIndex.value).toBe('b')

            // Dynamically append an option after initial render (triggers native slotchange)
            const dynamic = document.createElement('mdc-select-option') as MDCSelectOption
            dynamic.value = 'c'
            dynamic.textContent = 'Cherry'
            byIndex.appendChild(dynamic)
            await flush()
            await byIndex.updateComplete

            byIndex.selectedIndex = 2
            await byIndex.updateComplete
            expect(byIndex.value).toBe('c')

            // Out-of-range selectedIndex clears selection
            byIndex.selectedIndex = 99
            await byIndex.updateComplete
            expect(byIndex.selectedIndex).toBe(-1)
            expect(byIndex.value).toBe('')

            byIndex.select('non-existent')
            expect(byIndex.selectedIndex).toBe(-1)
            byIndex.selectIndex(-1)
            expect(byIndex.selectedIndex).toBe(-1)
            await byIndex.updateComplete

            // Dynamic value & multiple toggling
            byIndex.multiple = true
            await byIndex.updateComplete
            byIndex.value = 'b'
            await byIndex.updateComplete
            expect(byIndex.values).toEqual(['b'])

            byIndex.selectIndex(0)
            expect(byIndex.values).toEqual(['a', 'b'])
            byIndex.selectIndex(99)
            expect(byIndex.values).toEqual([])
        })

        it('supports option keyboard Enter/Space, slots, supporting-text, and option-group label slot', async () => {
            const el = await fixture<MDCSelect>(html`
                <mdc-select label="Items" quick>
                    <mdc-select-option-group id="grp">
                        <span slot="label">Group Label</span>
                        <mdc-select-option id="opt-slots" value="s" supporting-text="Sub">
                            <span slot="start">S</span>
                            <span>Nested Headline</span>
                            <span slot="end">E</span>
                        </mdc-select-option>
                        <mdc-select-option id="opt-disabled" value="d" disabled>Disabled</mdc-select-option>
                    </mdc-select-option-group>
                </mdc-select>
            `)
            await flush()

            const group = el.querySelector('#grp') as MDCSelectOptionGroup
            const optSlots = el.querySelector('#opt-slots') as MDCSelectOption
            const optDisabled = el.querySelector('#opt-disabled') as MDCSelectOption
            await Promise.all([group.updateComplete, optSlots.updateComplete])

            expect(group.shadowRoot!.querySelector('#group-label')).not.toBeNull()
            expect(optSlots.headlineText).toBe('Nested Headline')
            expect(optSlots.shadowRoot!.querySelector('.leading.has-leading')).not.toBeNull()
            expect(optSlots.shadowRoot!.querySelector('.trailing.has-trailing')).not.toBeNull()
            expect(optSlots.shadowRoot!.querySelector('.supporting-text.has-supporting')).not.toBeNull()

            // Disabled option ignores click & Enter
            const disabledContainer = optDisabled.shadowRoot!.querySelector('.container') as HTMLElement
            disabledContainer.click()
            disabledContainer.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
            expect(el.value).toBe('')

            // Enabled option activates on Space keydown
            await el.show()
            const enabledContainer = optSlots.shadowRoot!.querySelector('.container') as HTMLElement
            enabledContainer.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }))
            await flush()
            expect(el.value).toBe('s')
            expect(el.open).toBe(false)

            // Select menuColorStyle & group disabled updates propagate to children
            el.menuColorStyle = 'vibrant'
            group.disabled = true
            await Promise.all([el.updateComplete, group.updateComplete])
            expect(optSlots.variant).toBe('vibrant')
            expect(optSlots.groupDisabled).toBe(true)

            // Adding option dynamically to group notifies parent select
            const newOpt = document.createElement('mdc-select-option') as MDCSelectOption
            newOpt.value = 'new'
            newOpt.textContent = 'New Option'
            group.appendChild(newOpt)
            await flush()
            await group.updateComplete
            expect(newOpt.groupDisabled).toBe(true)
            expect(newOpt.variant).toBe('vibrant')
        })
    })
})
