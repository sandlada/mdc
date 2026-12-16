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
    mockResizeObserver,
    nextFrame,
    oneEvent,
    pressKey,
    simulatePointerDrag,
    waitForUpdates,
} from '../../utils/testing/fixture'
import './carousel'
import './carousel-item'
import type { Carousel } from './carousel'
import type { CarouselItem } from './carousel-item'
import { CarouselActiveChangeEvent, CarouselItemSize, CarouselVariant, type ICarouselActiveChangeDetail } from './carousel.interface'

function setupCarouselGeometry(el: Carousel, width = 600, height = 200): void {
    Object.defineProperty(el, 'clientWidth', { value: width, configurable: true })
    Object.defineProperty(el, 'scrollWidth', { value: width * 3, configurable: true })
    el.getBoundingClientRect = () => ({
        width,
        height,
        top: 0,
        left: 0,
        right: width,
        bottom: height,
        x: 0,
        y: 0,
        toJSON: () => ({}),
    })
}

async function mountCarouselWithItems(
    count: number,
    ro: ReturnType<typeof mockResizeObserver>,
    options: { variant?: CarouselVariant; width?: number; rtl?: boolean; withCaption?: boolean } = {},
): Promise<{ el: Carousel; items: CarouselItem[] }> {
    const itemsHtml = Array.from({ length: count }, (_, i) =>
        i === 0 && options.withCaption
            ? html`<mdc-carousel-item label=${`Slide ${i + 1}`}><span slot="caption">Caption 1</span></mdc-carousel-item>`
            : html`<mdc-carousel-item label=${`Slide ${i + 1}`}></mdc-carousel-item>`,
    )
    const el = await fixture<Carousel>(html`
        <mdc-carousel
            variant=${options.variant ?? CarouselVariant.MultiBrowse}
            dir=${options.rtl ? 'rtl' : 'ltr'}
            style=${options.rtl ? 'direction: rtl' : ''}
        >
            ${itemsHtml}
        </mdc-carousel>
    `)
    const width = options.width ?? 600
    setupCarouselGeometry(el, width, 200)
    await nextFrame()
    const items = Array.from(el.querySelectorAll('mdc-carousel-item')) as CarouselItem[]
    await waitForUpdates(el, ...items)
    ro.trigger(el, { width, height: 200 })
    await el.updateComplete
    return { el, items }
}

