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
import { BottomSheetStyles } from './bottom-sheet.style'
import {
    BottomSheetCancelEvent,
    BottomSheetClosedEvent,
    BottomSheetClosingEvent,
    BottomSheetDragEndEvent,
    BottomSheetDragStartEvent,
    BottomSheetOpenedEvent,
    BottomSheetOpeningEvent,
    BottomSheetStateChangeEvent,
    type IBottomSheetCancelEventDetail,
    type IBottomSheetClosedEventDetail,
    type IBottomSheetDragEndEventDetail,
    type IBottomSheetDragEventDetail,
    type IBottomSheetStateChangeEventDetail,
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
                width: 400, height: 700, top: 100, left: 0, right: 400, bottom: 800, x: 0, y: 100, toJSON: () => ({}),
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

            // Now at full detent: drag downward -> peek (never directly closed for moderate drag)
            el.detent = 'full'
            await el.updateComplete
            vi.spyOn(container, 'getBoundingClientRect').mockReturnValue({
                width: 400, height: 700, top: 100, left: 0, right: 400, bottom: 800, x: 0, y: 100, toJSON: () => ({}),
            })

            // Mock slow drag (>80ms window) so velocity stays 0 and distance threshold decides peek
            let now = 1000
            vi.spyOn(performance, 'now').mockImplementation(() => now)

            dispatchPointer(handle, 'pointerdown', 100, 100)
            now += 20
            dispatchPointer(window, 'pointermove', 100, 110)
            now += 100
            dispatchPointer(window, 'pointermove', 100, 260) // y = +160 (< deltaH)
            dispatchPointer(window, 'pointerup', 100, 260)

            expect(dragEndDetail).toMatchObject({
                committed: false,
                target: 'peek',
            })
        })
    })

    describe('seamless 3-state transitions (closed <-> peek <-> full)', () => {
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

        it('synchronizes state <-> open/detent bidirectionally', async () => {
            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet state="full" quick>
                    <div slot="header">Header</div>
                    <p>Body</p>
                </mdc-bottom-sheet>
            `)
            expect(el.state).toBe('full')
            expect(el.open).toBe(true)
            expect(el.detent).toBe('full')

            el.state = 'peek'
            await el.updateComplete
            expect(el.open).toBe(true)
            expect(el.detent).toBe('peek')

            el.detent = 'full'
            await el.updateComplete
            expect(el.state).toBe('full')

            el.open = false
            await el.updateComplete
            expect(el.state).toBe('closed')
        })

        it('animates closed -> peek -> full -> peek -> closed and emits bottom-sheet-state-change', async () => {
            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet>
                    <div slot="header">Header</div>
                    <p>Body</p>
                </mdc-bottom-sheet>
            `)
            const container = el.shadowRoot!.querySelector('.container') as HTMLElement
            vi.spyOn(container, 'getBoundingClientRect').mockReturnValue({
                width: 400, height: 700, top: 100, left: 0, right: 400, bottom: 800, x: 0, y: 100, toJSON: () => ({}),
            })

            const stateChanges: IBottomSheetStateChangeEventDetail[] = []
            el.addEventListener(BottomSheetStateChangeEvent, (e) => {
                stateChanges.push((e as CustomEvent<IBottomSheetStateChangeEventDetail>).detail)
            })

            await el.transitionTo('peek')
            expect(el.state).toBe('peek')
            expect(el.open).toBe(true)
            expect(el.detent).toBe('peek')

            const animateSpy = Element.prototype.animate as unknown as ReturnType<typeof vi.fn>
            animateSpy.mockClear()

            await el.transitionTo('full')
            expect(el.state).toBe('full')
            expect(el.detent).toBe('full')
            // Must animate container with non-zero translateY delta for peek -> full
            expect(animateSpy).toHaveBeenCalled()

            animateSpy.mockClear()
            await el.transitionTo('peek')
            expect(el.state).toBe('peek')
            expect(el.detent).toBe('peek')
            expect(animateSpy).toHaveBeenCalled()

            await el.transitionTo('closed')
            expect(el.state).toBe('closed')
            expect(el.open).toBe(false)

            expect(stateChanges).toEqual([
                { previousState: 'closed', state: 'peek', source: 'programmatic' },
                { previousState: 'peek', state: 'full', source: 'programmatic' },
                { previousState: 'full', state: 'peek', source: 'programmatic' },
                { previousState: 'peek', state: 'closed', source: 'programmatic' },
            ])
        })

        it('keeps .content rendered (not display: none) in peek state', async () => {
            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet state="peek" quick>
                    <div slot="header">Header</div>
                    <p>Body content</p>
                </mdc-bottom-sheet>
            `)
            const content = el.shadowRoot!.querySelector('.content') as HTMLElement
            expect(getComputedStyle(content).display).not.toBe('none')
        })

        it('interrupts in-flight peek -> full transition when state changes to closed', async () => {
            const pendingAnims: IMockAnimation[] = []
            Element.prototype.animate = vi.fn(() => {
                const anim = createControllableAnimation()
                pendingAnims.push(anim)
                return anim as unknown as Animation
            }) as unknown as typeof Element.prototype.animate

            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet>
                    <div slot="header">Header</div>
                    <p>Body</p>
                </mdc-bottom-sheet>
            `)
            const container = el.shadowRoot!.querySelector('.container') as HTMLElement
            vi.spyOn(container, 'getBoundingClientRect').mockReturnValue({
                width: 400, height: 700, top: 100, left: 0, right: 400, bottom: 800, x: 0, y: 100, toJSON: () => ({}),
            })

            const openP = el.transitionTo('peek')
            await el.updateComplete
            for (const anim of pendingAnims) anim.resolve()
            await openP
            pendingAnims.length = 0

            const toFullP = el.transitionTo('full')
            await el.updateComplete
            const toClosedP = el.transitionTo('closed')
            await el.updateComplete

            for (const anim of pendingAnims) anim.resolve()
            await Promise.all([toFullP, toClosedP])

            expect(el.state).toBe('closed')
            expect(el.open).toBe(false)
            expect(pendingAnims[0].cancel).toHaveBeenCalled()
        })

        it('supports continuous drag from full -> closed in one gesture and keeps scrim continuous', async () => {
            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet variant="modal" state="full">
                    <div slot="header">Header</div>
                    <p>Body</p>
                </mdc-bottom-sheet>
            `)
            const container = el.shadowRoot!.querySelector('.container') as HTMLElement
            const scrim = el.shadowRoot!.querySelector('.scrim') as HTMLElement
            vi.spyOn(container, 'getBoundingClientRect').mockReturnValue({
                width: 400, height: 700, top: 100, left: 0, right: 400, bottom: 800, x: 0, y: 100, toJSON: () => ({}),
            })
            const handle = el.shadowRoot!.querySelector('.drag-handle') as HTMLElement

            const dragDetails: IBottomSheetDragEventDetail[] = []
            let dragEndDetail: IBottomSheetDragEndEventDetail | null = null
            el.addEventListener('bottom-sheet-drag', (e) => {
                dragDetails.push((e as CustomEvent<IBottomSheetDragEventDetail>).detail)
            })
            el.addEventListener(BottomSheetDragEndEvent, (e) => {
                dragEndDetail = (e as CustomEvent<IBottomSheetDragEndEventDetail>).detail
            })

            // Drag down past peek (deltaH ~ 393) + closeThreshold (~77) => dy = 520
            dispatchPointer(handle, 'pointerdown', 100, 100)
            dispatchPointer(window, 'pointermove', 100, 110) // engage
            // Between full (0) and peek (~393), scrim stays 0.32
            dispatchPointer(window, 'pointermove', 100, 300) // y = 200
            expect(parseFloat(scrim.style.opacity)).toBeCloseTo(0.32, 2)

            // Past peek (y = 520), scrim fades smoothly below 0.32
            dispatchPointer(window, 'pointermove', 100, 620) // y = 520
            expect(parseFloat(scrim.style.opacity)).toBeLessThan(0.32)
            expect(parseFloat(scrim.style.opacity)).toBeGreaterThan(0)
            expect(dragDetails[dragDetails.length - 1].offsetY).toBe(520)

            dispatchPointer(window, 'pointerup', 100, 620)
            expect(dragEndDetail).toMatchObject({
                committed: true,
                target: 'closed',
            })
        })

        it('sets peek offset to fullHeight - headerAndHandleHeight when header and drag-handle have measured heights', async () => {
            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet quick>
                    <div slot="header">Header</div>
                    <p>Body content</p>
                </mdc-bottom-sheet>
            `)
            const dialog = el.shadowRoot!.querySelector('dialog') as HTMLDialogElement
            const container = el.shadowRoot!.querySelector('.container') as HTMLElement
            const dragHandle = el.shadowRoot!.querySelector('.drag-handle') as HTMLElement
            const header = el.shadowRoot!.querySelector('.header') as HTMLElement

            vi.spyOn(container, 'getBoundingClientRect').mockReturnValue({
                width: 400, height: 700, top: 100, left: 0, right: 400, bottom: 800, x: 0, y: 100, toJSON: () => ({}),
            })
            vi.spyOn(dragHandle, 'getBoundingClientRect').mockReturnValue({
                width: 400, height: 36, top: 100, left: 0, right: 400, bottom: 136, x: 0, y: 100, toJSON: () => ({}),
            })
            vi.spyOn(header, 'getBoundingClientRect').mockReturnValue({
                width: 400, height: 84, top: 136, left: 0, right: 400, bottom: 220, x: 0, y: 136, toJSON: () => ({}),
            })

            await el.transitionTo('peek')
            expect(el.state).toBe('peek')
            expect(dialog.style.getPropertyValue('--_sheet-offset-y')).toBe('580px')
        })

        it('uses overflow: clip on dialog and position: fixed on .scrim to prevent modal peek scroll jump', () => {
            const cssText = BottomSheetStyles.map((s) => s.cssText).join('\n')
            expect(cssText).toMatch(/dialog\s*\{[^}]*overflow:\s*clip/)
            expect(cssText).toMatch(/\.scrim\s*\{[^}]*position:\s*fixed/)
        })

        it('calls focus({ preventScroll: true }) and skips clipped body focusables in modal peek state', async () => {
            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet variant="modal" quick>
                    <div slot="header">
                        <button id="header-btn">Header Action</button>
                    </div>
                    <div>
                        <button id="body-btn">Body Action</button>
                    </div>
                </mdc-bottom-sheet>
            `)
            const container = el.shadowRoot!.querySelector('.container') as HTMLElement
            const dragHandle = el.shadowRoot!.querySelector('.drag-handle') as HTMLElement
            const header = el.shadowRoot!.querySelector('.header') as HTMLElement

            vi.spyOn(container, 'getBoundingClientRect').mockReturnValue({
                width: 400, height: 700, top: 100, left: 0, right: 400, bottom: 800, x: 0, y: 100, toJSON: () => ({}),
            })
            vi.spyOn(dragHandle, 'getBoundingClientRect').mockReturnValue({
                width: 400, height: 36, top: 100, left: 0, right: 400, bottom: 136, x: 0, y: 100, toJSON: () => ({}),
            })
            vi.spyOn(header, 'getBoundingClientRect').mockReturnValue({
                width: 400, height: 84, top: 136, left: 0, right: 400, bottom: 220, x: 0, y: 136, toJSON: () => ({}),
            })

            const headerBtn = el.querySelector('#header-btn') as HTMLButtonElement
            const bodyBtn = el.querySelector('#body-btn') as HTMLButtonElement
            const headerFocusSpy = vi.spyOn(headerBtn, 'focus')
            const bodyFocusSpy = vi.spyOn(bodyBtn, 'focus')

            await el.show('peek')
            await new Promise((r) => requestAnimationFrame(() => r(undefined)))

            expect(headerFocusSpy).toHaveBeenCalledWith({ preventScroll: true })

            // Focus trap in peek state with sheetOffsetY > 0 must wrap to headerBtn, not clipped bodyBtn
            const firstTrap = el.shadowRoot!.querySelector('.focus-trap-first') as HTMLElement
            firstTrap.dispatchEvent(new FocusEvent('focus'))
            expect(bodyFocusSpy).not.toHaveBeenCalled()
            expect(headerFocusSpy).toHaveBeenLastCalledWith({ preventScroll: true })

            // In full state, bodyBtn is reachable via focus trap
            await el.transitionTo('full')
            firstTrap.dispatchEvent(new FocusEvent('focus'))
            expect(bodyFocusSpy).toHaveBeenCalledWith({ preventScroll: true })
        })
    })

    describe('ARIA attributes', () => {
        it('forwards aria-label to inner <dialog> and marks scrim/handle aria-hidden', async () => {
            const el = await fixture<BottomSheet>(html`
                <mdc-bottom-sheet open quick aria-label="Share options">
                    <div slot="header">Share</div>
                </mdc-bottom-sheet>
            `)
            const dialog = el.shadowRoot!.querySelector('dialog')!
            expect(dialog.getAttribute('aria-label')).toBe('Share options')
            expect(el.shadowRoot!.querySelector('.scrim')?.getAttribute('aria-hidden')).toBe('true')
            expect(el.shadowRoot!.querySelector('.drag-handle')?.getAttribute('aria-hidden')).toBe('true')
        })
    })
})
