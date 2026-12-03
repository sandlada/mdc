// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './side-sheet'
import type { SideSheet } from './side-sheet'
import {
    SideSheetActionEvent,
    SideSheetCancelEvent,
    SideSheetClosedEvent,
    SideSheetClosingEvent,
    SideSheetDragEndEvent,
    SideSheetDragEvent,
    SideSheetDragStartEvent,
    SideSheetOpenedEvent,
    SideSheetOpeningEvent,
    SideSheetRelocateEvent,
    type ISideSheetActionEventDetail,
    type ISideSheetCancelEventDetail,
    type ISideSheetClosedEventDetail,
    type ISideSheetDragEndEventDetail,
    type ISideSheetRelocateEventDetail,
} from './side-sheet.interface'

function dispatchPointer(
    target: EventTarget,
    type: string,
    init: {
        pointerId?: number
        clientX?: number
        clientY?: number
        isPrimary?: boolean
    } = {},
): void {
    const event = new PointerEvent(type, {
        bubbles: true,
        composed: true,
        cancelable: true,
        pointerId: init.pointerId ?? 1,
        clientX: init.clientX ?? 0,
        clientY: init.clientY ?? 0,
        isPrimary: init.isPrimary ?? true,
    })
    target.dispatchEvent(event)
}

function mockContainerRect(
    container: HTMLElement,
    rect: Partial<DOMRect> & { left: number; width: number },
): void {
    const fullRect: DOMRect = {
        x: rect.left,
        y: rect.top ?? 0,
        left: rect.left,
        top: rect.top ?? 0,
        width: rect.width,
        height: rect.height ?? 600,
        right: rect.left + rect.width,
        bottom: (rect.top ?? 0) + (rect.height ?? 600),
        toJSON: () => ({}),
    }
    vi.spyOn(container, 'getBoundingClientRect').mockReturnValue(fullRect)
}

