// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './segmented-button'
import './segmented-button-set'
import type { SegmentedButton } from './segmented-button'
import type { SegmentedButtonSet } from './segmented-button-set'
import { SegmentedButtonInteractionEvent, SegmentedButtonSetSelectionEvent } from './segmented-button.interface'

describe('mdc-segmented-button & mdc-segmented-button-set (DOM)', () => {
    describe('ARIA attributes', () => {
        it('renders role="group" with delegated aria-label on set and aria-pressed/aria-disabled on segments', async () => {
            const set = await fixture<SegmentedButtonSet>(html`
                <mdc-segmented-button-set aria-label="View mode">
                    <mdc-segmented-button selected aria-label="List view">List</mdc-segmented-button>
                    <mdc-segmented-button disabled>Grid</mdc-segmented-button>
                    <mdc-segmented-button soft-disabled>Board</mdc-segmented-button>
                </mdc-segmented-button-set>
            `)

            const container = set.shadowRoot!.querySelector('.container')!
            expect(container.getAttribute('role')).toBe('group')
            expect(container.getAttribute('aria-label')).toBe('View mode')

            const buttons = Array.from(set.querySelectorAll('mdc-segmented-button')) as SegmentedButton[]
            const inner0 = buttons[0].shadowRoot!.querySelector('button')!
            const inner1 = buttons[1].shadowRoot!.querySelector('button')!
            const inner2 = buttons[2].shadowRoot!.querySelector('button')!

            expect(inner0.getAttribute('aria-pressed')).toBe('true')
            expect(inner0.getAttribute('aria-label')).toBe('List view')
            expect(inner0.hasAttribute('aria-disabled')).toBe(false)

            expect(inner1.disabled).toBe(true)
            expect(inner1.getAttribute('aria-disabled')).toBe('true')

            expect(inner2.disabled).toBe(false)
            expect(inner2.getAttribute('aria-disabled')).toBe('true')
        })
    })

    describe('Focus management', () => {
        it('delegates focus() and blur() to inner button and sets tabIndex=-1 when disabled', async () => {
            const set = await fixture<SegmentedButtonSet>(html`
                <mdc-segmented-button-set>
                    <mdc-segmented-button>One</mdc-segmented-button>
                    <mdc-segmented-button disabled>Two</mdc-segmented-button>
                </mdc-segmented-button-set>
            `)
            const buttons = Array.from(set.querySelectorAll('mdc-segmented-button')) as SegmentedButton[]
            const inner0 = buttons[0].shadowRoot!.querySelector('button')!
            const inner1 = buttons[1].shadowRoot!.querySelector('button')!

            expect(inner0.tabIndex).toBe(0)
            expect(inner1.tabIndex).toBe(-1)

            buttons[0].focus()
            expect(buttons[0].shadowRoot!.activeElement).toBe(inner0)

            buttons[0].blur()
            expect(buttons[0].shadowRoot!.activeElement).toBeNull()
        })
    })

    describe('Selection & keyboard/click activation', () => {
        it('enforces single-select semantics by default and emits segmented-button-set-selection', async () => {
            const set = await fixture<SegmentedButtonSet>(html`
                <mdc-segmented-button-set>
                    <mdc-segmented-button selected>Day</mdc-segmented-button>
                    <mdc-segmented-button>Week</mdc-segmented-button>
                    <mdc-segmented-button disabled>Month</mdc-segmented-button>
                </mdc-segmented-button-set>
            `)
            const onSelection = vi.fn()
            set.addEventListener(SegmentedButtonSetSelectionEvent, onSelection)

            const buttons = Array.from(set.querySelectorAll('mdc-segmented-button')) as SegmentedButton[]
            // Clicking already-selected in single-select does not deselect
            buttons[0].click()
            await set.updateComplete
            expect(buttons[0].selected).toBe(true)
            expect(onSelection).not.toHaveBeenCalled()

            // Clicking disabled segment does nothing
            buttons[2].click()
            await set.updateComplete
            expect(buttons[2].selected).toBe(false)
            expect(onSelection).not.toHaveBeenCalled()

            // Clicking second segment selects it and deselects first
            buttons[1].click()
            await Promise.all([set.updateComplete, ...buttons.map((b) => b.updateComplete)])
            expect(buttons[0].selected).toBe(false)
            expect(buttons[1].selected).toBe(true)
            expect(onSelection).toHaveBeenCalledTimes(1)
        })

        it('supports multiselect toggling and blocks interaction when soft-disabled', async () => {
            const set = await fixture<SegmentedButtonSet>(html`
                <mdc-segmented-button-set multiselect>
                    <mdc-segmented-button>XS</mdc-segmented-button>
                    <mdc-segmented-button>S</mdc-segmented-button>
                    <mdc-segmented-button soft-disabled>M</mdc-segmented-button>
                </mdc-segmented-button-set>
            `)
            const buttons = Array.from(set.querySelectorAll('mdc-segmented-button')) as SegmentedButton[]
            const onInteraction = vi.fn()
            buttons[2].addEventListener(SegmentedButtonInteractionEvent, onInteraction)

            buttons[0].click()
            buttons[1].click()
            buttons[2].click()
            await Promise.all([set.updateComplete, ...buttons.map((b) => b.updateComplete)])

            expect(buttons[0].selected).toBe(true)
            expect(buttons[1].selected).toBe(true)
            expect(buttons[2].selected).toBe(false)
            expect(onInteraction).not.toHaveBeenCalled()
        })
    })
})
