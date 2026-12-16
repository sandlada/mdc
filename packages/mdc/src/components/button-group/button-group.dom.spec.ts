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
import '../icon-button/icon-button'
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

        it('handles programmatic selection API, out-of-bounds guards, and setIndexDisabled', async () => {
            const el = await fixture<MDCButtonGroup>(html`
                <mdc-button-group selection-mode="single">
                    <mdc-button value="a">A</mdc-button>
                    <mdc-button value="b">B</mdc-button>
                    <mdc-button value="c">C</mdc-button>
                </mdc-button-group>
            `)
            const items = el.getItems() as MDCButton[]
            expect(items[0].getAttribute('data-group-position')).toBe('start')
            expect(items[1].getAttribute('data-group-position')).toBe('middle')
            expect(items[2].getAttribute('data-group-position')).toBe('end')

            // Out-of-bounds calls are safe no-ops
            el.setIndexSelected(-1, true)
            el.setIndexSelected(99, true)
            el.toggleIndexSelected(-1)
            el.toggleIndexSelected(99)
            el.setIndexDisabled(-1, true)
            el.setIndexDisabled(99, true)
            expect(el.getSelectedIndexes()).toEqual([])

            el.setIndexSelected(0, true)
            expect(el.getSelectedIndexes()).toEqual([0])
            expect(el.getSelectedItems()).toEqual([items[0]])
            expect(items[0].hasAttribute('data-group-item-active')).toBe(true)

            // Deselect works when selectionRequired is false
            el.setIndexSelected(0, false)
            expect(el.getSelectedIndexes()).toEqual([])

            // selectionRequired blocks deselecting via setIndexSelected and click
            el.selectionRequired = true
            el.setIndexSelected(1, true)
            expect(el.getSelectedIndexes()).toEqual([1])
            el.setIndexSelected(1, false)
            expect(el.getSelectedIndexes()).toEqual([1])

            // Disabling index blocks selecting it, re-enabling restores it
            el.setIndexDisabled(2, true)
            expect(items[2].disabled).toBe(true)
            el.setIndexSelected(2, true)
            expect(el.getSelectedIndexes()).toEqual([1])

            el.setIndexDisabled(2, false)
            expect(items[2].disabled).toBe(false)
            el.toggleIndexSelected(2)
            expect(el.getSelectedIndexes()).toEqual([2])

            // Plain button click in multiple mode toggles selection
            el.selectionMode = 'multiple'
            await el.updateComplete
            items[0].click()
            expect(el.getSelectedIndexes()).toEqual([0, 2])
            items[0].click()
            expect(el.getSelectedIndexes()).toEqual([2])
        })

        it('handles self-toggling mdc-icon-button and native checkboxes with selectionRequired', async () => {
            const el = await fixture<MDCButtonGroup>(html`
                <mdc-button-group selection-mode="single" selection-required>
                    <mdc-icon-button togglable selected>star</mdc-icon-button>
                    <mdc-icon-button togglable>favorite</mdc-icon-button>
                </mdc-button-group>
            `)
            const items = el.getItems()
            await Promise.all(items.map((item) => (item as MDCButton).updateComplete))

            // Attempting to uncheck the only selected item when selectionRequired=true keeps it selected
            items[0].click()
            await el.updateComplete
            expect(el.getSelectedIndexes()).toEqual([0])

            // Native checkbox children emit change events handled by handleChildChange
            const checkboxGroup = await fixture<MDCButtonGroup>(html`
                <mdc-button-group selection-mode="single" selection-required>
                    <input type="checkbox" value="one" checked />
                    <input type="checkbox" value="two" />
                </mdc-button-group>
            `)
            const boxes = checkboxGroup.getItems() as HTMLInputElement[]
            boxes[0].checked = false
            boxes[0].dispatchEvent(new Event('change', { bubbles: true }))
            expect(boxes[0].checked).toBe(true)

            boxes[1].click()
            await checkboxGroup.updateComplete
            expect(boxes[0].checked).toBe(false)
            expect(boxes[1].checked).toBe(true)
        })
    })

    describe('Render classes, expand-on-active morph, and disabled blocking', () => {
        it('applies variant/size/shape classes, propagates disabled/soft-disabled, and reacts to child mutations', async () => {
            const el = await fixture<MDCButtonGroup>(html`
                <mdc-button-group
                    variant="standard"
                    size="large"
                    shape="square"
                    orientation="vertical"
                    disable-morph
                    expand-on-active
                    soft-disabled
                    disabled-cursor
                >
                    <mdc-button>Only</mdc-button>
                </mdc-button-group>
            `)
            const container = el.shadowRoot!.querySelector('.container')!
            expect(container.classList.contains('standard')).toBe(true)
            expect(container.classList.contains('large')).toBe(true)
            expect(container.classList.contains('square')).toBe(true)
            expect(container.classList.contains('vertical')).toBe(true)
            expect(container.classList.contains('disable-morph')).toBe(true)
            expect(container.classList.contains('expand-on-active')).toBe(true)

            const first = el.getItems()[0] as MDCButton
            expect(first.getAttribute('data-group-position')).toBe('single')
            expect(first.softDisabled).toBe(true)
            expect(first.disabledCursor).toBe(true)

            // Appending a child updates positions via MutationObserver
            const second = document.createElement('mdc-button')
            second.textContent = 'Second'
            el.appendChild(second)
            await Promise.resolve()
            expect(el.getItems()).toHaveLength(2)
            expect(first.getAttribute('data-group-position')).toBe('start')
            expect(second.getAttribute('data-group-position')).toBe('end')
        })

        it('expands pressed item and compresses adjacent neighbors in standard expand-on-active mode', async () => {
            const el = await fixture<MDCButtonGroup>(html`
                <mdc-button-group variant="standard" expand-on-active orientation="horizontal">
                    <mdc-button>A</mdc-button>
                    <mdc-button>B</mdc-button>
                    <mdc-button>C</mdc-button>
                </mdc-button-group>
            `)
            const items = el.getItems()
            for (const item of items) {
                item.getBoundingClientRect = () => new DOMRect(0, 0, 100, 40)
            }

            // Non-primary mouse button is ignored
            items[1].dispatchEvent(new PointerEvent('pointerdown', {
                button: 2,
                pointerType: 'mouse',
                bubbles: true,
                composed: true,
            }))
            expect(items[1].hasAttribute('data-group-item-pressing')).toBe(false)

            // Primary press expands middle item by 15% (115px) and shrinks neighbors by 7.5px each (92.5px)
            items[1].dispatchEvent(new PointerEvent('pointerdown', {
                button: 0,
                pointerType: 'mouse',
                bubbles: true,
                composed: true,
            }))
            expect(items[1].hasAttribute('data-group-item-pressing')).toBe(true)
            expect(items[1].style.width).toBe('115px')
            expect(items[0].style.width).toBe('92.5px')
            expect(items[2].style.width).toBe('92.5px')

            items[1].dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true }))
            expect(items[1].hasAttribute('data-group-item-pressing')).toBe(false)
            expect(items[1].style.width).toBe('')
            expect(items[0].style.width).toBe('')

            // Vertical orientation applies height morph without neighbor compression in connected variant
            el.variant = 'connected'
            el.orientation = 'vertical'
            await el.updateComplete
            items[0].dispatchEvent(new PointerEvent('pointerdown', {
                button: 0,
                pointerType: 'mouse',
                bubbles: true,
                composed: true,
            }))
            expect(items[0].style.height).toBe('46px')
            items[0].dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, composed: true }))
            expect(items[0].style.height).toBe('')
        })

        it('blocks click, press, and keyboard events when disabled', async () => {
            const el = await fixture<MDCButtonGroup>(html`
                <mdc-button-group disabled selection-mode="none">
                    <mdc-button>One</mdc-button>
                    <mdc-button>Two</mdc-button>
                </mdc-button-group>
            `)
            const onInteraction = vi.fn()
            el.addEventListener(ButtonGroupInteractionEvent, onInteraction)
            const items = el.getItems()

            items[0].dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true, composed: true }))
            expect(items[0].hasAttribute('data-group-item-pressing')).toBe(false)

            items[0].click()
            expect(onInteraction).not.toHaveBeenCalled()

            items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, composed: true }))
            expect(items[1].tabIndex).toBe(-1)
        })
    })
})