describe('mdc-side-sheet (DOM)', () => {
    let originalAnimate: typeof Element.prototype.animate | undefined
    let originalInnerWidth: number

    beforeEach(() => {
        originalAnimate = Element.prototype.animate
        originalInnerWidth = window.innerWidth
        Element.prototype.animate = vi.fn(() => ({
            finished: Promise.resolve(),
            cancel: vi.fn(),
        })) as unknown as typeof Element.prototype.animate
        Object.defineProperty(window, 'innerWidth', {
            configurable: true,
            writable: true,
            value: 1000,
        })
    })

    afterEach(() => {
        if (originalAnimate) {
            Element.prototype.animate = originalAnimate
        } else {
            delete (Element.prototype as unknown as { animate?: unknown }).animate
        }
        Object.defineProperty(window, 'innerWidth', {
            configurable: true,
            writable: true,
            value: originalInnerWidth,
        })
        vi.restoreAllMocks()
    })

    describe('declarative open sync with native <dialog>', () => {
        it('opens native <dialog> when open attribute is present initially', async () => {
            const el = await fixture<SideSheet>(html`
                <mdc-side-sheet open quick>
                    <span slot="headline">Filters</span>
                </mdc-side-sheet>
            `)
            const dialog = el.shadowRoot!.querySelector('dialog')!
            expect(el.open).toBe(true)
            expect(dialog.open).toBe(true)
        })

        it('syncs native <dialog> when open property is toggled declaratively', async () => {
            const el = await fixture<SideSheet>(html`
                <mdc-side-sheet quick>
                    <span slot="headline">Filters</span>
                </mdc-side-sheet>
            `)
            const dialog = el.shadowRoot!.querySelector('dialog')!
            expect(dialog.open).toBe(false)

            el.open = true
            await el.updateComplete
            expect(dialog.open).toBe(true)

            el.open = false
            await el.updateComplete
            expect(dialog.open).toBe(false)
        })
    })

    describe('show() / hide() / close(returnValue) / relocate()', () => {
        it('show() opens dialog and fires opening + opened events', async () => {
            const el = await fixture<SideSheet>(html`
                <mdc-side-sheet quick>
                    <span slot="headline">Filters</span>
                    <button id="inside">Action</button>
                </mdc-side-sheet>
            `)
            const events: string[] = []
            el.addEventListener(SideSheetOpeningEvent, () => events.push('opening'))
            el.addEventListener(SideSheetOpenedEvent, () => events.push('opened'))

            await el.show()

            expect(el.open).toBe(true)
            expect(el.shadowRoot!.querySelector('dialog')!.open).toBe(true)
            expect(events).toEqual(['opening', 'opened'])
        })

        it('hide() closes dialog and fires closing + closed with programmatic reason', async () => {
            const el = await fixture<SideSheet>(html`
                <mdc-side-sheet open quick>
                    <span slot="headline">Filters</span>
                </mdc-side-sheet>
            `)
            const events: string[] = []
            let closedDetail: ISideSheetClosedEventDetail | null = null
            el.addEventListener(SideSheetClosingEvent, () => events.push('closing'))
            el.addEventListener(SideSheetClosedEvent, (e) => {
                events.push('closed')
                closedDetail = (e as CustomEvent<ISideSheetClosedEventDetail>).detail
            })

            await el.hide()

            expect(el.open).toBe(false)
            expect(el.shadowRoot!.querySelector('dialog')!.open).toBe(false)
            expect(events).toEqual(['closing', 'closed'])
            expect(closedDetail).toEqual({ returnValue: '', reason: 'programmatic' })
        })

        it('close(returnValue) sets returnValue and includes it in closed event', async () => {
            const el = await fixture<SideSheet>(html`
                <mdc-side-sheet open quick>
                    <span slot="headline">Filters</span>
                </mdc-side-sheet>
            `)
            let closedDetail: ISideSheetClosedEventDetail | null = null
            el.addEventListener(SideSheetClosedEvent, (e) => {
                closedDetail = (e as CustomEvent<ISideSheetClosedEventDetail>).detail
            })

            await el.close('applied')

            expect(el.open).toBe(false)
            expect(el.returnValue).toBe('applied')
            expect(closedDetail).toEqual({ returnValue: 'applied', reason: 'programmatic' })
        })

        it('relocate("left" | "right") updates position and fires side-sheet-relocate', async () => {
            const el = await fixture<SideSheet>(html`
                <mdc-side-sheet open position="right">
                    <span slot="headline">Filters</span>
                </mdc-side-sheet>
            `)
            const container = el.shadowRoot!.querySelector('.container') as HTMLElement
            mockContainerRect(container, { left: 680, width: 320 })

            const relocated: SideSheet['position'][] = []
            el.addEventListener(SideSheetRelocateEvent, (e) => {
                relocated.push((e as CustomEvent<ISideSheetRelocateEventDetail>).detail.position)
            })

            await el.relocate('left')
            expect(el.position).toBe('left')
            expect(relocated).toEqual(['left'])

            mockContainerRect(container, { left: 0, width: 320 })
            await el.relocate('right')
            expect(el.position).toBe('right')
            expect(relocated).toEqual(['left', 'right'])
        })

        it('relocate() is a no-op when already at target position', async () => {
            const el = await fixture<SideSheet>(html`
                <mdc-side-sheet open quick position="right">
                    <span slot="headline">Filters</span>
                </mdc-side-sheet>
            `)
            const spy = vi.fn()
            el.addEventListener(SideSheetRelocateEvent, spy)

            await el.relocate('right')
            expect(spy).not.toHaveBeenCalled()
        })
    })

    describe('handle-mode="peek" validation', () => {
        it('throws when handle-mode="peek" is combined with variant="modal"', async () => {
            const el = document.createElement('mdc-side-sheet') as SideSheet
            el.variant = 'modal'
            el.handleMode = 'peek'
            expect(() => document.body.appendChild(el)).toThrowError(/handle-mode="peek"/)
            await el.updateComplete.catch(() => {})
            el.remove()
        })

        it('throws when handle-mode="peek" is combined with draggable=false', async () => {
            const el = document.createElement('mdc-side-sheet') as SideSheet
            el.variant = 'standard'
            el.draggable = false
            el.handleMode = 'peek'
            expect(() => document.body.appendChild(el)).toThrowError(/handle-mode="peek"/)
            await el.updateComplete.catch(() => {})
            el.remove()
        })

        it('allows handle-mode="peek" on standard draggable sheet and keeps dialog open when closed', async () => {
            const el = await fixture<SideSheet>(html`
                <mdc-side-sheet variant="standard" handle-mode="peek" quick>
                    <span slot="headline">Peek</span>
                </mdc-side-sheet>
            `)
            const dialog = el.shadowRoot!.querySelector('dialog')!
            expect(el.open).toBe(false)
            expect(dialog.open).toBe(true)
        })
    })

    describe('close-icon and back-icon actions & modal dismissal', () => {
        it('clicking close-icon dispatches side-sheet-action(close) and closes with reason close-button', async () => {
            const el = await fixture<SideSheet>(html`
                <mdc-side-sheet open quick>
                    <span slot="headline">Filters</span>
                </mdc-side-sheet>
            `)
            let actionDetail: ISideSheetActionEventDetail | null = null
            let closedDetail: ISideSheetClosedEventDetail | null = null
            el.addEventListener(SideSheetActionEvent, (e) => {
                actionDetail = (e as CustomEvent<ISideSheetActionEventDetail>).detail
            })
            el.addEventListener(SideSheetClosedEvent, (e) => {
                closedDetail = (e as CustomEvent<ISideSheetClosedEventDetail>).detail
            })

            const closeBtn = el.shadowRoot!.querySelector('.close-icon') as HTMLButtonElement
            closeBtn.click()
            await el.updateComplete
            await Promise.resolve()

            expect(actionDetail).toEqual({ source: 'close' })
            expect(el.open).toBe(false)
            expect(closedDetail).toEqual({ returnValue: '', reason: 'close-button' })
        })

        it('clicking back-icon (modal + show-back-button) dispatches side-sheet-action(back) and closes with reason back-button', async () => {
            const el = await fixture<SideSheet>(html`
                <mdc-side-sheet variant="modal" show-back-button open quick>
                    <span slot="headline-icon">←</span>
                    <span slot="headline">Details</span>
                </mdc-side-sheet>
            `)
            let actionDetail: ISideSheetActionEventDetail | null = null
            let closedDetail: ISideSheetClosedEventDetail | null = null
            el.addEventListener(SideSheetActionEvent, (e) => {
                actionDetail = (e as CustomEvent<ISideSheetActionEventDetail>).detail
            })
            el.addEventListener(SideSheetClosedEvent, (e) => {
                closedDetail = (e as CustomEvent<ISideSheetClosedEventDetail>).detail
            })

            const backBtn = el.shadowRoot!.querySelector('.headline-icon') as HTMLButtonElement
            expect(backBtn).not.toBeNull()
            backBtn.click()
            await el.updateComplete
            await Promise.resolve()

            expect(actionDetail).toEqual({ source: 'back' })
            expect(el.open).toBe(false)
            expect(closedDetail).toEqual({ returnValue: '', reason: 'back-button' })
        })

        it('modal cancelable=true closes on native cancel (Esc) and scrim click', async () => {
            const el = await fixture<SideSheet>(html`
                <mdc-side-sheet variant="modal" open quick>
                    <span slot="headline">Modal</span>
                </mdc-side-sheet>
            `)
            const cancelReasons: string[] = []
            const closeReasons: string[] = []
            el.addEventListener(SideSheetCancelEvent, (e) => {
                cancelReasons.push((e as CustomEvent<ISideSheetCancelEventDetail>).detail.reason)
            })
            el.addEventListener(SideSheetClosedEvent, (e) => {
                closeReasons.push((e as CustomEvent<ISideSheetClosedEventDetail>).detail.reason)
            })

            const dialog = el.shadowRoot!.querySelector('dialog')!
            dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
            await el.updateComplete
            await Promise.resolve()

            expect(cancelReasons).toEqual(['escape'])
            expect(closeReasons).toEqual(['escape'])

            await el.show()
            const scrim = el.shadowRoot!.querySelector('.scrim') as HTMLElement
            scrim.click()
            await el.updateComplete
            await Promise.resolve()

            expect(cancelReasons).toEqual(['escape', 'scrim'])
            expect(closeReasons).toEqual(['escape', 'scrim'])
        })
    })

    describe('SideSheetDragController move and reveal snap decisions', () => {
        it('move mode: dragging outward past commitDistance commits target="closed"', async () => {
            const el = await fixture<SideSheet>(html`
                <mdc-side-sheet open position="right">
                    <span slot="headline">Drag</span>
                </mdc-side-sheet>
            `)
            const container = el.shadowRoot!.querySelector('.container') as HTMLElement
            const handle = el.shadowRoot!.querySelector('.handle') as HTMLElement
            // width 320 -> commitDistance = max(40, 320 * 0.25) = 80
            mockContainerRect(container, { left: 680, width: 320 })

            let dragEndDetail: ISideSheetDragEndEventDetail | null = null
            const started = vi.fn()
            const dragged = vi.fn()
            el.addEventListener(SideSheetDragStartEvent, started)
            el.addEventListener(SideSheetDragEvent, dragged)
            el.addEventListener(SideSheetDragEndEvent, (e) => {
                dragEndDetail = (e as CustomEvent<ISideSheetDragEndEventDetail>).detail
            })

            dispatchPointer(handle, 'pointerdown', { clientX: 700, clientY: 50 })
            dispatchPointer(window, 'pointermove', { clientX: 820, clientY: 50 })
            dispatchPointer(window, 'pointerup', { clientX: 820, clientY: 50 })

            expect(started).toHaveBeenCalledTimes(1)
            expect(dragged).toHaveBeenCalled()
            expect(dragEndDetail).not.toBeNull()
            expect(dragEndDetail!.committed).toBe(true)
            expect(dragEndDetail!.target).toBe('closed')
            expect(dragEndDetail!.reason).toBe('distance')
        })

        it('move mode: small outward drag below commitDistance snaps back to target="open"', async () => {
            const el = await fixture<SideSheet>(html`
                <mdc-side-sheet open position="right">
                    <span slot="headline">Drag</span>
                </mdc-side-sheet>
            `)
            const container = el.shadowRoot!.querySelector('.container') as HTMLElement
            const handle = el.shadowRoot!.querySelector('.handle') as HTMLElement
            mockContainerRect(container, { left: 680, width: 320 })

            let dragEndDetail: ISideSheetDragEndEventDetail | null = null
            el.addEventListener(SideSheetDragEndEvent, (e) => {
                dragEndDetail = (e as CustomEvent<ISideSheetDragEndEventDetail>).detail
            })

            dispatchPointer(handle, 'pointerdown', { clientX: 700, clientY: 50 })
            dispatchPointer(window, 'pointermove', { clientX: 730, clientY: 50 })
            dispatchPointer(window, 'pointerup', { clientX: 730, clientY: 50 })

            expect(dragEndDetail).not.toBeNull()
            expect(dragEndDetail!.committed).toBe(false)
            expect(dragEndDetail!.target).toBe('open')
        })

        it('move mode: dragging across viewport midline decides target="relocate"', async () => {
            const el = await fixture<SideSheet>(html`
                <mdc-side-sheet open position="right">
                    <span slot="headline">Drag</span>
                </mdc-side-sheet>
            `)
            const container = el.shadowRoot!.querySelector('.container') as HTMLElement
            const handle = el.shadowRoot!.querySelector('.handle') as HTMLElement
            // Start on right side (center = 840), then during pointerup rect is on left side (center = 200 < 500)
            const rectSpy = vi.spyOn(container, 'getBoundingClientRect')
            rectSpy.mockReturnValue({
                x: 680, y: 0, left: 680, top: 0, width: 320, height: 600, right: 1000, bottom: 600,
                toJSON: () => ({}),
            } as DOMRect)

            let dragEndDetail: ISideSheetDragEndEventDetail | null = null
            el.addEventListener(SideSheetDragEndEvent, (e) => {
                dragEndDetail = (e as CustomEvent<ISideSheetDragEndEventDetail>).detail
            })

            dispatchPointer(handle, 'pointerdown', { clientX: 700, clientY: 50 })
            dispatchPointer(window, 'pointermove', { clientX: 200, clientY: 50 })

            rectSpy.mockReturnValue({
                x: 40, y: 0, left: 40, top: 0, width: 320, height: 600, right: 360, bottom: 600,
                toJSON: () => ({}),
            } as DOMRect)
            dispatchPointer(window, 'pointerup', { clientX: 200, clientY: 50 })

            expect(dragEndDetail).not.toBeNull()
            expect(dragEndDetail!.committed).toBe(false)
            expect(dragEndDetail!.target).toBe('relocate')
            expect(dragEndDetail!.relocateTo).toBe('left')
        })

        it('reveal mode: pulling peeked sheet inward past commitDistance commits target="reveal"', async () => {
            const el = await fixture<SideSheet>(html`
                <mdc-side-sheet variant="standard" handle-mode="peek" position="right">
                    <span slot="headline">Peek</span>
                </mdc-side-sheet>
            `)
            const container = el.shadowRoot!.querySelector('.container') as HTMLElement
            const grip = el.shadowRoot!.querySelector('.peek-grip') as HTMLElement
            mockContainerRect(container, { left: 960, width: 320 })

            let dragEndDetail: ISideSheetDragEndEventDetail | null = null
            el.addEventListener(SideSheetDragEndEvent, (e) => {
                dragEndDetail = (e as CustomEvent<ISideSheetDragEndEventDetail>).detail
            })

            dispatchPointer(grip, 'pointerdown', { clientX: 980, clientY: 50 })
            dispatchPointer(window, 'pointermove', { clientX: 850, clientY: 50 })
            dispatchPointer(window, 'pointerup', { clientX: 850, clientY: 50 })

            expect(dragEndDetail).not.toBeNull()
            expect(dragEndDetail!.committed).toBe(true)
            expect(dragEndDetail!.target).toBe('reveal')
            expect(dragEndDetail!.reason).toBe('distance')
        })

        it('reveal mode: small inward drag snaps back to target="peek"', async () => {
            const el = await fixture<SideSheet>(html`
                <mdc-side-sheet variant="standard" handle-mode="peek" position="right">
                    <span slot="headline">Peek</span>
                </mdc-side-sheet>
            `)
            const container = el.shadowRoot!.querySelector('.container') as HTMLElement
            const grip = el.shadowRoot!.querySelector('.peek-grip') as HTMLElement
            mockContainerRect(container, { left: 960, width: 320 })

            let dragEndDetail: ISideSheetDragEndEventDetail | null = null
            el.addEventListener(SideSheetDragEndEvent, (e) => {
                dragEndDetail = (e as CustomEvent<ISideSheetDragEndEventDetail>).detail
            })

            dispatchPointer(grip, 'pointerdown', { clientX: 980, clientY: 50 })
            dispatchPointer(window, 'pointermove', { clientX: 950, clientY: 50 })
            dispatchPointer(window, 'pointerup', { clientX: 950, clientY: 50 })

            expect(dragEndDetail).not.toBeNull()
            expect(dragEndDetail!.committed).toBe(false)
            expect(dragEndDetail!.target).toBe('peek')
        })
    })

    describe('ARIA, focus trap, and focus restoration', () => {
        it('forwards aria-label to <dialog>, wraps focus sentinels, and restores focus on hide', async () => {
            const opener = document.createElement('button')
            opener.textContent = 'Open Side Sheet'
            document.body.appendChild(opener)
            opener.focus()

            const el = await fixture<SideSheet>(html`
                <mdc-side-sheet variant="modal" quick aria-label="Filters">
                    <span slot="headline">Filters</span>
                    <button id="ss-first">First</button>
                    <button id="ss-last">Last</button>
                </mdc-side-sheet>
            `)
            const dialog = el.shadowRoot!.querySelector('dialog')!
            expect(dialog.getAttribute('aria-label')).toBe('Filters')

            await el.show()
            await el.updateComplete
            expect(el.open).toBe(true)

            const closeBtn = el.shadowRoot!.querySelector<HTMLButtonElement>('.close-icon')!
            const firstTrap = el.shadowRoot!.querySelector('.focus-trap-first') as HTMLElement
            const lastTrap = el.shadowRoot!.querySelector('.focus-trap-last') as HTMLElement

            firstTrap.dispatchEvent(new FocusEvent('focus'))
            expect(el.shadowRoot?.activeElement).toBe(closeBtn)

            lastTrap.dispatchEvent(new FocusEvent('focus'))
            expect(el.shadowRoot?.activeElement).toBe(closeBtn)

            await el.hide()
            await el.updateComplete
            expect(el.open).toBe(false)
            expect(document.activeElement).toBe(opener)
            opener.remove()
        })
    })
})
