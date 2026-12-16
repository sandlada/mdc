// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
    ExpansionController,
    ExpansionGroupController,
    type IExpansionGroupHost,
    type IExpansionGroupItem,
    type IExpansionHost,
} from './index'

class MockExpansionHost extends HTMLElement implements IExpansionHost {
    public expanded = false
    public disabled = false
    public quick = true
    public controllers: ReactiveController[] = []
    public updateComplete = Promise.resolve(true)

    public addController(controller: ReactiveController): void {
        this.controllers.push(controller)
    }
    public removeController(controller: ReactiveController): void {
        const idx = this.controllers.indexOf(controller)
        if (idx >= 0) this.controllers.splice(idx, 1)
    }
    public requestUpdate(): void {}
    public triggerUpdate(): void {
        for (const c of this.controllers) {
            c.hostUpdate?.()
        }
    }
}
customElements.define('mock-expansion-host', MockExpansionHost)

class MockGroupItem extends HTMLElement implements IExpansionGroupItem {
    public expanded = false
    public disabled = false
    public focusHeader = vi.fn()
}
customElements.define('mock-group-item', MockGroupItem)

class MockGroupHost extends HTMLElement implements IExpansionGroupHost<MockGroupItem> {
    public mode: 'multiple' | 'single' = 'single'
    public collapsible = true
    public isItemHeaderFocused?: (item: MockGroupItem, event: KeyboardEvent) => boolean
    public controllers: ReactiveController[] = []
    public updateComplete = Promise.resolve(true)
    public changes: Array<{ expandedIndices: number[]; expanded: boolean }> = []

    public addController(controller: ReactiveController): void {
        this.controllers.push(controller)
    }
    public removeController(controller: ReactiveController): void {
        const idx = this.controllers.indexOf(controller)
        if (idx >= 0) this.controllers.splice(idx, 1)
    }
    public requestUpdate(): void {}
    public getExpansionItems(): MockGroupItem[] {
        return Array.from(this.querySelectorAll('mock-group-item'))
    }
    public onExpansionGroupChange(detail: {
        expandedIndices: number[]
        expandedItems: MockGroupItem[]
        changedItem: MockGroupItem
        expanded: boolean
    }): void {
        this.changes.push({ expandedIndices: detail.expandedIndices, expanded: detail.expanded })
    }
    public connectedCallback(): void {
        for (const c of this.controllers) c.hostConnected?.()
    }
    public disconnectedCallback(): void {
        for (const c of this.controllers) c.hostDisconnected?.()
    }
}
customElements.define('mock-group-host', MockGroupHost)

