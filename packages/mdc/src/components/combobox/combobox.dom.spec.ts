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
import './combobox'
import '../select/select-option'
import type { MDCCombobox } from './combobox'
import type { MDCSelectOption } from '../select/select-option'

const SampleOptions = [
    { value: 'apple', label: 'Apple' },
    { value: 'banana', label: 'Banana', disabled: true },
    { value: 'cherry', label: 'Cherry' },
    { value: 'apricot', label: 'Apricot' },
]

describe('mdc-combobox (DOM)', () => {
    afterEach(() => {
        GlobalMDCContextProvider.reset()
        destroyLiveAnnouncer()
    })

    it('filters data-driven options client-side and selects via click', async () => {
        const el = await fixture<MDCCombobox>(html`
            <mdc-combobox label="Fruit" .options=${SampleOptions} quick></mdc-combobox>
        `)
        const input = el.shadowRoot!.querySelector('input')!
        const onChange = vi.fn()
        el.addEventListener('change', onChange)

        expect(input.getAttribute('role')).toBe('combobox')
        expect(input.getAttribute('aria-expanded')).toBe('false')

        input.value = 'ap'
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        await el.updateComplete
        await new Promise((r) => setTimeout(r, 0))

        expect(el.open).toBe(true)
        const renderedOptions = Array.from(el.shadowRoot!.querySelectorAll('#listbox mdc-select-option')) as MDCSelectOption[]
        expect(renderedOptions.map((o) => o.value)).toEqual(['apple', 'apricot'])

        ;(renderedOptions[1].shadowRoot!.querySelector('.container') as HTMLElement).click()
        await el.updateComplete
        await new Promise((r) => setTimeout(r, 0))

        expect(el.value).toBe('apricot')
        expect(el.inputValue).toBe('Apricot')
        expect(el.open).toBe(false)
        expect(onChange).toHaveBeenCalledTimes(1)
    })

    it('filters and selects slotted mdc-select-option elements', async () => {
        const el = await fixture<MDCCombobox>(html`
            <mdc-combobox label="Fruit" quick>
                <mdc-select-option value="apple">Apple</mdc-select-option>
                <mdc-select-option value="mango">Mango</mdc-select-option>
            </mdc-combobox>
        `)

        const input = el.shadowRoot!.querySelector('input')!
        input.value = 'man'
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        await el.updateComplete

        const slotted = Array.from(el.querySelectorAll('mdc-select-option')) as MDCSelectOption[]
        expect(slotted[0].hidden).toBe(true)
        expect(slotted[1].hidden).toBe(false)

        ;(slotted[1].shadowRoot!.querySelector('.container') as HTMLElement).click()
        await el.updateComplete

        expect(el.value).toBe('mango')
        expect(el.inputValue).toBe('Mango')
        expect(slotted[0].hidden).toBe(false)
    })

    it('supports manualFilter, loading indicator, query-change event, and localized empty state', async () => {
        GlobalMDCContextProvider.attach({
            locale: 'zh-CN',
            messages: {
                combobox: {
                    loading: '加载中...',
                    noOptions: '无匹配选项',
                },
            },
        })

        const el = await fixture<MDCCombobox>(html`
            <mdc-combobox label="Search" manual-filter loading .options=${[]} open quick></mdc-combobox>
        `)
        const onQuery = vi.fn()
        el.addEventListener('query-change', onQuery)

        const spinner = el.shadowRoot!.querySelector('.loading-spinner')
        expect(spinner).not.toBeNull()
        expect(spinner!.getAttribute('aria-label')).toBe('加载中...')
        expect(el.shadowRoot!.querySelector('#listbox')?.getAttribute('aria-busy')).toBe('true')
        expect(el.shadowRoot!.querySelector('.empty-state')?.textContent?.trim()).toBe('加载中...')

        const input = el.shadowRoot!.querySelector('input')!
        input.value = 'xyz'
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        await el.updateComplete

        expect(onQuery).toHaveBeenCalledTimes(1)
        expect((onQuery.mock.calls[0][0] as CustomEvent).detail).toEqual({ query: 'xyz' })

        el.loading = false
        el.options = [{ value: 'remote', label: 'Remote Item' }]
        await el.updateComplete

        // Manual filter keeps remote items visible even though 'xyz' doesn't substring-match
        expect(el.shadowRoot!.querySelectorAll('#listbox mdc-select-option').length).toBe(1)

        el.options = []
        await el.updateComplete
        expect(el.shadowRoot!.querySelector('.empty-state')?.textContent?.trim()).toBe('无匹配选项')
    })

    it('supports keyboard navigation (ArrowDown, ArrowUp, Home, End, Enter, Escape) skipping disabled', async () => {
        const el = await fixture<MDCCombobox>(html`
            <mdc-combobox label="Fruit" .options=${SampleOptions} quick></mdc-combobox>
        `)
        const input = el.shadowRoot!.querySelector('input')!

        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        await el.updateComplete
        await new Promise((r) => setTimeout(r, 0))
        expect(el.open).toBe(true)

        const opts = Array.from(el.shadowRoot!.querySelectorAll('#listbox mdc-select-option')) as MDCSelectOption[]
        expect(opts[0].active).toBe(true)

        // Skips disabled index 1 (Banana) and moves to index 2 (Cherry)
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        await el.updateComplete
        expect(opts[2].active).toBe(true)

        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
        await el.updateComplete
        expect(opts[3].active).toBe(true)

        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
        await el.updateComplete
        expect(opts[0].active).toBe(true)

        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        await el.updateComplete
        expect(el.value).toBe('apple')
        expect(el.open).toBe(false)

        await el.show()
        expect(el.open).toBe(true)
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await el.updateComplete
        expect(el.open).toBe(false)
    })

    it('supports multiple mode with removable chips, Backspace removal, and FormData', async () => {
        const el = await fixture<MDCCombobox>(html`
            <mdc-combobox name="tags" label="Tags" multiple .options=${SampleOptions} .values=${['apple', 'cherry']} quick></mdc-combobox>
        `)

        expect(el.shadowRoot!.querySelector('#listbox')?.getAttribute('aria-multiselectable')).toBe('true')
        expect(el.shadowRoot!.querySelectorAll('.chips mdc-chip').length).toBe(2)

        const formValue = el[GetFormValue]()
        expect(formValue).toBeInstanceOf(FormData)
        expect((formValue as FormData).getAll('tags')).toEqual(['apple', 'cherry'])

        // Backspace on empty input removes last tag ('cherry')
        const input = el.shadowRoot!.querySelector('input')!
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))
        await el.updateComplete
        expect(el.values).toEqual(['apple'])

        // Chip close removes remaining chip
        const chip = el.shadowRoot!.querySelector('.chips mdc-chip') as HTMLElement
        chip.dispatchEvent(new CustomEvent('chip-close', { bubbles: true, composed: true, detail: { chip } }))
        await el.updateComplete
        expect(el.values).toEqual([])
    })

    it('supports freeSolo arbitrary value entry in single and multiple modes', async () => {
        const single = await fixture<MDCCombobox>(html`
            <mdc-combobox label="Custom" free-solo .options=${SampleOptions} quick></mdc-combobox>
        `)
        const singleInput = single.shadowRoot!.querySelector('input')!
        singleInput.value = 'Dragonfruit'
        singleInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        singleInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        await single.updateComplete

        expect(single.value).toBe('Dragonfruit')

        const multi = await fixture<MDCCombobox>(html`
            <mdc-combobox label="Tags" multiple free-solo .options=${SampleOptions} quick></mdc-combobox>
        `)
        const multiInput = multi.shadowRoot!.querySelector('input')!
        multiInput.value = 'CustomTag'
        multiInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        multiInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        await multi.updateComplete

        expect(multi.values).toEqual(['CustomTag'])
        expect(multi.inputValue).toBe('')
    })

    it('supports clearable button, localized label, validation, and reset()', async () => {
        GlobalMDCContextProvider.attach({
            locale: 'de-DE',
            messages: { combobox: { clear: 'Leeren' } },
        })

        const el = await fixture<MDCCombobox>(html`
            <mdc-combobox label="Fruit" value="apple" required clearable .options=${SampleOptions} quick></mdc-combobox>
        `)
        const onClear = vi.fn()
        el.addEventListener('clear', onClear)

        expect(el[CreateValidator]().getValidity().validity.valueMissing).toBe(false)

        const clearBtn = el.shadowRoot!.querySelector('.clear-button') as HTMLElement
        expect(clearBtn.getAttribute('aria-label')).toBe('Leeren')
        clearBtn.click()
        await el.updateComplete

        expect(el.value).toBe('')
        expect(el.inputValue).toBe('')
        expect(onClear).toHaveBeenCalledTimes(1)
        expect(el[CreateValidator]().getValidity().validity.valueMissing).toBe(true)

        el.reset()
        await el.updateComplete
        expect(el.value).toBe('apple')
        expect(el.inputValue).toBe('Apple')
    })

    it('shows localized empty-state when slotted options filter to zero and supports keyboard active highlight on slotted options', async () => {
        const el = await fixture<MDCCombobox>(html`
            <mdc-combobox label="Fruit" quick>
                <mdc-select-option value="apple">Apple</mdc-select-option>
                <mdc-select-option value="mango">Mango</mdc-select-option>
            </mdc-combobox>
        `)
        const input = el.shadowRoot!.querySelector('input')!
        const slotted = Array.from(el.querySelectorAll('mdc-select-option')) as MDCSelectOption[]

        input.value = 'zzz'
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        await el.updateComplete

        expect(slotted.every((o) => o.hidden)).toBe(true)
        expect(el.shadowRoot!.querySelector('.empty-state')?.textContent?.trim()).toBe('No options')

        input.value = ''
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        await el.updateComplete
        expect(el.shadowRoot!.querySelector('.empty-state')).toBeNull()

        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        await el.updateComplete
        expect(slotted[0].active).toBe(true)
        expect(input.ariaActiveDescendantElement).toBe(slotted[0])

        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        await el.updateComplete
        expect(slotted[1].active).toBe(true)
        expect(input.ariaActiveDescendantElement).toBe(slotted[1])
    })

    it('propagates softDisabled to toggle-button and validates on clear when auto-validate is set', async () => {
        const el = await fixture<MDCCombobox>(html`
            <mdc-combobox label="Fruit" value="apple" required clearable auto-validate .options=${SampleOptions} quick></mdc-combobox>
        `)
        const checkValiditySpy = vi.spyOn(el, 'checkValidity').mockReturnValue(false)
        const clearBtn = el.shadowRoot!.querySelector('.clear-button') as HTMLElement
        clearBtn.click()
        await el.updateComplete
        expect(checkValiditySpy).toHaveBeenCalled()
        expect(el.isInvalid()).toBe(true)
        expect(el[CreateValidator]().getValidity().validity.valueMissing).toBe(true)

        el.softDisabled = true
        await el.updateComplete
        const toggleBtn = el.shadowRoot!.querySelector('.toggle-button') as HTMLElement & { softDisabled: boolean }
        expect(toggleBtn.softDisabled).toBe(true)
    })

    it('propagates menuColorStyle to slotted option groups and hides empty groups on filter', async () => {
        const el = await fixture<MDCCombobox>(html`
            <mdc-combobox label="Produce" menu-color-style="vibrant" quick>
                <mdc-select-option-group label="Citrus">
                    <mdc-select-option value="orange">Orange</mdc-select-option>
                </mdc-select-option-group>
                <mdc-select-option-group label="Berries">
                    <mdc-select-option value="strawberry">Strawberry</mdc-select-option>
                </mdc-select-option-group>
            </mdc-combobox>
        `)
        const groups = Array.from(el.querySelectorAll('mdc-select-option-group')) as (HTMLElement & { variant: string })[]
        expect(groups.map((g) => g.variant)).toEqual(['vibrant', 'vibrant'])

        const input = el.shadowRoot!.querySelector('input')!
        input.value = 'oran'
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        await el.updateComplete

        expect(groups[0].hidden).toBe(false)
        expect(groups[1].hidden).toBe(true)
    })

    it('announces filtered option match counts (including 0) and selection updates via LiveAnnouncer', async () => {
        GlobalMDCContextProvider.attach({
            messages: {
                combobox: {
                    resultsCount: '{count} matches',
                    noOptions: 'Zero matches',
                    selectedOption: 'Selected: {label}',
                    selectionCleared: 'Cleared input',
                },
            },
        })

        const el = await fixture<MDCCombobox>(html`
            <mdc-combobox label="Fruit" clearable .options=${SampleOptions} quick></mdc-combobox>
        `)
        const input = el.shadowRoot!.querySelector('input')!
        const getLiveText = () => document.body.querySelector('[aria-live="polite"]')?.textContent ?? ''

        input.value = 'ap'
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        await el.updateComplete
        expect(getLiveText()).toBe('2 matches')

        input.value = 'zzz'
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        await el.updateComplete
        expect(getLiveText()).toBe('Zero matches')

        input.value = 'ap'
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        await el.updateComplete
        expect(getLiveText()).toBe('2 matches')

        // ArrowDown navigation should not overwrite announcement with option label
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        await el.updateComplete
        expect(getLiveText()).toBe('2 matches')

        // Enter commits active option and announces selection
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        await el.updateComplete
        expect(getLiveText()).toBe('Selected: Apple')

        // Clear button announces cleared
        ;(el.shadowRoot!.querySelector('.clear-button') as HTMLElement).click()
        await el.updateComplete
        expect(getLiveText()).toBe('Cleared input')
    })
})
