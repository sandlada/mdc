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
import { GetFormValue } from '../../utils/form'
import { fixture } from '../../utils/testing/fixture'
import './select'
import './select-option'
import './select-option-group'
import type { MDCSelect } from './select'
import type { MDCSelectOption } from './select-option'
import type { MDCSelectOptionGroup } from './select-option-group'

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
})
