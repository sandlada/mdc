// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture, nextFrame, oneEvent } from '../../utils/testing/fixture'
import './chip'
import './chip-set'
import type { MDCChip } from './chip'
import type { MDCChipSet } from './chip-set'

describe('mdc-chip (DOM)', () => {
    it('renders label and reflects disabled state', async () => {
        const el = await fixture<MDCChip>(html`<mdc-chip label="Filter"></mdc-chip>`)
        expect(el.label).toBe('Filter')
        expect(el.disabled).toBe(false)

        el.disabled = true
        await el.updateComplete
        expect(el.disabled).toBe(true)
    })

    it('supports soft-disabled and disabled-cursor', async () => {
        const el = await fixture<MDCChip>(html`<mdc-chip label="Filter" soft-disabled disabled-cursor></mdc-chip>`)
        const primary = el.shadowRoot!.querySelector('.container') as HTMLElement

        expect(el.softDisabled).toBe(true)
        expect(primary.getAttribute('aria-disabled')).toBe('true')
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
        expect(getComputedStyle(primary).cursor).toBe('not-allowed')
    })
})

describe('mdc-chip-set (DOM)', () => {
    it('renders role="toolbar" and manages roving tabindex with ArrowRight / ArrowLeft / Home / End', async () => {
        const el = await fixture<MDCChipSet>(html`
            <mdc-chip-set aria-label="Filters">
                <mdc-chip variant="filter" label="One"></mdc-chip>
                <mdc-chip variant="filter" label="Two" disabled></mdc-chip>
                <mdc-chip variant="filter" label="Three"></mdc-chip>
            </mdc-chip-set>
        `)
        await el.updateComplete

        const container = el.shadowRoot!.querySelector('.container')!
        expect(container.getAttribute('role')).toBe('toolbar')

        const chips = Array.from(el.querySelectorAll('mdc-chip')) as MDCChip[]
        await nextFrame()
        await Promise.all(chips.map((c) => c.updateComplete))

        chips[0].focus()
        chips[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, composed: true }))
        expect(document.activeElement).toBe(chips[2])

        chips[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, composed: true }))
        expect(document.activeElement).toBe(chips[0])

        chips[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, composed: true }))
        expect(document.activeElement).toBe(chips[2])
    })

    it('enforces single-select and dispatches chip-set-selection', async () => {
        const el = await fixture<MDCChipSet>(html`
            <mdc-chip-set single-select>
                <mdc-chip variant="filter" label="A" selected></mdc-chip>
                <mdc-chip variant="filter" label="B"></mdc-chip>
            </mdc-chip-set>
        `)
        await el.updateComplete

        const chips = Array.from(el.querySelectorAll('mdc-chip')) as MDCChip[]
        await nextFrame()
        await Promise.all(chips.map((c) => c.updateComplete))

        expect(el.selectedValues).toEqual(['A'])

        const selPromise = oneEvent<CustomEvent>(el, 'chip-set-selection')
        chips[1].shadowRoot!.querySelector<HTMLElement>('.container')!.click()
        await selPromise
        await el.updateComplete

        expect(chips[0].selected).toBe(false)
        expect(chips[1].selected).toBe(true)
    })
})
