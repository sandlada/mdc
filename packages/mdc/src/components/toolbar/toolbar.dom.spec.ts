// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { describe, expect, it, vi } from 'vitest'
import { fixture } from '../../utils/testing/fixture'
import './docked-toolbar-action'
import type { MDCDockedToolbarAction } from './docked-toolbar-action'

describe('mdc-docked-toolbar-action (DOM)', () => {
    it('supports soft-disabled without disabling native button or pointer-events', async () => {
        const el = await fixture<MDCDockedToolbarAction>(html`<mdc-docked-toolbar-action soft-disabled label="Edit"></mdc-docked-toolbar-action>`)
        const onClick = vi.fn()
        el.addEventListener('click', onClick)

        const button = el.shadowRoot!.querySelector('button')!
        expect(el.disabled).toBe(false)
        expect(el.softDisabled).toBe(true)
        expect(button.disabled).toBe(false)
        expect(button.getAttribute('aria-disabled')).toBe('true')
        expect(getComputedStyle(button).pointerEvents).not.toBe('none')

        button.click()
        expect(onClick).not.toHaveBeenCalled()
    })

    it('applies not-allowed cursor via disabled-cursor without blocking clicks', async () => {
        const el = await fixture<MDCDockedToolbarAction>(html`<mdc-docked-toolbar-action disabled-cursor label="Edit"></mdc-docked-toolbar-action>`)
        const onClick = vi.fn()
        el.addEventListener('click', onClick)

        const button = el.shadowRoot!.querySelector('button')!
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
        expect(getComputedStyle(button).cursor).toBe('not-allowed')

        button.click()
        expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('keeps host not-allowed cursor when both disabled and disabled-cursor are set', async () => {
        const el = await fixture<MDCDockedToolbarAction>(html`<mdc-docked-toolbar-action disabled disabled-cursor label="Edit"></mdc-docked-toolbar-action>`)
        expect(getComputedStyle(el).pointerEvents).toBe('auto')
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
    })
})
