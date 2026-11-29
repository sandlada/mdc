// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './checkbox'
import type { MDCCheckbox } from './checkbox'

describe('mdc-checkbox (DOM)', () => {
    it('uses default-checked only when reset', async () => {
        const el = await fixture<MDCCheckbox>(html`<mdc-checkbox default-checked></mdc-checkbox>`)
        expect(el.checked).toBe(false)
        el.formResetCallback()
        await el.updateComplete
        expect(el.checked).toBe(true)
        el.remove()
        document.body.append(el)
        await el.updateComplete
        expect(el.checked).toBe(true)
        el.removeAttribute('default-checked')
        el.formResetCallback()
        await el.updateComplete
        expect(el.checked).toBe(false)
    })
    it('toggles checked state on click and dispatches change event', async () => {
        const el = await fixture<MDCCheckbox>(html`<mdc-checkbox></mdc-checkbox>`)
        const onChange = vi.fn()
        el.addEventListener('change', onChange)

        expect(el.checked).toBe(false)
        const input = el.shadowRoot?.querySelector('input')
        expect(input).not.toBeNull()

        input?.click()
        await el.updateComplete

        expect(el.checked).toBe(true)
        expect(onChange).toHaveBeenCalledTimes(1)
    })

    it('clears indeterminate state when clicked', async () => {
        const el = await fixture<MDCCheckbox>(html`<mdc-checkbox indeterminate></mdc-checkbox>`)
        expect(el.indeterminate).toBe(true)

        const input = el.shadowRoot?.querySelector('input')
        input?.click()
        await el.updateComplete

        expect(el.indeterminate).toBe(false)
        expect(el.checked).toBe(true)
    })

    it('does not toggle when disabled', async () => {
        const el = await fixture<MDCCheckbox>(html`<mdc-checkbox disabled></mdc-checkbox>`)
        const onChange = vi.fn()
        el.addEventListener('change', onChange)

        const input = el.shadowRoot?.querySelector('input')
        expect(input?.disabled).toBe(true)
        input?.click()
        await el.updateComplete

        expect(el.checked).toBe(false)
        expect(onChange).not.toHaveBeenCalled()
    })

    it('applies prev-checked and unselected classes when unchecking', async () => {
        const el = await fixture<MDCCheckbox>(html`<mdc-checkbox checked></mdc-checkbox>`)
        const container = el.shadowRoot?.querySelector('.container')
        expect(container?.classList.contains('selected')).toBe(true)
        expect(container?.classList.contains('checked')).toBe(true)

        const input = el.shadowRoot?.querySelector('input')
        input?.click()
        await el.updateComplete

        expect(el.checked).toBe(false)
        expect(container?.classList.contains('unselected')).toBe(true)
        expect(container?.classList.contains('prev-checked')).toBe(true)
        expect(container?.classList.contains('selected')).toBe(false)
    })

    it('applies prev-indeterminate and unselected classes when clearing indeterminate via tristate', async () => {
        const el = await fixture<MDCCheckbox>(html`<mdc-checkbox tristate indeterminate></mdc-checkbox>`)
        const container = el.shadowRoot?.querySelector('.container')
        expect(container?.classList.contains('selected')).toBe(true)
        expect(container?.classList.contains('indeterminate')).toBe(true)

        const input = el.shadowRoot?.querySelector('input')
        input?.click()
        await el.updateComplete

        expect(el.indeterminate).toBe(false)
        expect(el.checked).toBe(false)
        expect(container?.classList.contains('unselected')).toBe(true)
        expect(container?.classList.contains('prev-indeterminate')).toBe(true)
    })

    it('supports soft-disabled without disabling native input and blocks activation', async () => {
        const el = await fixture<MDCCheckbox>(html`<mdc-checkbox soft-disabled></mdc-checkbox>`)
        const onChange = vi.fn()
        el.addEventListener('change', onChange)

        const input = el.shadowRoot!.querySelector('input')!
        expect(el.disabled).toBe(false)
        expect(el.softDisabled).toBe(true)
        expect(input.disabled).toBe(false)
        expect(input.getAttribute('aria-disabled')).toBe('true')
        expect(el.shadowRoot!.querySelector('.container')?.classList.contains('soft-disabled')).toBe(true)

        input.click()
        await el.updateComplete
        expect(el.checked).toBe(false)
        expect(onChange).not.toHaveBeenCalled()
    })

    it('applies not-allowed cursor via disabled-cursor', async () => {
        const el = await fixture<MDCCheckbox>(html`<mdc-checkbox disabled disabled-cursor></mdc-checkbox>`)
        const input = el.shadowRoot!.querySelector('input')!
        expect(getComputedStyle(el).pointerEvents).toBe('auto')
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
        expect(getComputedStyle(input).cursor).toBe('not-allowed')
    })
})
