// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
    fixture,
    mockMatchMedia,
    nextFrame,
    oneEvent,
    pressKey,
    simulatePointerDrag,
    waitForUpdates,
} from '../../utils/testing/fixture'
import './list'
import './list-item'
import type { MDCList } from './list'
import type { MDCListItem } from './list-item'
import {
    ListItemExpandChangeEvent,
    ListItemSwipeActionEvent,
    ListItemSwipeChangeEvent,
    ListSelectionChangeEvent,
    type IMDCListItemExpandChangeDetail,
    type IMDCListItemSwipeActionDetail,
    type IMDCListItemSwipeChangeDetail,
    type IMDCListSelectionChangeDetail,
} from './list.interface'

function mockSwipeGeometry(
    item: MDCListItem,
    { rowWidth = 320, startTrackWidth = 80, endTrackWidth = 80 }: {
        rowWidth?: number
        startTrackWidth?: number
        endTrackWidth?: number
    } = {},
): HTMLElement {
    const swipeRow = item.shadowRoot!.querySelector<HTMLElement>('.swipe-row')!
    swipeRow.getBoundingClientRect = () => ({
        left: 0,
        top: 0,
        right: rowWidth,
        bottom: 56,
        width: rowWidth,
        height: 56,
        x: 0,
        y: 0,
        toJSON: () => ({}),
    })
    const startTrack = item.shadowRoot!.querySelector<HTMLElement>('.swipe-actions.start .swipe-actions-track')
    if (startTrack) {
        Object.defineProperty(startTrack, 'scrollWidth', { value: startTrackWidth, configurable: true })
    }
    const endTrack = item.shadowRoot!.querySelector<HTMLElement>('.swipe-actions.end .swipe-actions-track')
    if (endTrack) {
        Object.defineProperty(endTrack, 'scrollWidth', { value: endTrackWidth, configurable: true })
    }
    return swipeRow
}

