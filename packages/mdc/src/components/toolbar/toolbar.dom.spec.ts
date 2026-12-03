// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { describe, expect, it, vi } from 'vitest'
import { fixture, oneEvent } from '../../utils/testing/fixture'
import './docked-toolbar'
import './docked-toolbar-action'
import './floating-toolbar'
import type { MDCDockedToolbar } from './docked-toolbar'
import type { MDCDockedToolbarAction } from './docked-toolbar-action'
import type { MDCFloatingToolbar } from './floating-toolbar'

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

describe('mdc-docked-toolbar & mdc-floating-toolbar (DOM)', () => {
    it('renders docked-toolbar with role="toolbar", horizontal orientation, and roving keyboard navigation', async () => {
        const el = await fixture<MDCDockedToolbar>(html`
            <mdc-docked-toolbar aria-label="Formatting">
                <mdc-docked-toolbar-action label="Bold"></mdc-docked-toolbar-action>
                <mdc-docked-toolbar-action label="Italic" disabled></mdc-docked-toolbar-action>
                <mdc-docked-toolbar-action label="Underline"></mdc-docked-toolbar-action>
            </mdc-docked-toolbar>
        `)
        await el.updateComplete

        const container = el.shadowRoot!.querySelector('.container')!
        expect(container.getAttribute('role')).toBe('toolbar')
        expect(container.getAttribute('aria-orientation')).toBe('horizontal')
        expect(container.getAttribute('aria-label')).toBe('Formatting')

        const actions = Array.from(el.querySelectorAll('mdc-docked-toolbar-action')) as MDCDockedToolbarAction[]
        actions[0].focus()
        actions[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, composed: true }))
        expect(document.activeElement).toBe(actions[2])

        actions[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, composed: true }))
        expect(document.activeElement).toBe(actions[0])

        actions[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, composed: true }))
        expect(document.activeElement).toBe(actions[2])
    })

    it('renders floating-toolbar with vertical orientation, expand/collapse inertness, and events', async () => {
        const el = await fixture<MDCFloatingToolbar>(html`
            <mdc-floating-toolbar orientation="vertical" aria-label="Canvas tools">
                <button type="button">Pen</button>
                <button type="button">Eraser</button>
            </mdc-floating-toolbar>
        `)
        await el.updateComplete

        const container = el.shadowRoot!.querySelector('.container')!
        expect(container.getAttribute('role')).toBe('toolbar')
        expect(container.getAttribute('aria-orientation')).toBe('vertical')
        expect(container.getAttribute('aria-label')).toBe('Canvas tools')
        expect(container.getAttribute('aria-hidden')).toBe('false')
        expect(container.hasAttribute('inert')).toBe(false)

        const collapsePromise = oneEvent<CustomEvent>(el, 'toolbar-expanded-change')
        el.collapse()
        const evt = await collapsePromise
        await el.updateComplete

        expect(evt.detail.expanded).toBe(false)
        expect(container.getAttribute('aria-hidden')).toBe('true')
        expect(container.hasAttribute('inert')).toBe(true)
    })
})
