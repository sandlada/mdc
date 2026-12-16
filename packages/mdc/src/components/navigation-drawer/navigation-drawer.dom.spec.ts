// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import {
    fixture,
    mockElementAnimate,
    mockIntersectionObserver,
    oneEvent,
    simulatePointerDrag,
} from '../../utils/testing/fixture'
import './navigation-drawer'
import '../navigation-tab/navigation-tab'
import type { NavigationDrawer } from './navigation-drawer'
import type {
    INavigationDrawerClosedEventDetail,
    INavigationDrawerDragEndEventDetail,
    INavigationDrawerDragEventDetail,
    INavigationDrawerDragStartEventDetail,
    INavigationDrawerRelocateEventDetail,
} from './navigation-drawer.interface'

const createRect = (left: number, width = 320, height = 600): DOMRect => ({
    x: left,
    y: 0,
    left,
    top: 0,
    right: left + width,
    bottom: height,
    width,
    height,
    toJSON: () => ({ x: left, y: 0, left, top: 0, right: left + width, bottom: height, width, height }),
})

const flushMicrotasks = async (): Promise<void> => {
    await new Promise((resolve) => setTimeout(resolve, 0))
}

describe('mdc-navigation-drawer (DOM)', () => {
    const originalInnerWidth = window.innerWidth

    afterEach(() => {
        document.body.innerHTML = ''
        Object.defineProperty(window, 'innerWidth', {
            value: originalInnerWidth,
            configurable: true,
            writable: true,
        })
        vi.restoreAllMocks()
    })

    it('sets ARIA attributes (aria-label, aria-modal, inert) based on variant and open state', async () => {
        const el = await fixture<NavigationDrawer>(html`
            <mdc-navigation-drawer variant="modal" headline="App Navigation" quick>
                <mdc-navigation-tab name="drawer-nav" value="/inbox" label="Inbox"></mdc-navigation-tab>
            </mdc-navigation-drawer>
        `)
        await el.updateComplete

        const dialog = el.shadowRoot?.querySelector('dialog')
        expect(dialog).not.toBeNull()
        expect(dialog?.getAttribute('aria-label')).toBe('App Navigation')
        expect(dialog?.hasAttribute('inert')).toBe(true)
        expect(dialog?.hasAttribute('aria-modal')).toBe(false)

        await el.show()
        await el.updateComplete

        expect(el.open).toBe(true)
        expect(dialog?.hasAttribute('inert')).toBe(false)
        expect(dialog?.getAttribute('aria-modal')).toBe('true')

        await el.hide()
        await el.updateComplete
        expect(el.open).toBe(false)
        expect(dialog?.hasAttribute('inert')).toBe(true)
        expect(dialog?.hasAttribute('aria-modal')).toBe(false)
    })

    it('focuses [autofocus] or first focusable on modal open and restores focus on close', async () => {
        const opener = document.createElement('button')
        opener.textContent = 'Open Drawer'
        document.body.appendChild(opener)
        opener.focus()
        expect(document.activeElement).toBe(opener)

        const el = await fixture<NavigationDrawer>(html`
            <mdc-navigation-drawer variant="modal" quick>
                <button id="first-btn">First</button>
                <button id="auto-btn" autofocus>Auto</button>
            </mdc-navigation-drawer>
        `)
        await el.updateComplete

        await el.show()
        await el.updateComplete
        expect(document.activeElement).toBe(el.querySelector('#auto-btn'))

        await el.hide()
        await el.updateComplete
        expect(document.activeElement).toBe(opener)
        opener.remove()
    })

    it('handles dialog cancel event when cancelable and respects preventDefault()', async () => {
        const el = await fixture<NavigationDrawer>(html`
            <mdc-navigation-drawer variant="modal" quick>
                <button>Close</button>
            </mdc-navigation-drawer>
        `)
        await el.show()
        await el.updateComplete
        expect(el.open).toBe(true)

        const dialog = el.shadowRoot?.querySelector('dialog')!
        let prevented = true
        el.addEventListener('navigation-drawer-cancel', (e) => {
            if (prevented) e.preventDefault()
        })

        dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
        await el.updateComplete
        expect(el.open).toBe(true)

        prevented = false
        dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(false)
    })

    it('keeps permanent variant always effective open and ignores hide()', async () => {
        const el = await fixture<NavigationDrawer>(html`
            <mdc-navigation-drawer variant="permanent" quick>
                <button>Item</button>
            </mdc-navigation-drawer>
        `)
        await el.updateComplete

        const dialog = el.shadowRoot?.querySelector('dialog')
        expect(dialog?.hasAttribute('inert')).toBe(false)
        expect(dialog?.hasAttribute('aria-modal')).toBe(false)

        await el.hide()
        await el.updateComplete
        expect(dialog?.hasAttribute('inert')).toBe(false)
    })

    it('supports standard variant show(), hide(), toggle(), close(returnValue), and no-op guards', async () => {
        const el = await fixture<NavigationDrawer>(html`
            <mdc-navigation-drawer variant="standard" quick>
                <button id="std-btn">Item</button>
            </mdc-navigation-drawer>
        `)
        await el.updateComplete

        const dialog = el.shadowRoot?.querySelector('dialog')!
        // Already closed hide() is a no-op
        await el.hide()
        expect(el.open).toBe(false)

        await el.toggle()
        await el.updateComplete
        expect(el.open).toBe(true)
        expect(dialog.open).toBe(true)
        expect(dialog.hasAttribute('aria-modal')).toBe(false)

        // Already open show() is a no-op
        await el.show()
        expect(el.open).toBe(true)

        // Scrim click and cancel event are ignored in standard variant
        el.shadowRoot?.querySelector<HTMLElement>('.scrim')?.click()
        dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
        await flushMicrotasks()
        expect(el.open).toBe(true)

        const closedPromise = oneEvent<CustomEvent<INavigationDrawerClosedEventDetail>>(
            el,
            'navigation-drawer-closed',
        )
        await el.close('saved')
        const closedEvent = await closedPromise
        expect(el.open).toBe(false)
        expect(closedEvent.detail).toEqual({
            reason: 'programmatic',
            returnValue: 'saved',
        })

        // toggle() from closed opens again
        await el.toggle()
        await el.updateComplete
        expect(el.open).toBe(true)
    })

    it('dismisses modal drawer on scrim or dialog backdrop click, respects cancelable=false and preventDefault(), and ignores container clicks', async () => {
        const el = await fixture<NavigationDrawer>(html`
            <mdc-navigation-drawer variant="modal" quick>
                <button id="inner">Item</button>
            </mdc-navigation-drawer>
        `)
        await el.show()
        await el.updateComplete

        const dialog = el.shadowRoot!.querySelector('dialog')!
        const scrim = el.shadowRoot!.querySelector<HTMLElement>('.scrim')!
        const container = el.shadowRoot!.querySelector<HTMLElement>('.container')!

        // Clicking inside container stops propagation and keeps drawer open
        container.click()
        await flushMicrotasks()
        expect(el.open).toBe(true)

        // When cancelable is false, scrim and cancel event do not dismiss
        el.cancelable = false
        await el.updateComplete
        scrim.click()
        dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
        await flushMicrotasks()
        expect(el.open).toBe(true)

        // Re-enable cancelable and test preventDefault() on scrim cancel
        el.cancelable = true
        await el.updateComplete
        let preventScrim = true
        el.addEventListener('navigation-drawer-cancel', (event) => {
            if (preventScrim) {
                event.preventDefault()
            }
        })
        scrim.click()
        await flushMicrotasks()
        expect(el.open).toBe(true)

        // Clicking dialog backdrop (event.target === dialog) dismisses with reason 'scrim'
        preventScrim = false
        const closedPromise = oneEvent<CustomEvent<INavigationDrawerClosedEventDetail>>(
            el,
            'navigation-drawer-closed',
        )
        dialog.click()
        const closedEvent = await closedPromise
        expect(el.open).toBe(false)
        expect(closedEvent.detail.reason).toBe('scrim')
    })

    it('focuses first focusable without [autofocus], skips focus trap when no-focus-trap is set, and reacts to open property changes', async () => {
        const el = await fixture<NavigationDrawer>(html`
            <mdc-navigation-drawer variant="modal" quick>
                <button id="first-focus">First</button>
            </mdc-navigation-drawer>
        `)
        await el.updateComplete

        // Declarative open = true triggers show()
        const openedPromise = oneEvent(el, 'navigation-drawer-opened')
        el.open = true
        await openedPromise
        expect(document.activeElement).toBe(el.querySelector('#first-focus'))

        // Declarative open = false triggers hide()
        const closedPromise = oneEvent(el, 'navigation-drawer-closed')
        el.open = false
        await closedPromise
        expect(el.open).toBe(false)

        // With noFocusTrap, opening does not move focus inside
        const outside = document.createElement('button')
        document.body.appendChild(outside)
        outside.focus()
        el.noFocusTrap = true
        await el.show()
        await el.updateComplete
        expect(document.activeElement).toBe(outside)
    })

    it('tracks header/headline/footer slots and updates scroll dividers via IntersectionObserver', async () => {
        const io = mockIntersectionObserver()
        const el = await fixture<NavigationDrawer>(html`
            <mdc-navigation-drawer variant="standard" open quick>
                <button>Item 1</button>
            </mdc-navigation-drawer>
        `)
        await el.updateComplete
        await flushMicrotasks()

        const header = document.createElement('div')
        header.slot = 'header'
        header.textContent = 'Header'
        const headline = document.createElement('div')
        headline.slot = 'headline'
        headline.textContent = 'Headline'
        const footer = document.createElement('div')
        footer.slot = 'footer'
        footer.textContent = 'Footer'
        el.append(header, headline, footer)
        await flushMicrotasks()
        await el.updateComplete

        const dialog = el.shadowRoot!.querySelector('dialog')!
        expect(dialog.classList.contains('has-header')).toBe(true)
        expect(dialog.classList.contains('has-headline')).toBe(true)
        expect(dialog.classList.contains('has-footer')).toBe(true)

        const topAnchor = el.shadowRoot!.querySelector('.top.anchor')!
        const bottomAnchor = el.shadowRoot!.querySelector('.bottom.anchor')!
        expect(io.getObservedElements()).toContain(topAnchor)
        expect(io.getObservedElements()).toContain(bottomAnchor)

        io.trigger(topAnchor, { isIntersecting: false })
        io.trigger(bottomAnchor, { isIntersecting: false })
        await el.updateComplete
        expect(dialog.classList.contains('scrollable')).toBe(true)
        expect(dialog.classList.contains('show-top-divider')).toBe(true)
        expect(dialog.classList.contains('show-bottom-divider')).toBe(true)

        io.trigger(topAnchor, { isIntersecting: true })
        io.trigger(bottomAnchor, { isIntersecting: true })
        await el.updateComplete
        expect(dialog.classList.contains('scrollable')).toBe(false)
        expect(dialog.classList.contains('show-top-divider')).toBe(false)
        expect(dialog.classList.contains('show-bottom-divider')).toBe(false)

        io.restore()
    })

    it('re-enters modal state on reconnect when open and supports relocate() when closed or quick', async () => {
        const el = await fixture<NavigationDrawer>(html`
            <mdc-navigation-drawer variant="modal" quick>
                <button>Item</button>
            </mdc-navigation-drawer>
        `)
        await el.show()
        await el.updateComplete
        expect(el.open).toBe(true)

        // Same edge relocate is a no-op
        let relocateCount = 0
        el.addEventListener('navigation-drawer-relocate', () => {
            relocateCount++
        })
        await el.relocate('start')
        expect(relocateCount).toBe(0)

        // Quick open relocate swaps immediately and emits event
        const relocatePromise = oneEvent<CustomEvent<INavigationDrawerRelocateEventDetail>>(
            el,
            'navigation-drawer-relocate',
        )
        await el.relocate('end')
        expect((await relocatePromise).detail.edge).toBe('end')
        expect(el.drawerEdge).toBe('end')

        // Disconnect and reconnect while open restores dialog open state
        const parent = el.parentElement!
        parent.removeChild(el)
        parent.appendChild(el)
        await el.updateComplete
        await flushMicrotasks()
        expect(el.shadowRoot!.querySelector('dialog')!.open).toBe(true)

        // Closed relocate swaps immediately
        await el.hide()
        await el.relocate('start')
        expect(el.drawerEdge).toBe('start')
    })

    it('guards handle drag when disabled, quick, non-modal, closed, or non-primary pointer', async () => {
        const el = await fixture<NavigationDrawer>(html`
            <mdc-navigation-drawer variant="modal">
                <button>Item</button>
            </mdc-navigation-drawer>
        `)
        const handle = el.shadowRoot!.querySelector<HTMLElement>('.handle')!
        const dragStarts: INavigationDrawerDragStartEventDetail[] = []
        el.addEventListener('navigation-drawer-drag-start', (e) => {
            dragStarts.push((e as CustomEvent<INavigationDrawerDragStartEventDetail>).detail)
        })

        // Closed modal ignores drag
        simulatePointerDrag(handle, { from: { x: 100, y: 20 }, to: { x: 20, y: 20 } })
        expect(dragStarts).toHaveLength(0)

        // Non-primary pointerdown is ignored when open
        await el.show()
        await el.updateComplete
        handle.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true,
            composed: true,
            isPrimary: false,
            pointerId: 2,
            clientX: 100,
            clientY: 20,
        }))
        window.dispatchEvent(new PointerEvent('pointermove', {
            bubbles: true,
            pointerId: 2,
            clientX: 20,
            clientY: 20,
        }))
        window.dispatchEvent(new PointerEvent('pointerup', {
            bubbles: true,
            pointerId: 2,
            clientX: 20,
            clientY: 20,
        }))
        expect(dragStarts).toHaveLength(0)

        // Quick or non-draggable ignores drag
        el.quick = true
        await el.updateComplete
        simulatePointerDrag(handle, { from: { x: 100, y: 20 }, to: { x: 20, y: 20 } })
        expect(dragStarts).toHaveLength(0)

        el.quick = false
        el.draggable = false
        await el.updateComplete
        simulatePointerDrag(handle, { from: { x: 100, y: 20 }, to: { x: 20, y: 20 } })
        expect(dragStarts).toHaveLength(0)

        // Standard variant ignores drag
        el.draggable = true
        el.variant = 'standard'
        await el.updateComplete
        simulatePointerDrag(handle, { from: { x: 100, y: 20 }, to: { x: 20, y: 20 } })
        expect(dragStarts).toHaveLength(0)
    })

    it('cancels pre-engagement vertical drag and sub-threshold drag cleanly', async () => {
        const el = await fixture<NavigationDrawer>(html`
            <mdc-navigation-drawer variant="modal">
                <button>Item</button>
            </mdc-navigation-drawer>
        `)
        await el.show()
        await el.updateComplete

        const handle = el.shadowRoot!.querySelector<HTMLElement>('.handle')!
        let dragStarted = false
        el.addEventListener('navigation-drawer-drag-start', () => {
            dragStarted = true
        })

        // Sub-threshold horizontal drag (< 4px)
        simulatePointerDrag(handle, { from: { x: 100, y: 20 }, to: { x: 102, y: 20 }, steps: 2 })
        expect(dragStarted).toBe(false)
        expect(el.isDragging()).toBe(false)

        // Vertical-dominant drag before engagement
        simulatePointerDrag(handle, { from: { x: 100, y: 20 }, to: { x: 101, y: 60 }, steps: 2 })
        expect(dragStarted).toBe(false)
        expect(el.isDragging()).toBe(false)
    })

    it('tracks live drag, rubber-banding, snap-back on small drag or pointercancel, and velocity/distance dismissal', async () => {
        const animateMock = mockElementAnimate()
        Object.defineProperty(window, 'innerWidth', {
            value: 1024,
            configurable: true,
            writable: true,
        })

        const el = await fixture<NavigationDrawer>(html`
            <mdc-navigation-drawer variant="modal">
                <button>Item</button>
            </mdc-navigation-drawer>
        `)
        await el.show()
        await el.updateComplete

        const container = el.shadowRoot!.querySelector<HTMLElement>('.container')!
        const scrim = el.shadowRoot!.querySelector<HTMLElement>('.scrim')!
        const handle = el.shadowRoot!.querySelector<HTMLElement>('.handle')!
        container.getBoundingClientRect = () => createRect(0, 320, 600)

        let nowMs = 1000
        vi.spyOn(performance, 'now').mockImplementation(() => {
            nowMs += 100
            return nowMs
        })

        const dragEvents: INavigationDrawerDragEventDetail[] = []
        const dragEnds: INavigationDrawerDragEndEventDetail[] = []
        el.addEventListener('navigation-drawer-drag', (e) => {
            dragEvents.push((e as CustomEvent<INavigationDrawerDragEventDetail>).detail)
        })
        el.addEventListener('navigation-drawer-drag-end', (e) => {
            dragEnds.push((e as CustomEvent<INavigationDrawerDragEndEventDetail>).detail)
        })

        // 1. Small slow drag snaps back to open
        simulatePointerDrag(handle, { from: { x: 200, y: 20 }, to: { x: 170, y: 20 }, steps: 4 })
        expect(dragEvents.length).toBeGreaterThan(0)
        expect(dragEnds.at(-1)?.target).toBe('open')
        expect(dragEnds.at(-1)?.committed).toBe(false)
        await el.updateComplete
        await flushMicrotasks()
        animateMock.finishAll()
        await flushMicrotasks()
        expect(el.open).toBe(true)
        expect(el.hasAttribute('dragged')).toBe(false)

        // 2. Pointercancel also snaps back with reason 'cancel'
        simulatePointerDrag(handle, { from: { x: 200, y: 20 }, to: { x: 150, y: 20 }, steps: 3, cancel: true })
        expect(dragEnds.at(-1)?.target).toBe('open')
        expect(dragEnds.at(-1)?.reason).toBe('cancel')
        await el.updateComplete
        await flushMicrotasks()
        animateMock.finishAll()
        await flushMicrotasks()
        expect(el.open).toBe(true)

        // 3. Rubber-band inward & outward, then distance dismiss (delta > 80px)
        const originalGetComputedStyle = window.getComputedStyle
        vi.spyOn(window, 'getComputedStyle').mockImplementation((target, pseudo) => {
            const style = originalGetComputedStyle(target, pseudo)
            if (target === container) {
                return new Proxy(style, {
                    get(obj, prop) {
                        if (prop === 'transform') return 'matrix(1, 0, 0, 1, -10, 0)'
                        const val = Reflect.get(obj, prop)
                        return typeof val === 'function' ? val.bind(obj) : val
                    },
                })
            }
            return style
        })

        // Drag far inward first (beyond inwardHard = 704px), then outward beyond -320px
        handle.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true,
            composed: true,
            isPrimary: true,
            pointerId: 3,
            clientX: 200,
            clientY: 20,
        }))
        // Ignored duplicate primary pointerdown while tracking
        handle.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true,
            composed: true,
            isPrimary: true,
            pointerId: 4,
            clientX: 200,
            clientY: 20,
        }))
        // Ignored unrelated pointermove
        window.dispatchEvent(new PointerEvent('pointermove', {
            bubbles: true,
            pointerId: 99,
            clientX: 250,
            clientY: 20,
        }))
        // Inward past inwardHard (704) -> rubber band
        window.dispatchEvent(new PointerEvent('pointermove', {
            bubbles: true,
            pointerId: 3,
            clientX: 1000,
            clientY: 20,
        }))
        expect(container.style.transform).toContain('translateX(')
        // Outward past outwardHard (-320) -> rubber band & scrim opacity updated
        window.dispatchEvent(new PointerEvent('pointermove', {
            bubbles: true,
            pointerId: 3,
            clientX: -200,
            clientY: 20,
        }))
        expect(Number(scrim.style.opacity)).toBe(0)
        window.dispatchEvent(new PointerEvent('pointerup', {
            bubbles: true,
            pointerId: 3,
            clientX: -200,
            clientY: 20,
        }))
        expect(dragEnds.at(-1)?.target).toBe('closed')
        expect(dragEnds.at(-1)?.reason).toBe('distance')
        expect(dragEnds.at(-1)?.committed).toBe(true)
        await el.updateComplete
        await flushMicrotasks()
        animateMock.finishAll()
        await flushMicrotasks()
        expect(el.open).toBe(false)

        // 4. Velocity dismiss on quick outward flick
        await el.show()
        await el.updateComplete
        vi.spyOn(performance, 'now').mockImplementation(() => {
            nowMs += 5
            return nowMs
        })
        simulatePointerDrag(handle, { from: { x: 200, y: 20 }, to: { x: 160, y: 20 }, steps: 3 })
        expect(dragEnds.at(-1)?.target).toBe('closed')
        expect(dragEnds.at(-1)?.reason).toBe('velocity')
        await el.updateComplete
        await flushMicrotasks()
        animateMock.finishAll()
        await flushMicrotasks()
        expect(el.open).toBe(false)

        animateMock.restore()
    })

    it('relocates to opposite edge on midline crossing and supports RTL and drawer-edge="end" drag & cancel()', async () => {
        const animateMock = mockElementAnimate()
        Object.defineProperty(window, 'innerWidth', {
            value: 1000,
            configurable: true,
            writable: true,
        })

        const el = await fixture<NavigationDrawer>(html`
            <mdc-navigation-drawer variant="modal" dir="rtl" style="direction: rtl">
                <button>Item</button>
            </mdc-navigation-drawer>
        `)
        await el.show()
        await el.updateComplete

        const container = el.shadowRoot!.querySelector<HTMLElement>('.container')!
        const handle = el.shadowRoot!.querySelector<HTMLElement>('.handle')!

        // In RTL with drawer-edge="start", drawer is docked on the RIGHT (e.g. left = 680, width = 320).
        // Moving container left past midline (left = 100 -> center = 260 < 500) triggers relocate to 'end'.
        let currentRect = createRect(100, 320, 600)
        container.getBoundingClientRect = () => currentRect

        const relocatePromise = oneEvent<CustomEvent<INavigationDrawerRelocateEventDetail>>(
            el,
            'navigation-drawer-relocate',
        )
        const dragEndPromise = oneEvent<CustomEvent<INavigationDrawerDragEndEventDetail>>(
            el,
            'navigation-drawer-drag-end',
        )
        simulatePointerDrag(handle, { from: { x: 800, y: 20 }, to: { x: 750, y: 20 }, steps: 3 })
        const dragEnd = await dragEndPromise
        expect(dragEnd.detail.target).toBe('relocate')
        expect(dragEnd.detail.relocateTo).toBe('end')

        await el.updateComplete
        await flushMicrotasks()
        animateMock.finishAll()
        const relocateEvent = await relocatePromise
        expect(relocateEvent.detail.edge).toBe('end')
        expect(el.drawerEdge).toBe('end')

        // Now in RTL with drawerEdge="end", drawer is docked on LEFT; test inward & outward rubber band
        currentRect = createRect(0, 320, 600)
        handle.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true,
            composed: true,
            isPrimary: true,
            pointerId: 7,
            clientX: 200,
            clientY: 20,
        }))
        window.dispatchEvent(new PointerEvent('pointermove', {
            bubbles: true,
            pointerId: 7,
            clientX: 230,
            clientY: 20,
        }))
        expect(el.isDragging()).toBe(true)

        // Calling hide() mid-drag cancels the active drag controller
        await el.hide()
        await flushMicrotasks()
        expect(el.isDragging()).toBe(false)
        expect(el.open).toBe(false)

        // Test hostDisconnected mid-drag
        await el.show()
        await el.updateComplete
        handle.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true,
            composed: true,
            isPrimary: true,
            pointerId: 8,
            clientX: 200,
            clientY: 20,
        }))
        window.dispatchEvent(new PointerEvent('pointermove', {
            bubbles: true,
            pointerId: 8,
            clientX: 230,
            clientY: 20,
        }))
        expect(el.isDragging()).toBe(true)
        el.remove()
        expect(el.isDragging()).toBe(false)

        animateMock.restore()
    })
})