describe('mdc-carousel (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
    })

    describe('Custom Elements lifecycle & ARIA defaults', () => {
        it('constructs with zero attributes/children via document.createElement and sets defaults on connect while preserving consumer attributes', async () => {
            const el = document.createElement('mdc-carousel') as Carousel
            expect(el.attributes.length).toBe(0)
            expect(el.childNodes.length).toBe(0)

            document.body.appendChild(el)
            await el.updateComplete
            expect(el.getAttribute('role')).toBe('region')
            expect(el.getAttribute('aria-roledescription')).toBe('carousel')
            expect(el.getAttribute('aria-label')).toBe('Carousel')
            expect(el.getAttribute('tabindex')).toBe('0')

            // Re-attaching with custom attributes preserves them
            const custom = document.createElement('mdc-carousel') as Carousel
            custom.setAttribute('role', 'group')
            custom.setAttribute('aria-roledescription', 'gallery')
            custom.setAttribute('aria-label', 'Featured')
            custom.setAttribute('tabindex', '-1')
            document.body.appendChild(custom)
            await custom.updateComplete
            expect(custom.getAttribute('role')).toBe('group')
            expect(custom.getAttribute('aria-roledescription')).toBe('gallery')
            expect(custom.getAttribute('aria-label')).toBe('Featured')
            expect(custom.getAttribute('tabindex')).toBe('-1')
        })
    })

    describe('ResizeObserver, layout strategies, item height sync & slot changes', () => {
        it('computes keyline layouts across variants, hides offscreen items, syncs track height, and resets on empty slot', async () => {
            const ro = mockResizeObserver()
            const media = mockMatchMedia(true)
            try {
                const { el, items } = await mountCarouselWithItems(7, ro, {
                    variant: CarouselVariant.MultiBrowse,
                    width: 600,
                    withCaption: true,
                })

                // Caption slot in carousel-item reveals caption wrapper
                const captionEl = items[0].shadowRoot!.querySelector<HTMLElement>('.caption')!
                expect(captionEl.hidden).toBe(false)

                // Keylined snap track renders 7 snap stops
                expect(el.shadowRoot!.querySelectorAll('.snap-stop')).toHaveLength(7)
                expect(items[0].size).toBe(CarouselItemSize.Large)
                expect(items[0].active).toBe(true)
                expect(el.activeIndex).toBe(0)
                // Later offscreen items are hidden
                expect(items[6].style.visibility).toBe('hidden')
                expect(items[6].style.pointerEvents).toBe('none')

                // Item ResizeObserver syncs track height and minHeight
                Object.defineProperty(items[1], 'offsetHeight', { value: 220, configurable: true })
                ro.trigger(items[1], { width: 140, height: 220 })
                const trackEl = el.shadowRoot!.querySelector<HTMLElement>('.track')!
                expect(trackEl.style.height).toBe('220px')
                expect(items[0].style.minHeight).toBe('220px')

                // Switching variants triggers recomputeStrategy
                el.variant = CarouselVariant.Hero
                await el.updateComplete
                expect(items[0].size).toBe(CarouselItemSize.Large)
                expect(items[1].size).toBe(CarouselItemSize.Small)

                el.variant = CarouselVariant.CenteredHero
                await el.updateComplete
                expect(el.shadowRoot!.querySelectorAll('.snap-stop')).toHaveLength(7)

                el.variant = CarouselVariant.FullScreen
                await el.updateComplete
                expect(items[0].style.width).toBe('600px')

                // Uncontained variant clears track height, sets uniform item width, and finds active item by rect
                el.variant = CarouselVariant.Uncontained
                await el.updateComplete
                expect(trackEl.style.height).toBe('')
                expect(items[0].style.minHeight).toBe('')
                expect(el.shadowRoot!.querySelector('.snap-track')).toBeNull()
                items.forEach((item, i) => {
                    item.getBoundingClientRect = () => ({
                        left: (i - 1) * 200,
                        right: (i - 1) * 200 + 186,
                        top: 0,
                        bottom: 200,
                        width: 186,
                        height: 200,
                        x: (i - 1) * 200,
                        y: 0,
                        toJSON: () => ({}),
                    })
                })
                el.dispatchEvent(new Event('scroll'))
                await nextFrame()
                expect(el.activeIndex).toBe(1)

                // Zero clientWidth & insufficient availableSpace guards
                Object.defineProperty(el, 'clientWidth', { value: 0, configurable: true })
                ro.trigger(el, { width: 0, height: 200 })
                await el.updateComplete
                expect(el.shadowRoot!.querySelector('.snap-track')).toBeNull()

                // Removing all items resets activeIndex to -1
                items.forEach((item) => item.remove())
                await nextFrame()
                await el.updateComplete
                expect(el.activeIndex).toBe(-1)
            } finally {
                media.restore()
                ro.restore()
            }
        })
    })

    describe('Keyboard, click, scroll, and spring/uncontained scrollToItem()', () => {
        it('navigates items via scrollToItem(), keyboard (LTR & RTL), item clicks, and dragstart prevention', async () => {
            const ro = mockResizeObserver()
            const media = mockMatchMedia(true)
            try {
                const { el, items } = await mountCarouselWithItems(4, ro, { width: 600 })

                // Invalid scrollToItem indices are no-ops
                el.scrollToItem(-1)
                el.scrollToItem(99)
                expect(el.activeIndex).toBe(0)

                const changePromise = oneEvent<CustomEvent<ICarouselActiveChangeDetail>>(el, CarouselActiveChangeEvent)
                el.scrollToItem(1)
                const evt = await changePromise
                expect(evt.detail.index).toBe(1)
                expect(el.activeIndex).toBe(1)

                // Keyboard LTR
                pressKey(el, 'ArrowRight')
                expect(el.activeIndex).toBe(2)

                pressKey(el, 'Home')
                expect(el.activeIndex).toBe(0)

                pressKey(el, 'End')
                expect(el.activeIndex).toBe(3)

                pressKey(el, 'ArrowLeft')
                expect(el.activeIndex).toBe(2)

                // Default-prevented keydown is ignored (capture listener runs before host keydown)
                el.addEventListener('keydown', (e) => e.preventDefault(), { once: true, capture: true })
                pressKey(el, 'Home')
                expect(el.activeIndex).toBe(2)

                // Clicking non-active item scrolls to it; clicking active item is a no-op
                items[0].dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
                expect(el.activeIndex).toBe(0)
                items[0].dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
                expect(el.activeIndex).toBe(0)

                // dragstart is prevented
                const dragEvt = new Event('dragstart', { cancelable: true })
                el.dispatchEvent(dragEvt)
                expect(dragEvt.defaultPrevented).toBe(true)

                // Uncontained scrollToItem calls scrollIntoView and RTL uncontained active item calculation
                el.variant = CarouselVariant.Uncontained
                await el.updateComplete
                const scrollIntoView = vi.fn()
                items[2].scrollIntoView = scrollIntoView
                el.scrollToItem(2)
                expect(scrollIntoView).toHaveBeenCalledWith({
                    block: 'nearest',
                    inline: 'start',
                    behavior: 'auto',
                })

                // RTL keyboard navigation reverses ArrowLeft/ArrowRight
                const rtl = await mountCarouselWithItems(3, ro, { width: 600, rtl: true })
                pressKey(rtl.el, 'ArrowLeft')
                expect(rtl.el.activeIndex).toBe(1)
                pressKey(rtl.el, 'ArrowRight')
                expect(rtl.el.activeIndex).toBe(0)

                // RTL uncontained active item uses rect.right
                rtl.el.variant = CarouselVariant.Uncontained
                await rtl.el.updateComplete
                rtl.items.forEach((item, i) => {
                    item.getBoundingClientRect = () => ({
                        left: 600 - (i + 1) * 186,
                        right: 600 - i * 186,
                        top: 0,
                        bottom: 200,
                        width: 186,
                        height: 200,
                        x: 600 - (i + 1) * 186,
                        y: 0,
                        toJSON: () => ({}),
                    })
                })
                rtl.el.dispatchEvent(new Event('scroll'))
                await nextFrame()
                expect(rtl.el.activeIndex).toBe(0)
            } finally {
                media.restore()
                ro.restore()
            }
        })

        it('animates scrollToItem() with spring RAF when prefers-reduced-motion is false', async () => {
            const ro = mockResizeObserver()
            const media = mockMatchMedia(false)
            const rafQueue: Array<(t: number) => void> = []
            try {
                const { el } = await mountCarouselWithItems(4, ro, { width: 600 })
                let now = 1000
                vi.spyOn(performance, 'now').mockImplementation(() => now)
                vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => {
                    rafQueue.push(cb)
                    return rafQueue.length
                })
                vi.stubGlobal('cancelAnimationFrame', () => {})

                el.scrollToItem(2)
                expect(el.hasAttribute('data-dragging')).toBe(true)

                // Step mid-animation then finish
                now = 1016
                const firstTick = rafQueue.shift()
                firstTick?.(now)
                expect(rafQueue.length).toBeGreaterThanOrEqual(1)

                now = 5000
                const endTick = rafQueue.shift()
                endTick?.(now)
                expect(el.hasAttribute('data-dragging')).toBe(false)
                expect(el.activeIndex).toBe(2)

                // Scroll to current offset (<0.5px delta) settles immediately without RAF
                const prevQueueLen = rafQueue.length
                el.scrollToItem(2)
                expect(rafQueue.length).toBe(prevQueueLen)
                expect(el.hasAttribute('data-dragging')).toBe(false)
            } finally {
                vi.unstubAllGlobals()
                media.restore()
                ro.restore()
            }
        })
    })

    describe('Pointer drag, follow loop, velocity/displacement snap, momentum scroll, and cancel', () => {
        it('supports simulatePointerDrag, click suppression, RTL drag, and pointer cancel', async () => {
            const ro = mockResizeObserver()
            const media = mockMatchMedia(true)
            try {
                const { el, items } = await mountCarouselWithItems(5, ro, { width: 600 })

                // Non-mouse or non-primary button is ignored
                el.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', button: 0, clientX: 200, bubbles: true }))
                el.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', button: 2, clientX: 200, bubbles: true }))
                expect(el.hasAttribute('data-dragging')).toBe(false)

                // Micro-move (<= 4px) does not engage dragging
                simulatePointerDrag(el, { from: { x: 200, y: 100 }, to: { x: 197, y: 100 }, steps: 1 })
                expect(el.hasAttribute('data-dragging')).toBe(false)

                // Dragging leftward engages follow loop and advances activeIndex on pointerup
                el.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', button: 0, clientX: 300, bubbles: true }))
                window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 200, bubbles: true }))
                expect(el.hasAttribute('data-dragging')).toBe(true)
                await nextFrame()
                window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'mouse', clientX: 200, bubbles: true }))
                expect(el.hasAttribute('data-dragging')).toBe(false)
                expect(el.activeIndex).toBeGreaterThanOrEqual(1)

                // Post-drag click is suppressed by capture listener
                const clickEvt = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true })
                items[0].dispatchEvent(clickEvt)
                expect(clickEvt.defaultPrevented).toBe(true)

                // Pointer cancel triggers handlePointerUp cleanup and snaps cleanly
                const beforeIdx = el.activeIndex
                simulatePointerDrag(el, { from: { x: 200, y: 100 }, to: { x: 120, y: 100 }, steps: 3, cancel: true })
                expect(el.hasAttribute('data-dragging')).toBe(false)
                expect(el.activeIndex).toBeGreaterThanOrEqual(beforeIdx)

                // RTL drag rightward advances forward in RTL
                const rtl = await mountCarouselWithItems(4, ro, { width: 600, rtl: true })
                rtl.el.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', button: 0, clientX: 100, bubbles: true }))
                window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 220, bubbles: true }))
                await nextFrame()
                window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'mouse', clientX: 220, bubbles: true }))
                expect(rtl.el.activeIndex).toBeGreaterThanOrEqual(1)

                // Disconnecting mid-drag cleans up RAFs and listeners
                rtl.el.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', button: 0, clientX: 200, bubbles: true }))
                window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 150, bubbles: true }))
                rtl.el.remove()
                expect(rtl.el.hasAttribute('data-dragging')).toBe(false)
            } finally {
                media.restore()
                ro.restore()
            }
        })

        it('triggers uncontained momentum scroll and keylined spring snap after pointer drag without reduced motion', async () => {
            const ro = mockResizeObserver()
            const media = mockMatchMedia(false)
            const rafQueue: Array<(t: number) => void> = []
            try {
                // Keylined drag with non-reduced motion triggers animateScrollOffsetTo on pointerup
                const { el } = await mountCarouselWithItems(5, ro, { width: 600 })
                let now = 1000
                vi.spyOn(performance, 'now').mockImplementation(() => now)
                vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => {
                    rafQueue.push(cb)
                    return rafQueue.length
                })
                vi.stubGlobal('cancelAnimationFrame', () => {})

                el.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', button: 0, clientX: 300, bubbles: true }))
                now = 1016
                window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 220, bubbles: true }))
                now = 1032
                rafQueue.shift()?.(now)
                window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'mouse', clientX: 220, bubbles: true }))
                now = 5000
                while (rafQueue.length > 0) {
                    rafQueue.shift()?.(now)
                }
                expect(el.activeIndex).toBeGreaterThanOrEqual(1)

                // Uncontained fast flick triggers animateMomentumScroll
                el.variant = CarouselVariant.Uncontained
                await el.updateComplete
                now = 6000
                el.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', button: 0, clientX: 300, bubbles: true }))
                now = 6010
                window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 150, bubbles: true }))
                now = 6020
                rafQueue.shift()?.(now)
                window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'mouse', clientX: 150, bubbles: true }))
                expect(el.hasAttribute('data-dragging')).toBe(true)

                // Advance momentum ticks until velocity decays below 0.03
                for (let step = 1; step <= 120 && rafQueue.length > 0; step++) {
                    now += 16
                    rafQueue.shift()?.(now)
                }
                expect(el.hasAttribute('data-dragging')).toBe(false)
            } finally {
                vi.unstubAllGlobals()
                media.restore()
                ro.restore()
            }
        })
    })
})