describe('ExpansionController & ExpansionGroupController', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('dispatches cancelable toggleEvent and lifecycle events on state change', async () => {
        const host = new MockExpansionHost()
        const collapseEl = document.createElement('div')
        const controller = new ExpansionController(host, {
            getCollapseElement: () => collapseEl,
            toggleEvent       : 'test-toggle',
            expandingEvent    : 'test-expanding',
            expandedEvent     : 'test-expanded',
            collapsingEvent   : 'test-collapsing',
            collapsedEvent    : 'test-collapsed',
        })

        const events: string[] = []
        host.addEventListener('test-expanding', () => events.push('expanding'))
        host.addEventListener('test-expanded', () => events.push('expanded'))
        host.addEventListener('test-collapsing', () => events.push('collapsing'))
        host.addEventListener('test-collapsed', () => events.push('collapsed'))

        expect(controller.requestToggle()).toBe(true)
        expect(host.expanded).toBe(true)
        host.triggerUpdate()
        expect(events).toEqual(['expanding', 'expanded'])

        await controller.collapse()
        host.triggerUpdate()
        expect(host.expanded).toBe(false)
        expect(events).toEqual(['expanding', 'expanded', 'collapsing', 'collapsed'])

        host.addEventListener('test-toggle', e => e.preventDefault(), { once: true })
        expect(controller.requestToggle()).toBe(false)
        expect(host.expanded).toBe(false)
    })

    it('coordinates single mode and collapsible guard in ExpansionGroupController', async () => {
        const group = new MockGroupHost()
        const controller = new ExpansionGroupController(group, { toggleEvent: 'item-toggle' })
        const a = new MockGroupItem()
        const b = new MockGroupItem()
        a.expanded = true
        group.append(a, b)
        document.body.appendChild(group)

        // Expand b -> collapses a
        const ev1 = new CustomEvent('item-toggle', { bubbles: true, cancelable: true, detail: { expanded: true } })
        b.dispatchEvent(ev1)
        b.expanded = true
        await Promise.resolve()

        expect(a.expanded).toBe(false)
        expect(b.expanded).toBe(true)
        expect(group.changes.at(-1)?.expandedIndices).toEqual([1])

        // collapsible = false -> prevents collapsing b
        group.collapsible = false
        const ev2 = new CustomEvent('item-toggle', { bubbles: true, cancelable: true, detail: { expanded: false } })
        const allowed = b.dispatchEvent(ev2)
        expect(allowed).toBe(false)

        controller.expandAt(0)
        expect(a.expanded).toBe(true)
        expect(b.expanded).toBe(false)
    })

    it('ignores non-CustomEvent or malformed toggle events in ExpansionGroupController', async () => {
        const group = new MockGroupHost()
        new ExpansionGroupController(group, { toggleEvent: 'item-toggle' })
        const a = new MockGroupItem()
        group.append(a)
        document.body.appendChild(group)

        a.dispatchEvent(new Event('item-toggle', { bubbles: true }))
        a.dispatchEvent(new CustomEvent('item-toggle', { bubbles: true, detail: null }))
        a.dispatchEvent(new CustomEvent('item-toggle', { bubbles: true, detail: { expanded: 'yes' } }))
        await Promise.resolve()

        expect(group.changes).toEqual([])
    })

    it('awaits collapse element getAnimations() when motion is not reduced', async () => {
        const host = new MockExpansionHost()
        host.quick = false
        let resolveAnim!: () => void
        const finished = new Promise<void>((res) => { resolveAnim = res })
        const collapseEl = {
            getAnimations: vi.fn(() => [{ finished }]),
        } as unknown as HTMLElement

        const controller = new ExpansionController(host, {
            getCollapseElement: () => collapseEl,
            expandingEvent: 'test-expanding',
            expandedEvent: 'test-expanded',
        })

        const events: string[] = []
        host.addEventListener('test-expanding', () => events.push('expanding'))
        host.addEventListener('test-expanded', () => events.push('expanded'))

        void controller.expand()
        host.triggerUpdate()
        await Promise.resolve()
        expect(events).toEqual(['expanding'])

        resolveAnim()
        await Promise.resolve()
        await Promise.resolve()
        expect(events).toEqual(['expanding', 'expanded'])
    })

    it('covers lifecycle, disabled/noop guards, transitionend, interruption, and reduced-motion branches', async () => {
        const host = new MockExpansionHost()
        host.quick = false
        let collapseEl: HTMLElement | null = document.createElement('div')
        collapseEl.getAnimations = () => []
        const controller = new ExpansionController(host, {
            getCollapseElement: () => collapseEl,
            transitionProperty: 'height',
            expandedEvent     : 'exp-done',
            collapsedEvent    : 'col-done',
        })

        const events: string[] = []
        host.addEventListener('exp-done', () => events.push('exp-done'))
        host.addEventListener('col-done', () => events.push('col-done'))

        // hostConnected syncs lastExpanded
        host.expanded = true
        controller.hostConnected()
        host.triggerUpdate()
        expect(events).toEqual([])

        // expand() when already expanded and collapse() when already collapsed are no-ops
        await controller.expand()
        host.expanded = false
        controller.hostConnected()
        await controller.collapse()

        // disabled blocks requestToggle
        host.disabled = true
        expect(controller.requestToggle(true)).toBe(false)
        host.disabled = false

        // requestToggle without toggleEvent sets expanded directly
        expect(controller.requestToggle(true)).toBe(true)
        expect(host.expanded).toBe(true)

        // toggle() flips state
        await controller.toggle()
        expect(host.expanded).toBe(false)

        // handleTransitionEnd with wrong target / wrong property / missing element
        const makeTransitionEvent = (target: EventTarget, propertyName: string): TransitionEvent =>
            Object.assign(Object.create(null), { target, propertyName })
        const child = document.createElement('span')
        controller.handleTransitionEnd(makeTransitionEvent(child, 'height'))
        controller.handleTransitionEnd(makeTransitionEvent(collapseEl, 'opacity'))

        // Start expanding with pending animation, complete via handleTransitionEnd
        let animResolve!: () => void
        const fakeAnim: Animation = Object.assign(Object.create(null), {
            finished: new Promise<void>(r => { animResolve = r }),
        })
        collapseEl.getAnimations = () => [fakeAnim]
        host.expanded = true
        host.triggerUpdate()
        await Promise.resolve()
        controller.handleTransitionEnd(makeTransitionEvent(collapseEl, 'height'))
        expect(events).toEqual(['exp-done'])

        // Start collapsing and finish via handleTransitionEnd
        host.expanded = false
        host.triggerUpdate()
        controller.handleTransitionEnd(makeTransitionEvent(collapseEl, 'height'))
        expect(events).toEqual(['exp-done', 'col-done'])
        animResolve()
        await Promise.resolve()

        // hostDisconnected cancels pending awaitCollapseAnimations
        host.expanded = true
        host.triggerUpdate()
        controller.hostDisconnected()
        await Promise.resolve()
        await Promise.resolve()
        expect(events).toEqual(['exp-done', 'col-done'])

        // Missing collapseEl finishes transition immediately even with quick=false
        collapseEl = null
        controller.hostConnected()
        host.expanded = false
        host.triggerUpdate()
        expect(events).toEqual(['exp-done', 'col-done', 'col-done'])

        // handleTransitionEnd when collapseEl is null is ignored
        controller.handleTransitionEnd(makeTransitionEvent(child, 'height'))
    })

    it('covers ExpansionGroupController batch operations, enforcement, and keyboard navigation', async () => {
        const group = new MockGroupHost()
        let allowHeaderFocus = true
        group.isItemHeaderFocused = () => allowHeaderFocus
        const controller = new ExpansionGroupController(group, { toggleEvent: 'item-toggle' })
        const a = new MockGroupItem()
        const b = new MockGroupItem()
        const c = new MockGroupItem()
        const d = new MockGroupItem()
        b.disabled = true
        group.append(a, b, c, d)
        document.body.appendChild(group)

        // In single mode, expandAll is a no-op and enforceSingleExpanded collapses extras
        a.expanded = true
        c.expanded = true
        controller.expandAll()
        expect(d.expanded).toBe(false)
        controller.enforceSingleExpanded()
        expect(controller.expandedItems).toEqual([a])

        // collapseAll in single + collapsible=false keeps first expanded
        group.collapsible = false
        controller.collapseAll()
        expect(a.expanded).toBe(true)

        // collapseAt when another item is expanded is allowed even with collapsible=false
        c.expanded = true
        controller.collapseAt(0)
        expect(a.expanded).toBe(false)
        expect(c.expanded).toBe(true)
        // collapseAt when only one expanded and collapsible=false is blocked
        controller.collapseAt(2)
        expect(c.expanded).toBe(true)

        // Multiple mode: expandAll, collapseAll, toggleAt, out-of-bounds/disabled guards
        group.mode = 'multiple'
        controller.enforceSingleExpanded()
        controller.expandAll()
        expect(a.expanded).toBe(true)
        expect(b.expanded).toBe(false)
        expect(c.expanded).toBe(true)
        expect(d.expanded).toBe(true)

        controller.collapseAll()
        expect(controller.expandedItems).toEqual([])

        controller.toggleAt(0)
        expect(a.expanded).toBe(true)
        controller.toggleAt(0)
        expect(a.expanded).toBe(false)
        controller.expandAt(1) // disabled
        controller.expandAt(99) // out of bounds
        controller.collapseAt(1)
        controller.toggleAt(99)
        expect(controller.expandedItems).toEqual([])

        // Non-member item toggle is ignored
        const outsider = new MockGroupItem()
        group.appendChild(outsider)
        outsider.remove()
        outsider.dispatchEvent(new CustomEvent('item-toggle', { bubbles: true, detail: { expanded: true } }))

        // Keyboard navigation: ArrowDown, ArrowUp, Home, End (skipping disabled b)
        a.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        expect(c.focusHeader).not.toHaveBeenCalled()

        allowHeaderFocus = false
        a.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        expect(c.focusHeader).not.toHaveBeenCalled()

        allowHeaderFocus = true
        a.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        expect(c.focusHeader).toHaveBeenCalledTimes(1)

        c.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
        expect(a.focusHeader).toHaveBeenCalledTimes(1)

        a.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
        expect(d.focusHeader).toHaveBeenCalledTimes(1)

        // Fallback to focus() when focusHeader is undefined
        d.focusHeader = undefined as never
        const focusSpy = vi.spyOn(d, 'focus')
        a.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
        expect(focusSpy).toHaveBeenCalledTimes(1)

        d.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
        expect(a.focusHeader).toHaveBeenCalledTimes(2)

        // Disconnect before microtask cancels onExpansionGroupChange
        const countBefore = group.changes.length
        a.dispatchEvent(new CustomEvent('item-toggle', { bubbles: true, cancelable: true, detail: { expanded: true } }))
        group.remove()
        await Promise.resolve()
        expect(group.changes.length).toBe(countBefore)
    })
})
