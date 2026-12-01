// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './bottom-sheet'
import type { BottomSheet } from './bottom-sheet'
import {
    BottomSheetCancelEvent,
    BottomSheetClosedEvent,
    BottomSheetClosingEvent,
    BottomSheetDragEndEvent,
    BottomSheetDragStartEvent,
    BottomSheetOpenedEvent,
    BottomSheetOpeningEvent,
    type IBottomSheetCancelEventDetail,
    type IBottomSheetClosedEventDetail,
    type IBottomSheetDragEndEventDetail,
} from './bottom-sheet.interface'

interface IMockAnimation {
    finished: Promise<void>
    cancel: ReturnType<typeof vi.fn>
    resolve: () => void
}

function createControllableAnimation(): IMockAnimation {
    let resolveFn!: () => void
    const finished = new Promise<void>((resolve) => {
        resolveFn = resolve
    })
    const cancel = vi.fn(() => {
        resolveFn()
    })
    return { finished, cancel, resolve: resolveFn }
}

describe('mdc-bottom-sheet (DOM)', () => {
    let originalAnimate: typeof Element.prototype.animate | undefined

    beforeEach(() => {
        originalAnimate = Element.prototype.animate
        // Default: synchronous-ish resolved animation so quick=false tests don't hang
        Element.prototype.animate = vi.fn(() => ({
            finished: Promise.resolve(),
            cancel: vi.fn(),
        })) as unknown as typeof Element.prototype.animate
    })

    afterEach(() => {
        if (originalAnimate) {
            Element.prototype.animate = originalAnimate
        } else {
            delete (Element.prototype as unknown as { animate?: unknown }).animate
        }
        vi.restoreAllMocks()
    })

    describe('declarative open sync with native <dialog>', () => {
        it('opens native <dialog> when open attribute is present initially', async () => {
            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet open quick>
                    <div slot="header">Header</div>
                </mdc-bottom-sheet>
            `)
            const dialog = el.shadowRoot!.querySelector('dialog')!
            expect(el.open).toBe(true)
            expect(dialog.open).toBe(true)
        })

        it('syncs native <dialog> when open property is toggled declaratively', async () => {
            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet quick>
                    <div slot="header">Header</div>
                </mdc-bottom-sheet>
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

    describe('show(detent) / hide() / close(returnValue) lifecycle & events', () => {
        it('show(detent) sets detent, opens dialog, and fires opening + opened events', async () => {
            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet quick>
                    <div slot="header">Header</div>
                    <p>Body</p>
                </mdc-bottom-sheet>
            `)
            const events: string[] = []
            el.addEventListener(BottomSheetOpeningEvent, () => events.push('opening'))
            el.addEventListener(BottomSheetOpenedEvent, () => events.push('opened'))

            await el.show('full')
            expect(el.open).toBe(true)
            expect(el.detent).toBe('full')
            expect(el.shadowRoot!.querySelector('dialog')!.open).toBe(true)
            expect(events).toEqual(['opening', 'opened'])
        })

        it('hide() and close(returnValue) fire closing + closed with returnValue and reason', async () => {
            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet quick>
                    <div slot="header">Header</div>
                </mdc-bottom-sheet>
            `)
            await el.show()

            const events: string[] = []
            let closedDetail: IBottomSheetClosedEventDetail | null = null
            el.addEventListener(BottomSheetClosingEvent, () => events.push('closing'))
            el.addEventListener(BottomSheetClosedEvent, (e) => {
                events.push('closed')
                closedDetail = (e as CustomEvent<IBottomSheetClosedEventDetail>).detail
            })

            await el.close('confirmed')
            expect(el.open).toBe(false)
            expect(el.shadowRoot!.querySelector('dialog')!.open).toBe(false)
            expect(events).toEqual(['closing', 'closed'])
            expect(closedDetail).toEqual({ returnValue: 'confirmed', reason: 'programmatic' })
        })
    })

    describe('concurrent show() / hide() session guard', () => {
        it('aborts in-flight show() when hide() is called concurrently', async () => {
            const pendingAnims: IMockAnimation[] = []
            Element.prototype.animate = vi.fn(() => {
                const anim = createControllableAnimation()
                pendingAnims.push(anim)
                return anim as unknown as Animation
            }) as unknown as typeof Element.prototype.animate

            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet>
                    <div slot="header">Header</div>
                </mdc-bottom-sheet>
            `)

            let openedFired = false
            let closedFired = false
            el.addEventListener(BottomSheetOpenedEvent, () => { openedFired = true })
            el.addEventListener(BottomSheetClosedEvent, () => { closedFired = true })

            const showPromise = el.show()
            await el.updateComplete
            // show() is now awaiting its open animation; interrupt with hide()
            const hidePromise = el.hide()
            await el.updateComplete

            // Resolve all animations (including hide's close animation)
            for (const anim of pendingAnims) {
                anim.resolve()
            }
            await Promise.all([showPromise, hidePromise])

            expect(el.open).toBe(false)
            expect(el.shadowRoot!.querySelector('dialog')!.open).toBe(false)
            expect(openedFired).toBe(false)
            expect(closedFired).toBe(true)
        })

        it('aborts in-flight hide() when show() is called concurrently', async () => {
            const pendingAnims: IMockAnimation[] = []
            Element.prototype.animate = vi.fn(() => {
                const anim = createControllableAnimation()
                pendingAnims.push(anim)
                return anim as unknown as Animation
            }) as unknown as typeof Element.prototype.animate

            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet>
                    <div slot="header">Header</div>
                </mdc-bottom-sheet>
            `)
            const showInit = el.show()
            await el.updateComplete
            for (const anim of pendingAnims) anim.resolve()
            await showInit
            pendingAnims.length = 0

            let closedFired = false
            let openedCount = 0
            el.addEventListener(BottomSheetClosedEvent, () => { closedFired = true })
            el.addEventListener(BottomSheetOpenedEvent, () => { openedCount++ })

            const hidePromise = el.hide()
            await el.updateComplete
            // Interrupt hide() with show()
            const showPromise = el.show()
            await el.updateComplete

            for (const anim of pendingAnims) {
                anim.resolve()
            }
            await Promise.all([hidePromise, showPromise])

            expect(el.open).toBe(true)
            expect(el.shadowRoot!.querySelector('dialog')!.open).toBe(true)
            expect(closedFired).toBe(false)
            expect(openedCount).toBe(1)
        })
    })

    describe('modal cancelable Esc and scrim dismissal', () => {
        it('dismisses modal sheet on Esc cancel event when cancelable=true', async () => {
            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet variant="modal" quick>
                    <div slot="header">Modal</div>
                </mdc-bottom-sheet>
            `)
            await el.show()

            let cancelDetail: IBottomSheetCancelEventDetail | null = null
            let closedDetail: IBottomSheetClosedEventDetail | null = null
            el.addEventListener(BottomSheetCancelEvent, (e) => {
                cancelDetail = (e as CustomEvent<IBottomSheetCancelEventDetail>).detail
            })
            el.addEventListener(BottomSheetClosedEvent, (e) => {
                closedDetail = (e as CustomEvent<IBottomSheetClosedEventDetail>).detail
            })

            const dialog = el.shadowRoot!.querySelector('dialog')!
            dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
            await el.updateComplete
            await new Promise((r) => setTimeout(r, 0))

            expect(el.open).toBe(false)
            expect(cancelDetail).toEqual({ reason: 'escape' })
            expect(closedDetail).toEqual({ returnValue: '', reason: 'escape' })
        })

        it('dismisses modal sheet on scrim click when cancelable=true', async () => {
            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet variant="modal" quick>
                    <div slot="header">Modal</div>
                </mdc-bottom-sheet>
            `)
            await el.show()

            let cancelDetail: IBottomSheetCancelEventDetail | null = null
            let closedDetail: IBottomSheetClosedEventDetail | null = null
            el.addEventListener(BottomSheetCancelEvent, (e) => {
                cancelDetail = (e as CustomEvent<IBottomSheetCancelEventDetail>).detail
            })
            el.addEventListener(BottomSheetClosedEvent, (e) => {
                closedDetail = (e as CustomEvent<IBottomSheetClosedEventDetail>).detail
            })

            const scrim = el.shadowRoot!.querySelector('.scrim') as HTMLElement
            scrim.click()
            await el.updateComplete
            await new Promise((r) => setTimeout(r, 0))

            expect(el.open).toBe(false)
            expect(cancelDetail).toEqual({ reason: 'scrim' })
            expect(closedDetail).toEqual({ returnValue: '', reason: 'scrim' })
        })

        it('does not dismiss when cancelable=false or variant=standard', async () => {
            const modalLocked = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet variant="modal" cancelable="false" quick>
                    <div slot="header">Locked</div>
                </mdc-bottom-sheet>
            `)
            await modalLocked.show()
            const dialog = modalLocked.shadowRoot!.querySelector('dialog')!
            const scrim = modalLocked.shadowRoot!.querySelector('.scrim') as HTMLElement

            dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
            scrim.click()
            await modalLocked.updateComplete
            expect(modalLocked.open).toBe(true)

            const standard = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet variant="standard" quick>
                    <div slot="header">Standard</div>
                </mdc-bottom-sheet>
            `)
            await standard.show()
            standard.shadowRoot!.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }))
            ;(standard.shadowRoot!.querySelector('.scrim') as HTMLElement).click()
            await standard.updateComplete
            expect(standard.open).toBe(true)
        })
    })

    describe('focus trap wrapping & restoreFocus()', () => {
        it('wraps focus from first/last focus-trap sentinels and restores focus on hide', async () => {
            const opener = document.createElement('button')
            opener.textContent = 'Open'
            document.body.appendChild(opener)
            opener.focus()

            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet variant="modal" quick>
                    <div slot="header">
                        <button id="first-btn">First</button>
                    </div>
                    <div>
                        <button id="last-btn">Last</button>
                    </div>
                </mdc-bottom-sheet>
            `)
            const firstBtn = el.querySelector('#first-btn') as HTMLButtonElement
            const lastBtn = el.querySelector('#last-btn') as HTMLButtonElement

            await el.show()

            const firstTrap = el.shadowRoot!.querySelector('.focus-trap-first') as HTMLElement
            const lastTrap = el.shadowRoot!.querySelector('.focus-trap-last') as HTMLElement
            expect(firstTrap).not.toBeNull()
            expect(lastTrap).not.toBeNull()

            firstTrap.dispatchEvent(new FocusEvent('focus'))
            expect(document.activeElement).toBe(lastBtn)

            lastTrap.dispatchEvent(new FocusEvent('focus'))
            expect(document.activeElement).toBe(firstBtn)

            await el.hide()
            expect(document.activeElement).toBe(opener)
            opener.remove()
        })
    })

    describe('BottomSheetDragController 2-stage and 3-stage snap targets', () => {
        function dispatchPointer(
            target: EventTarget,
            type: string,
            clientX: number,
            clientY: number,
            pointerId = 1,
        ): void {
            target.dispatchEvent(new PointerEvent(type, {
                bubbles: true,
                composed: true,
                isPrimary: true,
                pointerId,
                clientX,
                clientY,
            }))
        }

        it('commits closed on 2-stage sheet when dragged down past threshold', async () => {
            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet variant="modal" open>
                    <div slot="header">Header only (2-stage)</div>
                </mdc-bottom-sheet>
            `)
            const container = el.shadowRoot!.querySelector('.container') as HTMLElement
            vi.spyOn(container, 'getBoundingClientRect').mockReturnValue({
                width: 400, height: 200, top: 600, left: 0, right: 400, bottom: 800, x: 0, y: 600, toJSON: () => ({}),
            })
            const handle = el.shadowRoot!.querySelector('.drag-handle') as HTMLElement

            let dragEndDetail: IBottomSheetDragEndEventDetail | null = null
            let dragStarted = false
            el.addEventListener(BottomSheetDragStartEvent, () => { dragStarted = true })
            el.addEventListener(BottomSheetDragEndEvent, (e) => {
                dragEndDetail = (e as CustomEvent<IBottomSheetDragEndEventDetail>).detail
            })

            dispatchPointer(handle, 'pointerdown', 100, 600)
            dispatchPointer(window, 'pointermove', 100, 610)
            dispatchPointer(window, 'pointermove', 100, 680) // dy = 80 > 200 * 0.25 (50)
            dispatchPointer(window, 'pointerup', 100, 680)

            expect(dragStarted).toBe(true)
            expect(dragEndDetail).toMatchObject({
                committed: true,
                target: 'closed',
            })
        })

        it('transitions 3-stage sheet from peek -> full on upward drag and full -> peek on downward drag', async () => {
            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet variant="modal" open detent="peek">
                    <div slot="header">Header</div>
                    <p>Body content</p>
                </mdc-bottom-sheet>
            `)
            const container = el.shadowRoot!.querySelector('.container') as HTMLElement
            vi.spyOn(container, 'getBoundingClientRect').mockReturnValue({
                width: 400, height: 240, top: 560, left: 0, right: 400, bottom: 800, x: 0, y: 560, toJSON: () => ({}),
            })
            const handle = el.shadowRoot!.querySelector('.drag-handle') as HTMLElement

            let dragEndDetail: IBottomSheetDragEndEventDetail | null = null
            el.addEventListener(BottomSheetDragEndEvent, (e) => {
                dragEndDetail = (e as CustomEvent<IBottomSheetDragEndEventDetail>).detail
            })

            // Drag upward from peek -> full
            dispatchPointer(handle, 'pointerdown', 100, 560)
            dispatchPointer(window, 'pointermove', 100, 550)
            dispatchPointer(window, 'pointermove', 100, 400) // dy = -160
            dispatchPointer(window, 'pointerup', 100, 400)

            expect(dragEndDetail).toMatchObject({
                committed: false,
                target: 'full',
            })

            // Now at full detent: drag downward -> peek (never directly closed)
            el.detent = 'full'
            await el.updateComplete
            vi.spyOn(container, 'getBoundingClientRect').mockReturnValue({
                width: 400, height: 700, top: 100, left: 0, right: 400, bottom: 800, x: 0, y: 100, toJSON: () => ({}),
            })

            dispatchPointer(handle, 'pointerdown', 100, 100)
            dispatchPointer(window, 'pointermove', 100, 110)
            dispatchPointer(window, 'pointermove', 100, 260) // dy = +160
            dispatchPointer(window, 'pointerup', 100, 260)

            expect(dragEndDetail).toMatchObject({
                committed: false,
                target: 'peek',
            })
        })
    })
})