describe('mdc-list & mdc-list-item (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.restoreAllMocks()
    })

    it('renders role="list" by default and role="listbox" when selection-mode is set', async () => {
        const el = await fixture<MDCList>(html`
            <mdc-list aria-label="Contacts">
                <mdc-list-item type="button">Alice</mdc-list-item>
                <mdc-list-item type="button">Bob</mdc-list-item>
            </mdc-list>
        `)
        await el.updateComplete

        const container = el.shadowRoot!.querySelector('.container')!
        expect(container.getAttribute('role')).toBe('list')
        expect(container.hasAttribute('aria-multiselectable')).toBe(false)

        el.selectionMode = 'multiple'
        await el.updateComplete
        expect(container.getAttribute('role')).toBe('listbox')
        expect(container.getAttribute('aria-multiselectable')).toBe('true')

        const items = Array.from(el.querySelectorAll('mdc-list-item')) as MDCListItem[]
        await waitForUpdates(...items)
        items[0].selected = true
        await items[0].updateComplete
        const button = items[0].shadowRoot!.querySelector<HTMLElement>('button')!
        expect(button.getAttribute('role')).toBe('option')
        expect(button.getAttribute('aria-selected')).toBe('true')
    })

    it('coerces type to link when href is set and link items are never disabled', async () => {
        const item = await fixture<MDCListItem>(html`
            <mdc-list-item type="button" disabled href="https://example.com" target="_blank">
                Docs
            </mdc-list-item>
        `)
        await item.updateComplete

        expect(item.type).toBe('link')
        expect(item.isDisabled).toBe(false)
        expect(item.isDisabledOrSoftDisabled).toBe(false)
        const anchor = item.shadowRoot!.querySelector<HTMLAnchorElement>('a.container')
        expect(anchor).not.toBeNull()
        expect(anchor?.getAttribute('href')).toBe('https://example.com')
        expect(anchor?.getAttribute('target')).toBe('_blank')
    })

    it('assigns segmented positions across contiguous runs split by non-item elements', async () => {
        const list = await fixture<MDCList>(html`
            <mdc-list variant="segmented">
                <mdc-list-item type="button">First</mdc-list-item>
                <mdc-list-item type="button">Middle</mdc-list-item>
                <mdc-list-item type="button">Last</mdc-list-item>
                <div role="separator"></div>
                <mdc-list-item type="button">Solo</mdc-list-item>
            </mdc-list>
        `)
        await nextFrame()
        await waitForUpdates(list, ...list.items)

        expect(list.items.map((item) => item.position)).toEqual(['first', 'middle', 'last', 'single'])
        expect(list.items.every((item) => item.variant === 'segmented')).toBe(true)
    })

    it('manages roving tabindex and Arrow / Home / End navigation skipping disabled and text items', async () => {
        const el = await fixture<MDCList>(html`
            <mdc-list>
                <mdc-list-item type="text">Header</mdc-list-item>
                <mdc-list-item type="button">First</mdc-list-item>
                <mdc-list-item type="button" disabled>Disabled</mdc-list-item>
                <mdc-list-item type="button">Last</mdc-list-item>
            </mdc-list>
        `)
        await el.updateComplete

        const items = Array.from(el.querySelectorAll('mdc-list-item')) as MDCListItem[]
        await nextFrame()
        await waitForUpdates(...items)

        expect(items[0].listTabIndex).toBe(-1)
        expect(items[1].listTabIndex).toBe(0)
        expect(items[2].listTabIndex).toBe(-1)
        expect(items[3].listTabIndex).toBe(-1)

        items[1].focus()
        pressKey(items[1], 'ArrowDown')
        expect(document.activeElement).toBe(items[3])
        expect(items[3].listTabIndex).toBe(0)
        expect(items[1].listTabIndex).toBe(-1)

        pressKey(items[3], 'ArrowUp')
        expect(document.activeElement).toBe(items[1])

        pressKey(items[1], 'ArrowRight')
        expect(document.activeElement).toBe(items[3])

        pressKey(items[3], 'ArrowLeft')
        expect(document.activeElement).toBe(items[1])

        pressKey(items[1], 'End')
        expect(document.activeElement).toBe(items[3])

        pressKey(items[3], 'Home')
        expect(document.activeElement).toBe(items[1])

        el.activateNextItem()
        expect(document.activeElement).toBe(items[3])
        el.activatePreviousItem()
        expect(document.activeElement).toBe(items[1])
    })

    it('handles RTL ArrowLeft / ArrowRight navigation and list disabled propagation', async () => {
        const el = await fixture<MDCList>(html`
            <mdc-list style="direction: rtl">
                <mdc-list-item type="button">One</mdc-list-item>
                <mdc-list-item type="button">Two</mdc-list-item>
            </mdc-list>
        `)
        await nextFrame()
        const items = Array.from(el.querySelectorAll('mdc-list-item')) as MDCListItem[]
        await waitForUpdates(el, ...items)

        items[0].focus()
        pressKey(items[0], 'ArrowLeft')
        expect(document.activeElement).toBe(items[1])

        pressKey(items[1], 'ArrowRight')
        expect(document.activeElement).toBe(items[0])

        el.disabled = true
        await waitForUpdates(el, ...items)
        expect(items.every((item) => item.isDisabled)).toBe(true)
        expect(items.every((item) => item.listTabIndex === -1)).toBe(true)
    })

    it('handles single selection, selectionRequired, and multiple selection', async () => {
        const single = await fixture<MDCList>(html`
            <mdc-list selection-mode="single">
                <mdc-list-item type="button" selected>Wi-Fi</mdc-list-item>
                <mdc-list-item type="button">Bluetooth</mdc-list-item>
            </mdc-list>
        `)
        await nextFrame()
        const singleItems = Array.from(single.querySelectorAll('mdc-list-item')) as MDCListItem[]
        await waitForUpdates(single, ...singleItems)

        expect(single.selectedIndexes).toEqual([0])

        const firstChange = oneEvent<CustomEvent<IMDCListSelectionChangeDetail>>(single, ListSelectionChangeEvent)
        singleItems[1].click()
        const evt1 = await firstChange
        await waitForUpdates(single, ...singleItems)

        expect(evt1.detail.selectedIndexes).toEqual([1])
        expect(singleItems[0].selected).toBe(false)
        expect(singleItems[1].selected).toBe(true)

        // Deselect allowed when selectionRequired is false
        const deselectChange = oneEvent<CustomEvent<IMDCListSelectionChangeDetail>>(single, ListSelectionChangeEvent)
        singleItems[1].click()
        const evt2 = await deselectChange
        await waitForUpdates(single, ...singleItems)
        expect(evt2.detail.selectedIndexes).toEqual([])
        expect(singleItems[1].selected).toBe(false)

        // Prevent deselect when selectionRequired is true
        single.selectionRequired = true
        singleItems[0].click()
        await waitForUpdates(single, ...singleItems)
        expect(single.selectedIndexes).toEqual([0])

        const extraEvents: unknown[] = []
        single.addEventListener(ListSelectionChangeEvent, (e) => extraEvents.push(e))
        singleItems[0].click()
        await waitForUpdates(single, ...singleItems)
        expect(singleItems[0].selected).toBe(true)
        expect(extraEvents).toHaveLength(0)

        // Multiple selection mode
        const multi = await fixture<MDCList>(html`
            <mdc-list selection-mode="multiple">
                <mdc-list-item type="button">Alpha</mdc-list-item>
                <mdc-list-item type="button">Beta</mdc-list-item>
            </mdc-list>
        `)
        await nextFrame()
        const multiItems = Array.from(multi.querySelectorAll('mdc-list-item')) as MDCListItem[]
        await waitForUpdates(multi, ...multiItems)

        multiItems[0].click()
        multiItems[1].click()
        await waitForUpdates(multi, ...multiItems)
        expect(multi.selectedIndexes).toEqual([0, 1])

        multiItems[0].click()
        await waitForUpdates(multi, ...multiItems)
        expect(multi.selectedIndexes).toEqual([1])
    })

    it('supports softDisabled and disabledCursor while blocking click and Enter/Space activation', async () => {
        const list = await fixture<MDCList>(html`
            <mdc-list selection-mode="single">
                <mdc-list-item type="button" disabled>Hard disabled</mdc-list-item>
                <mdc-list-item type="button" soft-disabled disabled-cursor>Soft disabled</mdc-list-item>
            </mdc-list>
        `)
        await nextFrame()
        const items = Array.from(list.querySelectorAll('mdc-list-item')) as MDCListItem[]
        await waitForUpdates(list, ...items)

        expect(items[0].listTabIndex).toBe(-1)
        expect(items[1].listTabIndex).toBe(0)
        expect(items[1].isDisabled).toBe(false)
        expect(items[1].isDisabledOrSoftDisabled).toBe(true)

        items[1].click()
        await items[1].updateComplete
        expect(items[1].selected).toBe(false)

        const enterEvt = pressKey(items[1], 'Enter')
        expect(enterEvt.defaultPrevented).toBe(true)
        const spaceEvt = pressKey(items[1], ' ')
        expect(spaceEvt.defaultPrevented).toBe(true)
    })

    describe('ListItemExpansionController (standalone & list-managed)', () => {
        it('expands/collapses standalone item with slotted children, updates positions, and completes transitionend', async () => {
            const media = mockMatchMedia(false)
            try {
                const parent = await fixture<MDCListItem>(html`
                    <mdc-list-item expandable variant="segmented" .selectionMode=${'single'}>
                        Parent
                        <mdc-list-item slot="children" type="button">Child 1</mdc-list-item>
                        <mdc-list-item slot="children" type="button">Child 2</mdc-list-item>
                        <mdc-list-item slot="children" type="button">Child 3</mdc-list-item>
                    </mdc-list-item>
                `)
                await nextFrame()
                await waitForUpdates(parent, ...parent.childItems)

                expect(parent.isExpandable).toBe(true)
                expect(parent.hasChildren).toBe(true)
                expect(parent.childItems).toHaveLength(3)
                expect(parent.position).toBe('single')
                expect(parent.expanded).toBe(false)

                const collapseEl = parent.shadowRoot!.querySelector<HTMLElement>('.children-collapse')!
                expect(collapseEl.hasAttribute('inert')).toBe(true)
                expect(collapseEl.getAttribute('aria-hidden')).toBe('true')

                const expandPromise = oneEvent<CustomEvent<IMDCListItemExpandChangeDetail>>(
                    parent,
                    ListItemExpandChangeEvent,
                )
                parent.click()
                const expandEvt = await expandPromise
                await waitForUpdates(parent, ...parent.childItems)

                expect(expandEvt.detail.expanded).toBe(true)
                expect(parent.expanded).toBe(true)
                expect(parent.position).toBe('first')
                expect(parent.childItems.map((c) => c.position)).toEqual(['middle', 'middle', 'last'])
                expect(parent.childItems.every((c) => c.variant === 'segmented')).toBe(true)
                expect(parent.childItems.every((c) => c.selectionMode === 'single')).toBe(true)
                expect(collapseEl.hasAttribute('inert')).toBe(false)
                expect(collapseEl.getAttribute('aria-hidden')).toBe('false')

                // Propagates disabled state to standalone children
                parent.disabled = true
                await waitForUpdates(parent, ...parent.childItems)
                expect(parent.childItems.every((c) => c.isDisabled)).toBe(true)
                parent.disabled = false
                await waitForUpdates(parent, ...parent.childItems)

                // Transition end on collapse element clears pending state cleanly
                const te = new Event('transitionend', { bubbles: true })
                Object.defineProperty(te, 'propertyName', { value: 'grid-template-rows' })
                collapseEl.dispatchEvent(te)
                await parent.updateComplete

                // Collapse again
                parent.click()
                await waitForUpdates(parent, ...parent.childItems)
                expect(parent.expanded).toBe(false)
                expect(parent.position).toBe('single')
            } finally {
                media.restore()
            }
        })

        it('updates list-managed expandable segmented positions and preserves child selection on collapse', async () => {
            const list = await fixture<MDCList>(html`
                <mdc-list variant="segmented" selection-mode="single">
                    <mdc-list-item type="button" expandable>
                        Group
                        <mdc-list-item slot="children" type="button">Sub 1</mdc-list-item>
                        <mdc-list-item slot="children" type="button" selected>Sub 2</mdc-list-item>
                        <mdc-list-item slot="children" type="button">Sub 3</mdc-list-item>
                    </mdc-list-item>
                </mdc-list>
            `)
            await nextFrame()
            const parent = list.querySelector('mdc-list-item') as MDCListItem
            await waitForUpdates(list, parent, ...parent.childItems)

            expect(list.items).toEqual([parent])
            expect(parent.position).toBe('single')
            expect(parent.childItems[0].listTabIndex).toBe(-1)

            parent.click()
            await waitForUpdates(list, parent, ...parent.childItems)

            expect(parent.expanded).toBe(true)
            expect(list.items).toHaveLength(4)
            expect(list.items.map((item) => item.position)).toEqual(['first', 'middle', 'middle', 'last'])
            expect(parent.childItems[1].selected).toBe(true)
            expect(parent.selected).toBe(false)

            // Dynamic child addition via DOM triggers slotchange and updates list items
            const dynamicChild = document.createElement('mdc-list-item') as MDCListItem
            dynamicChild.type = 'button'
            dynamicChild.slot = 'children'
            dynamicChild.textContent = 'Sub 4'
            const childrenChange = oneEvent(parent, 'mdc-list-item-children-change')
            parent.appendChild(dynamicChild)
            await childrenChange
            await waitForUpdates(list, parent, ...parent.childItems)
            expect(parent.childItems).toHaveLength(4)
            expect(list.items).toHaveLength(5)
            expect(list.items.map((item) => item.position)).toEqual(['first', 'middle', 'middle', 'middle', 'last'])

            parent.click()
            await waitForUpdates(list, parent)
            expect(parent.expanded).toBe(false)
            expect(list.items).toEqual([parent])
            expect(parent.position).toBe('single')
        })
    })

    describe('ListItemSwipeController (black-box pointer, click, keyboard, RTL, haptics)', () => {
        it('supports openSwipe/closeSwipe, default side, mutual exclusion, Escape key, and action clicks', async () => {
            const list = await fixture<MDCList>(html`
                <mdc-list selection-mode="single">
                    <mdc-list-item type="button" id="item-a">
                        Item A
                        <button slot="swipe-start" type="button" id="pin-btn">Pin</button>
                        <button slot="swipe-end" type="button" id="archive-btn">Archive</button>
                        <button slot="swipe-end" type="button" id="delete-btn">Delete</button>
                    </mdc-list-item>
                    <mdc-list-item type="button" id="item-b">
                        Item B
                        <button slot="swipe-start" type="button">Star</button>
                    </mdc-list-item>
                </mdc-list>
            `)
            await nextFrame()
            const itemA = list.querySelector<MDCListItem>('#item-a')!
            const itemB = list.querySelector<MDCListItem>('#item-b')!
            await waitForUpdates(list, itemA, itemB)

            expect(itemA.hasSwipeActions).toBe(true)
            expect(itemA.querySelector('#pin-btn')!.hasAttribute('data-swipe-primary')).toBe(true)
            expect(itemA.querySelector('#delete-btn')!.hasAttribute('data-swipe-primary')).toBe(true)
            expect(itemA.querySelector('#archive-btn')!.hasAttribute('data-swipe-primary')).toBe(false)

            // Default openSwipe() prefers 'end' when swipe-end exists, else 'start'
            const openChange = oneEvent<CustomEvent<IMDCListItemSwipeChangeDetail>>(itemA, ListItemSwipeChangeEvent)
            itemA.openSwipe()
            const openEvt = await openChange
            await itemA.updateComplete
            expect(openEvt.detail.state).toBe('open-end')
            expect(itemA.swipeState).toBe('open-end')

            // Mutual exclusion: opening itemB (defaults to 'start' since only swipe-start exists) closes itemA
            itemB.openSwipe()
            await waitForUpdates(itemA, itemB)
            expect(itemB.swipeState).toBe('open-start')
            expect(itemA.swipeState).toBe('closed')

            // Escape closes open swipe and keeps focus
            pressKey(itemB, 'Escape')
            await itemB.updateComplete
            expect(itemB.swipeState).toBe('closed')

            // Tapping an open row closes swipe rather than activating selection
            itemA.openSwipe('start')
            await itemA.updateComplete
            itemA.click()
            await itemA.updateComplete
            expect(itemA.swipeState).toBe('closed')
            expect(itemA.selected).toBe(false)

            // Clicking a slotted swipe action dispatches list-item-swipe-action
            itemA.openSwipe('end')
            await itemA.updateComplete
            const actionPromise = oneEvent<CustomEvent<IMDCListItemSwipeActionDetail>>(itemA, ListItemSwipeActionEvent)
            itemA.querySelector<HTMLButtonElement>('#delete-btn')!.dispatchEvent(
                new MouseEvent('click', { bubbles: true, composed: true }),
            )
            const actionEvt = await actionPromise
            expect(actionEvt.detail).toEqual({
                item: itemA,
                side: 'end',
                action: itemA.querySelector('#delete-btn'),
                trigger: 'click',
            })

            // Clicking .swipe-actions wrapper outside action buttons does not dispatch
            const strayActions: unknown[] = []
            itemA.addEventListener(ListItemSwipeActionEvent, (e) => strayActions.push(e))
            itemA.shadowRoot!.querySelector<HTMLElement>('.swipe-actions.end')!.click()
            expect(strayActions).toHaveLength(0)

            // Removing all slotted swipe-end actions while open-end closes swipe automatically
            itemA.querySelector('#archive-btn')!.remove()
            itemA.querySelector('#delete-btn')!.remove()
            await nextFrame()
            await itemA.updateComplete
            expect(itemA.swipeState).toBe('closed')
            expect(itemA.hasSwipeEnd).toBe(false)

            // Requesting openSwipe('end') when no swipe-end exists is a no-op
            itemA.openSwipe('end')
            expect(itemA.swipeState).toBe('closed')
        })

        it('closes open swipe when clicking a non-interactive type="text" row', async () => {
            const item = await fixture<MDCListItem>(html`
                <mdc-list-item type="text">
                    Plain row
                    <button slot="swipe-end" type="button">Remove</button>
                </mdc-list-item>
            `)
            await nextFrame()
            await item.updateComplete

            item.openSwipe('end')
            await item.updateComplete
            expect(item.swipeState).toBe('open-end')

            item.shadowRoot!.querySelector<HTMLElement>('li.container')!.click()
            await item.updateComplete
            expect(item.swipeState).toBe('closed')
        })

        it('reveals start/end via simulatePointerDrag, snaps by threshold/velocity, and suppresses post-drag click', async () => {
            const item = await fixture<MDCListItem>(html`
                <mdc-list-item type="button">
                    Swipe me
                    <button slot="swipe-start" type="button">Star</button>
                    <button slot="swipe-end" type="button">Delete</button>
                </mdc-list-item>
            `)
            await nextFrame()
            await item.updateComplete
            const swipeRow = mockSwipeGeometry(item, { rowWidth: 320, startTrackWidth: 80, endTrackWidth: 80 })
            const button = item.shadowRoot!.querySelector<HTMLElement>('button.container')!

            // Drag right to open swipe-start
            simulatePointerDrag(button, { from: { x: 40, y: 24 }, to: { x: 140, y: 24 }, steps: 6 })
            await item.updateComplete
            expect(item.swipeState).toBe('open-start')

            // Immediate click after drag is suppressed (row stays open instead of toggling closed)
            button.click()
            await item.updateComplete
            expect(item.swipeState).toBe('open-start')

            // Dragging back toward start closes open-start without overshooting into swipe-end
            simulatePointerDrag(button, { from: { x: 140, y: 24 }, to: { x: 70, y: 24 }, steps: 6 })
            await item.updateComplete
            expect(item.swipeState).toBe('closed')

            // Drag left to open swipe-end
            simulatePointerDrag(button, { from: { x: 200, y: 24 }, to: { x: 110, y: 24 }, steps: 6 })
            await item.updateComplete
            expect(item.swipeState).toBe('open-end')

            // Small drag below 50% threshold with stale timestamp snaps back closed
            item.closeSwipe()
            await item.updateComplete
            simulatePointerDrag(button, { from: { x: 200, y: 24 }, to: { x: 185, y: 24 }, steps: 2 })
            await item.updateComplete
            expect(item.swipeState).toBe('closed')

            // Micro-jitter (< 8px) and vertical scroll gesture (dy >= dx) do not engage swipe
            simulatePointerDrag(button, { from: { x: 100, y: 20 }, to: { x: 104, y: 22 }, steps: 2 })
            expect(item.hasAttribute('swiping')).toBe(false)
            simulatePointerDrag(button, { from: { x: 100, y: 20 }, to: { x: 108, y: 60 }, steps: 4 })
            expect(item.hasAttribute('swiping')).toBe(false)
            expect(item.swipeState).toBe('closed')

            // Pointer cancel aborts drag cleanly without changing state
            simulatePointerDrag(button, { from: { x: 200, y: 24 }, to: { x: 100, y: 24 }, steps: 5, cancel: true })
            await item.updateComplete
            expect(item.hasAttribute('swiping')).toBe(false)
            expect(item.swipeState).toBe('closed')

            // Non-primary mouse button does not start drag
            button.dispatchEvent(new PointerEvent('pointerdown', {
                pointerId: 9,
                pointerType: 'mouse',
                button: 2,
                clientX: 200,
                clientY: 24,
                bubbles: true,
                composed: true,
            }))
            swipeRow.dispatchEvent(new PointerEvent('pointermove', {
                pointerId: 9,
                pointerType: 'mouse',
                clientX: 100,
                clientY: 24,
                bubbles: true,
                composed: true,
            }))
            expect(item.hasAttribute('swiping')).toBe(false)
        })

        it('handles swipe-primary-mode none, direct, indirect, haptics, and missing-side clamp', async () => {
            const media = mockMatchMedia(false)
            const vibrate = vi.fn(() => true)
            Object.defineProperty(globalThis.navigator, 'vibrate', {
                value: vibrate,
                configurable: true,
            })

            try {
                const item = await fixture<MDCListItem>(html`
                    <mdc-list-item type="button" expandable expanded swipe-primary-mode="none">
                        Swipe primary
                        <button slot="swipe-end" type="button" id="primary-end">Delete</button>
                    </mdc-list-item>
                `)
                await nextFrame()
                await item.updateComplete
                mockSwipeGeometry(item, { rowWidth: 240, endTrackWidth: 64 })
                const button = item.shadowRoot!.querySelector<HTMLElement>('button.container')!

                // Dragging toward start when only swipe-end exists clamps to 0 and stays closed
                simulatePointerDrag(button, { from: { x: 40, y: 24 }, to: { x: 140, y: 24 }, steps: 4 })
                await item.updateComplete
                expect(item.swipeState).toBe('closed')

                // Overswipe in 'none' mode applies rubber-band overshoot and snaps open without committing
                const noneActions: unknown[] = []
                item.addEventListener(ListItemSwipeActionEvent, (e) => noneActions.push(e))
                simulatePointerDrag(button, { from: { x: 230, y: 24 }, to: { x: 10, y: 24 }, steps: 6 })
                await item.updateComplete
                expect(item.swipeState).toBe('open-end')
                expect(noneActions).toHaveLength(0)

                // Overswipe in 'indirect' mode: first swipe from closed does NOT commit; second swipe from open-end DOES commit
                item.closeSwipe()
                item.swipePrimaryMode = 'indirect'
                await item.updateComplete
                simulatePointerDrag(button, { from: { x: 230, y: 24 }, to: { x: 10, y: 24 }, steps: 6 })
                await item.updateComplete
                expect(item.swipeState).toBe('open-end')
                expect(noneActions).toHaveLength(0)

                const indirectCommit = oneEvent<CustomEvent<IMDCListItemSwipeActionDetail>>(item, ListItemSwipeActionEvent)
                simulatePointerDrag(button, { from: { x: 200, y: 24 }, to: { x: 40, y: 24 }, steps: 6 })
                const indirectEvt = await indirectCommit
                await item.updateComplete
                expect(indirectEvt.detail.trigger).toBe('swipe')
                expect(indirectEvt.detail.side).toBe('end')
                expect(item.swipeState).toBe('closed')
                expect(vibrate).toHaveBeenCalledWith(15)

                // Direct mode commits in a single full swipe
                item.swipePrimaryMode = 'direct'
                await item.updateComplete
                const directCommit = oneEvent<CustomEvent<IMDCListItemSwipeActionDetail>>(item, ListItemSwipeActionEvent)
                simulatePointerDrag(button, { from: { x: 230, y: 24 }, to: { x: 10, y: 24 }, steps: 6 })
                const directEvt = await directCommit
                await item.updateComplete
                expect(directEvt.detail.trigger).toBe('swipe')
                expect(item.swipeState).toBe('closed')
            } finally {
                media.restore()
                Reflect.deleteProperty(globalThis.navigator, 'vibrate')
            }
        })

        it('respects RTL swipe direction and cleans up active drag on host disconnect', async () => {
            const item = await fixture<MDCListItem>(html`
                <mdc-list-item type="button" style="direction: rtl">
                    RTL swipe
                    <button slot="swipe-start" type="button">Star</button>
                    <button slot="swipe-end" type="button">Archive</button>
                </mdc-list-item>
            `)
            await nextFrame()
            await item.updateComplete
            mockSwipeGeometry(item, { rowWidth: 300, startTrackWidth: 72, endTrackWidth: 72 })
            const button = item.shadowRoot!.querySelector<HTMLElement>('button.container')!

            // In RTL, dragging physically left (dx < 0) moves toward logical inline-end -> reveals swipe-start
            simulatePointerDrag(button, { from: { x: 200, y: 24 }, to: { x: 100, y: 24 }, steps: 5 })
            await item.updateComplete
            expect(item.swipeState).toBe('open-start')

            // Disconnect mid-drag cleans up swiping state and drag styles
            item.closeSwipe()
            await item.updateComplete
            button.dispatchEvent(new PointerEvent('pointerdown', {
                pointerId: 3,
                pointerType: 'touch',
                button: 0,
                clientX: 100,
                clientY: 24,
                bubbles: true,
                composed: true,
            }))
            item.shadowRoot!.querySelector<HTMLElement>('.swipe-row')!.dispatchEvent(new PointerEvent('pointermove', {
                pointerId: 3,
                pointerType: 'touch',
                clientX: 150,
                clientY: 24,
                bubbles: true,
                composed: true,
            }))
            expect(item.hasAttribute('swiping')).toBe(true)

            item.remove()
            expect(item.hasAttribute('swiping')).toBe(false)
            expect(item.style.getPropertyValue('--_swipe-content-extra')).toBe('')
        })
    })
})
