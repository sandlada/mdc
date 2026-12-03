// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from 'vitest'
import { fixture, type LitElementLike } from '../../utils/testing/fixture'
import { Internals } from '../../utils/behaviors/element-internals'
import './radio-button'
import type { RadioButton } from './radio-button'

describe('mdc-radio-button (DOM)', () => {
    it('reflects default checked, disabled, and shadowRoot', async () => {
        const el = await fixture<RadioButton>('<mdc-radio-button></mdc-radio-button>')

        expect(el.checked).toBe(false)
        expect(el.disabled).toBe(false)
        expect(el.value).toBe('on')
        expect(el.shadowRoot).not.toBeNull()
    })

    it('checks on click and dispatches input and change events', async () => {
        const el = await fixture<RadioButton>('<mdc-radio-button name="choice" value="a"></mdc-radio-button>')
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
    })
})
