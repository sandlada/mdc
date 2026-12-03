// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import '../button/button'
import '../button/toggle-button'
import './button-group'
import type { MDCButtonGroup } from './button-group'
import { ButtonGroupInteractionEvent, ButtonGroupSelectionEvent } from './button-group.interface'
import type { MDCButton } from '../button/button'
import type { MDCTogglableButton } from '../button/toggle-button'

describe('mdc-button-group (DOM)', () => {
    describe('ARIA attributes', () => {
        it('uses role="group" by default and role="radiogroup" in single selection-mode', async () => {
            const el = await fixture<MDCButtonGroup>(html`
                <mdc-button-group aria-label="Text alignment">
                    <mdc-button>Left</mdc-button>
                    <mdc-button>Right</mdc-button>
                </mdc-button-group>
            `)
            const container = el.shadowRoot!.querySelector('.container')!
            expect(container.getAttribute('role')).toBe('group')
            expect(container.getAttribute('aria-label')).toBe('Text alignment')
            expect(container.getAttribute('aria-disabled')).toBe('false')

            el.selectionMode = 'single'
            await el.updateComplete
            expect(container.getAttribute('role')).toBe('radiogroup')
        })

        it('sets aria-disabled="true" when disabled or soft-disabled', async () => {
            const el = await fixture<MDCButtonGroup>(html`
                <mdc-button-group soft-disabled>
                    <mdc-button>One</mdc-button>
                </mdc-button-group>
            `)
            const container = el.shadowRoot!.querySelector('.container')!
            expect(container.getAttribute('aria-disabled')).toBe('true')
        })
    })

    describe('Focus management (roving tabindex)', () => {
        it('initializes roving tabindex with 0 on first enabled or selected item and -1 on others', async () => {
            const el = await fixture<MDCButtonGroup>(html`
                <mdc-button-group selection-mode="single">
                    <mdc-toggle-button>A</mdc-toggle-button>
                    <mdc-toggle-button checked>B</mdc-toggle-button>
                    <mdc-toggle-button>C</mdc-toggle-button>
                </mdc-button-group>
            `)
            const items = el.getItems()
            expect(items[0].tabIndex).toBe(-1)
            expect(items[1].tabIndex).toBe(0)
            expect(items[2].tabIndex).toBe(-1)
        })

        it('sets tabIndex=-1 on all items when all are disabled', async () => {
            const el = await fixture<MDCButtonGroup>(html`
                <mdc-button-group disabled>
                    <mdc-button>A</mdc-button>
                    <mdc-button>B</mdc-button>
                </mdc-button-group>
            `)
            const items = el.getItems()
            expect(items.every((item) => item.tabIndex === -1)).toBe(true)
        })
    })

    describe('Keyboard navigation', () => {
        it('navigates horizontally with ArrowLeft/ArrowRight/Home/End and skips disabled items', async () => {
            const el = await fixture<MDCButtonGroup>(html`
                <mdc-button-group orientation="horizontal">
                    <mdc-button>First</mdc-button>
                    <mdc-button disabled>Second</mdc-button>
                    <mdc-button>Third</mdc-button>
                </mdc-button-group>
            `)
            const items = el.getItems() as MDCButton[]
            items[0].focus()

            items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, composed: true }))
            expect(items[0].tabIndex).toBe(-1)
            expect(items[2].tabIndex).toBe(0)
            expect(items[2].shadowRoot!.activeElement).toBe(items[2].shadowRoot!.querySelector('button'))

            // Wraps around from last to first
            items[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, composed: true }))
            expect(items[0].tabIndex).toBe(0)

            // End jumps to last enabled
            items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, composed: true }))
            expect(items[2].tabIndex).toBe(0)

            // Home jumps to first enabled
            items[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, composed: true }))
            expect(items[0].tabIndex).toBe(0)
        })

        it('navigates vertically with ArrowUp/ArrowDown when orientation="vertical"', async () => {
            const el = await fixture<MDCButtonGroup>(html`
                <mdc-button-group orientation="vertical">
                    <mdc-button>Top</mdc-button>
                    <mdc-button>Middle</mdc-button>
                    <mdc-button>Bottom</mdc-button>
                </mdc-button-group>
            `)
            const items = el.getItems() as MDCButton[]
            items[0].focus()

            items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, composed: true }))
            expect(items[1].tabIndex).toBe(0)

            items[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, composed: true }))
            expect(items[0].tabIndex).toBe(0)
        })
    })

    describe('Selection & interaction', () => {
        it('enforces single selection with selection-required and emits button-group-selection-change', async () => {
            const el = await fixture<MDCButtonGroup>(html`
                <mdc-button-group selection-mode="single" selection-required>
                    <mdc-toggle-button checked>One</mdc-toggle-button>
                    <mdc-toggle-button>Two</mdc-toggle-button>
                </mdc-button-group>
            `)
            const onSelection = vi.fn()
            el.addEventListener(ButtonGroupSelectionEvent, onSelection)

            const items = el.getItems() as MDCTogglableButton[]
            // Clicking already-selected item when selection-required=true keeps it selected
            items[0].click()
            await el.updateComplete
            expect(items[0].checked).toBe(true)

            // Clicking second item selects it and deselects first
            items[1].click()
            await el.updateComplete
            expect(items[0].checked).toBe(false)
            expect(items[1].checked).toBe(true)
            expect(onSelection).toHaveBeenCalled()
        })

        it('allows multiple selections in selection-mode="multiple" and emits interaction in "none"', async () => {
            const multi = await fixture<MDCButtonGroup>(html`
                <mdc-button-group selection-mode="multiple">
                    <mdc-toggle-button>Bold</mdc-toggle-button>
                    <mdc-toggle-button>Italic</mdc-toggle-button>
                </mdc-button-group>
            `)
            const multiItems = multi.getItems() as MDCTogglableButton[]
            await Promise.all(multiItems.map((item) => item.updateComplete))
            multiItems[0].click()
            await multiItems[0].updateComplete
            multiItems[1].click()
            await Promise.all([multi.updateComplete, ...multiItems.map((item) => item.updateComplete)])
            expect(multiItems[0].checked).toBe(true)
            expect(multiItems[1].checked).toBe(true)

            const noneGroup = await fixture<MDCButtonGroup>(html`
                <mdc-button-group selection-mode="none">
                    <mdc-button>Action</mdc-button>
                </mdc-button-group>
            `)
            const onInteraction = vi.fn()
            noneGroup.addEventListener(ButtonGroupInteractionEvent, onInteraction)
            noneGroup.getItems()[0].click()
            expect(onInteraction).toHaveBeenCalledTimes(1)
        })
    })
})
