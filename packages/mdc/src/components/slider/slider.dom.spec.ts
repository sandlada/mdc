// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
    createFormFixture,
    fixture,
    mockResizeObserver,
    pressKey,
    simulatePointerDrag,
} from '../../utils/testing/fixture'
import './slider'
import type { MDCSlider } from './slider'

function mockSliderContainer(
    el: MDCSlider,
    rect: { width?: number; height?: number; left?: number; top?: number } = {},
): HTMLDivElement {
    const container = el.shadowRoot!.querySelector<HTMLDivElement>('.container')!
    const width = rect.width ?? 204
    const height = rect.height ?? 48
    const left = rect.left ?? 0
    const top = rect.top ?? 0
    container.getBoundingClientRect = () => ({
        left,
        top,
        right: left + width,
        bottom: top + height,
        width,
        height,
        x: left,
        y: top,
        toJSON: () => ({}),
    })
    const captured = new Set<number>()
    container.setPointerCapture = (id: number) => {
        captured.add(id)
    }
    container.releasePointerCapture = (id: number) => {
        captured.delete(id)
    }
    container.hasPointerCapture = (id: number) => captured.has(id)
    return container
}

describe('mdc-slider (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.restoreAllMocks()
    })

    it('renders with default min/max/value and updates value', async () => {
        const el = await fixture<MDCSlider>(html`<mdc-slider min="0" max="100" value="40"></mdc-slider>`)

        expect(el.min).toBe(0)
        expect(el.max).toBe(100)
        expect(el.value).toBe(40)

        el.value = 75
        await el.updateComplete
        expect(el.value).toBe(75)
    })

    it('reflects disabled state', async () => {
        const el = await fixture<MDCSlider>(html`<mdc-slider disabled></mdc-slider>`)
        expect(el.disabled).toBe(true)
    })

    it('updates trackLength via ResizeObserver for horizontal and vertical sliders', async () => {
        const ro = mockResizeObserver()
        try {
            const el = await fixture<MDCSlider>(html`<mdc-slider value="25"></mdc-slider>`)
            const container = el.shadowRoot!.querySelector<HTMLDivElement>('.container')!

            ro.trigger(container, { width: 320, height: 48 })
            await el.updateComplete
            expect(el.trackLength).toBe(320)

            el.direction = 'vertical'
            await el.updateComplete
            ro.trigger(container, { width: 48, height: 260 })
            await el.updateComplete
            expect(el.trackLength).toBe(260)
        } finally {
            ro.restore()
        }
    })

    describe('Pointer drag, cancel, hover, and disambiguation', () => {
        it('supports single-thumb simulatePointerDrag, input/change events, no-op change suppression, and pointer cancel', async () => {
            const el = await fixture<MDCSlider>(html`<mdc-slider min="0" max="100" step="1" value="0"></mdc-slider>`)
            const container = mockSliderContainer(el, { width: 204, height: 48 })

            const events: string[] = []
            el.addEventListener('input', () => events.push('input'))
            el.addEventListener('change', () => events.push('change'))

            // Travel = 204 - 2*2 = 200px; x=2 -> 0, x=102 -> 50
            simulatePointerDrag(container, { from: { x: 2, y: 24 }, to: { x: 102, y: 24 }, steps: 5 })
            await el.updateComplete

            expect(el.value).toBe(50)
            expect(events.filter((e) => e === 'input').length).toBeGreaterThanOrEqual(1)
            expect(events.filter((e) => e === 'change')).toHaveLength(1)

            // Dragging without changing value does not emit change
            const beforeChangeCount = events.filter((e) => e === 'change').length
            simulatePointerDrag(container, { from: { x: 102, y: 24 }, to: { x: 102, y: 24 }, steps: 2 })
            await el.updateComplete
            expect(events.filter((e) => e === 'change')).toHaveLength(beforeChangeCount)

            // Pointer cancel releases capture and clears pressedThumb
            simulatePointerDrag(container, { from: { x: 102, y: 24 }, to: { x: 152, y: 24 }, steps: 3, cancel: true })
            await el.updateComplete
            expect(el.pressedThumb).toBeNull()
            expect(el.value).toBe(75)
        })

        it('tracks hover across touch target and clears on pointerleave or disabled state', async () => {
            const el = await fixture<MDCSlider>(html`<mdc-slider min="0" max="100" value="50"></mdc-slider>`)
            const container = mockSliderContainer(el, { width: 204, height: 48 })

            // Near thumb center (102px) -> hoveredThumb = 'end'
            container.dispatchEvent(new PointerEvent('pointermove', { clientX: 108, clientY: 24, bubbles: true }))
            await el.updateComplete
            expect(el.hoveredThumb).toBe('end')

            // Far from thumb -> hoveredThumb = null
            container.dispatchEvent(new PointerEvent('pointermove', { clientX: 10, clientY: 24, bubbles: true }))
            await el.updateComplete
            expect(el.hoveredThumb).toBeNull()

            // Hover then pointerleave clears hoveredThumb
            container.dispatchEvent(new PointerEvent('pointermove', { clientX: 102, clientY: 24, bubbles: true }))
            expect(el.hoveredThumb).toBe('end')
            container.dispatchEvent(new PointerEvent('pointerleave', { bubbles: false }))
            expect(el.hoveredThumb).toBeNull()

            // Pointerdown ignores non-primary mouse button and soft-disabled state
            container.dispatchEvent(new PointerEvent('pointerdown', { button: 2, pointerId: 2, clientX: 10, clientY: 24, bubbles: true }))
            expect(el.pressedThumb).toBeNull()

            el.softDisabled = true
            await el.updateComplete
            container.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 3, clientX: 10, clientY: 24, bubbles: true }))
            container.dispatchEvent(new PointerEvent('pointermove', { pointerId: 3, clientX: 102, clientY: 24, bubbles: true }))
            expect(el.pressedThumb).toBeNull()
            expect(el.hoveredThumb).toBeNull()

            // Zero-size container early return
            el.softDisabled = false
            await el.updateComplete
            mockSliderContainer(el, { width: 0, height: 0 })
            container.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 4, clientX: 50, clientY: 24, bubbles: true }))
            container.dispatchEvent(new PointerEvent('pointerup', { pointerId: 4, clientX: 50, clientY: 24, bubbles: true }))
            expect(el.value).toBe(50)
        })

        it('supports range thumb selection, hover, and coincident-thumb disambiguation (min, max, middle, reversed, vertical)', async () => {
            // Coincident at min (0, 0) -> clicking away picks end thumb
            const atMin = await fixture<MDCSlider>(
                html`<mdc-slider type="range" min="0" max="100" value-start="0" value-end="0"></mdc-slider>`,
            )
            const minContainer = mockSliderContainer(atMin, { width: 204, height: 48 })
            simulatePointerDrag(minContainer, { from: { x: 102, y: 24 }, to: { x: 142, y: 24 }, steps: 3 })
            await atMin.updateComplete
            expect(atMin.valueStart).toBe(0)
            expect(atMin.valueEnd).toBe(70)

            // Coincident at 0, clicking right at 0 -> pending coincident unlocks end on rightward drag
            const atMinDrag = await fixture<MDCSlider>(
                html`<mdc-slider type="range" min="0" max="100" value-start="0" value-end="0"></mdc-slider>`,
            )
            const minDragContainer = mockSliderContainer(atMinDrag, { width: 204, height: 48 })
            simulatePointerDrag(minDragContainer, { from: { x: 2, y: 24 }, to: { x: 42, y: 24 }, steps: 4 })
            await atMinDrag.updateComplete
            expect(atMinDrag.valueStart).toBe(0)
            expect(atMinDrag.valueEnd).toBe(20)

            // Coincident at max (100, 100) -> dragging left unlocks start thumb
            const atMax = await fixture<MDCSlider>(
                html`<mdc-slider type="range" min="0" max="100" value-start="100" value-end="100"></mdc-slider>`,
            )
            const maxContainer = mockSliderContainer(atMax, { width: 204, height: 48 })
            simulatePointerDrag(maxContainer, { from: { x: 202, y: 24 }, to: { x: 142, y: 24 }, steps: 4 })
            await atMax.updateComplete
            expect(atMax.valueStart).toBe(70)
            expect(atMax.valueEnd).toBe(100)

            // Coincident in middle (50, 50): micro-move < 2px stays pending, >= 2px unlocks start or end
            const atMid = await fixture<MDCSlider>(
                html`<mdc-slider type="range" min="0" max="100" value-start="50" value-end="50"></mdc-slider>`,
            )
            const midContainer = mockSliderContainer(atMid, { width: 204, height: 48 })
            simulatePointerDrag(midContainer, { from: { x: 102, y: 24 }, to: { x: 103, y: 24 }, steps: 1 })
            await atMid.updateComplete
            expect(atMid.valueStart).toBe(50)
            expect(atMid.valueEnd).toBe(50)

            // Drag left unlocks start
            simulatePointerDrag(midContainer, { from: { x: 102, y: 24 }, to: { x: 62, y: 24 }, steps: 4 })
            await atMid.updateComplete
            expect(atMid.valueStart).toBe(30)
            expect(atMid.valueEnd).toBe(50)

            // Non-coincident hover & equidistant click/hover
            midContainer.dispatchEvent(new PointerEvent('pointermove', { clientX: 62, clientY: 24, bubbles: true }))
            expect(atMid.hoveredThumb).toBe('start')
            // Equidistant between 30 (62px) and 50 (102px) is 82px (within TouchTargetRadius 24px of both)
            midContainer.dispatchEvent(new PointerEvent('pointermove', { clientX: 82, clientY: 24, bubbles: true }))
            expect(atMid.hoveredThumb).toBe('start')
            midContainer.dispatchEvent(new PointerEvent('pointermove', { clientX: 102, clientY: 24, bubbles: true }))
            expect(atMid.hoveredThumb).toBe('end')
            midContainer.dispatchEvent(new PointerEvent('pointermove', { clientX: 180, clientY: 24, bubbles: true }))
            expect(atMid.hoveredThumb).toBeNull()
            // Equidistant pointerdown between 30 (62px) and 50 (102px) picks focusedThumb ?? 'start'
            simulatePointerDrag(midContainer, { from: { x: 82, y: 24 }, to: { x: 72, y: 24 }, steps: 2 })
            await atMid.updateComplete
            expect(atMid.valueStart).toBe(35)
            expect(atMid.valueEnd).toBe(50)

            // Reversed coincident thumbs (50, 50) -> dragging right unlocks start
            const revMid = await fixture<MDCSlider>(
                html`<mdc-slider type="range" reversed min="0" max="100" value-start="50" value-end="50"></mdc-slider>`,
            )
            const revContainer = mockSliderContainer(revMid, { width: 204, height: 48 })
            simulatePointerDrag(revContainer, { from: { x: 102, y: 24 }, to: { x: 142, y: 24 }, steps: 4 })
            await revMid.updateComplete
            expect(revMid.valueStart).toBe(30)
            expect(revMid.valueEnd).toBe(50)

            // Vertical coincident thumbs (50, 50) -> dragging up (dy < 0) unlocks end
            const vertMid = await fixture<MDCSlider>(
                html`<mdc-slider type="range" direction="vertical" min="0" max="100" value-start="50" value-end="50"></mdc-slider>`,
            )
            const vertContainer = mockSliderContainer(vertMid, { width: 48, height: 204 })
            simulatePointerDrag(vertContainer, { from: { x: 24, y: 102 }, to: { x: 24, y: 62 }, steps: 4 })
            await vertMid.updateComplete
            expect(vertMid.valueStart).toBe(50)
            expect(vertMid.valueEnd).toBe(70)
        })

        it('handles RTL horizontal and vertical pointer drags and cleans up on disconnect', async () => {
            const rtl = await fixture<MDCSlider>(
                html`<mdc-slider style="direction: rtl" min="0" max="100" value="20"></mdc-slider>`,
            )
            const rtlContainer = mockSliderContainer(rtl, { width: 204, height: 48 })
            // In RTL, x=202 is 0, x=102 is 50, x=2 is 100
            simulatePointerDrag(rtlContainer, { from: { x: 162, y: 24 }, to: { x: 62, y: 24 }, steps: 4 })
            await rtl.updateComplete
            expect(rtl.value).toBe(70)

            // Disconnect mid-drag resets interaction controller cleanly
            rtlContainer.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 7, clientX: 62, clientY: 24, bubbles: true }))
            rtl.remove()
            expect(rtl.pressedThumb).toBeNull()
        })
    })

    it('supports range slider min-separation, aria bounds, and focus order', async () => {
        const el = await fixture<MDCSlider>(
            html`<mdc-slider type="range" min="0" max="100" step="5" min-separation="20" value-start="30" value-end="60"></mdc-slider>`,
        )
        const startThumb = el.shadowRoot?.querySelector<HTMLElement>('.thumb[data-thumb="start"]')!
        const endThumb = el.shadowRoot?.querySelector<HTMLElement>('.thumb[data-thumb="end"]')!
        expect(startThumb.getAttribute('aria-valuemax')).toBe('40')
        expect(endThumb.getAttribute('aria-valuemin')).toBe('50')

        el.focus()
        expect(el.shadowRoot?.activeElement).toBe(startThumb)

        // End on startThumb clamps to valueEnd - minSeparation (40)
        pressKey(startThumb, 'End')
        await el.updateComplete
        expect(el.valueStart).toBe(40)

        // Home on endThumb clamps to valueStart + minSeparation (60)
        pressKey(endThumb, 'Home')
        await el.updateComplete
        expect(el.valueEnd).toBe(60)
    })

    it('supports soft-disabled keeping thumb focusable and applies disabled-cursor', async () => {
        const el = await fixture<MDCSlider>(html`<mdc-slider soft-disabled disabled-cursor value="30"></mdc-slider>`)
        const thumb = el.shadowRoot!.querySelector('.thumb') as HTMLElement
        const container = el.shadowRoot!.querySelector('.container') as HTMLElement

        expect(thumb.getAttribute('tabindex')).toBe('0')
        expect(thumb.getAttribute('aria-disabled')).toBe('true')
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
        expect(getComputedStyle(container).cursor).toBe('not-allowed')

        pressKey(thumb, 'ArrowRight')
        await el.updateComplete
        expect(el.value).toBe(30)
    })

    describe('Keyboard navigation, RTL, Vertical, Focus & ARIA', () => {
        it('supports ArrowRight/Left/Up/Down, PageUp/PageDown, Home/End on thumb and ignores unknown keys', async () => {
            const el = await fixture<MDCSlider>(html`<mdc-slider min="0" max="100" step="5" value="50"></mdc-slider>`)
            const thumb = el.shadowRoot!.querySelector('.thumb') as HTMLElement

            pressKey(thumb, 'ArrowRight')
            await el.updateComplete
            expect(el.value).toBe(55)
            expect(thumb.getAttribute('aria-valuenow')).toBe('55')

            pressKey(thumb, 'ArrowLeft')
            await el.updateComplete
            expect(el.value).toBe(50)

            pressKey(thumb, 'ArrowUp')
            await el.updateComplete
            expect(el.value).toBe(55)

            pressKey(thumb, 'ArrowDown')
            await el.updateComplete
            expect(el.value).toBe(50)

            pressKey(thumb, 'PageUp')
            await el.updateComplete
            expect(el.value).toBe(60)

            pressKey(thumb, 'PageDown')
            await el.updateComplete
            expect(el.value).toBe(50)

            pressKey(thumb, 'Home')
            await el.updateComplete
            expect(el.value).toBe(0)

            pressKey(thumb, 'End')
            await el.updateComplete
            expect(el.value).toBe(100)

            const enterEvt = pressKey(thumb, 'Enter')
            expect(enterEvt.defaultPrevented).toBe(false)
            expect(el.value).toBe(100)

            // Focus out clears focusedThumb
            thumb.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
            thumb.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
            expect(el.focusedThumb).toBeNull()
        })

        it('reverses horizontal keyboard direction in RTL and vertical reversed mode', async () => {
            const rtl = await fixture<MDCSlider>(
                html`<mdc-slider style="direction: rtl" min="0" max="100" step="5" value="50"></mdc-slider>`,
            )
            const rtlThumb = rtl.shadowRoot!.querySelector('.thumb') as HTMLElement

            pressKey(rtlThumb, 'ArrowLeft')
            await rtl.updateComplete
            expect(rtl.value).toBe(55)

            pressKey(rtlThumb, 'ArrowRight')
            await rtl.updateComplete
            expect(rtl.value).toBe(50)

            pressKey(rtlThumb, 'PageUp')
            await rtl.updateComplete
            expect(rtl.value).toBe(40)

            const vertRev = await fixture<MDCSlider>(
                html`<mdc-slider direction="vertical" reversed min="0" max="100" step="5" value="50"></mdc-slider>`,
            )
            const vertThumb = vertRev.shadowRoot!.querySelector('.thumb') as HTMLElement
            pressKey(vertThumb, 'ArrowUp')
            await vertRev.updateComplete
            expect(vertRev.value).toBe(45)

            pressKey(vertThumb, 'ArrowDown')
            await vertRev.updateComplete
            expect(vertRev.value).toBe(50)
        })

        it('exposes role="slider", aria-orientation, aria-valuemin/max/now, and tabindex=-1 when disabled', async () => {
            const el = await fixture<MDCSlider>(html`
                <mdc-slider direction="vertical" min="10" max="90" value="40" aria-label="Volume"></mdc-slider>
            `)
            const thumb = el.shadowRoot!.querySelector('.thumb') as HTMLElement
            expect(thumb.getAttribute('role')).toBe('slider')
            expect(thumb.getAttribute('aria-orientation')).toBe('vertical')
            expect(thumb.getAttribute('aria-valuemin')).toBe('10')
            expect(thumb.getAttribute('aria-valuemax')).toBe('90')
            expect(thumb.getAttribute('aria-valuenow')).toBe('40')
            expect(thumb.getAttribute('tabindex')).toBe('0')

            el.disabled = true
            await el.updateComplete
            expect(thumb.getAttribute('tabindex')).toBe('-1')
            expect(thumb.getAttribute('aria-disabled')).toBe('true')
        })
    })

    describe('Form integration via createFormFixture', () => {
        it('submits FormData and resets standard and range sliders', async () => {
            const singleForm = await createFormFixture<MDCSlider>(html`
                <form>
                    <mdc-slider name="brightness" min="0" max="100" step="5" value="35"></mdc-slider>
                </form>
            `)

            expect(singleForm.getFormData().get('brightness')).toBe('35')
            const singleThumb = singleForm.element.shadowRoot!.querySelector<HTMLElement>('.thumb')!
            pressKey(singleThumb, 'ArrowRight')
            await singleForm.element.updateComplete
            expect(singleForm.element.value).toBe(40)
            expect(singleForm.getFormData().get('brightness')).toBe('40')
            expect(await singleForm.submit()).toBe(true)

            await singleForm.reset()
            expect(singleForm.element.value).toBe(35)
            expect(singleForm.getFormData().get('brightness')).toBe('35')

            // Disabled slider is omitted from FormData
            singleForm.element.disabled = true
            await singleForm.element.updateComplete
            expect(singleForm.getFormData().get('brightness')).toBeNull()

            // Range slider FormData with name-start / name-end and reset
            const rangeForm = await createFormFixture<MDCSlider>(html`
                <form>
                    <mdc-slider
                        type="range"
                        name-start="price_min"
                        name-end="price_max"
                        min="0"
                        max="100"
                        step="5"
                        value-start="20"
                        value-end="80"
                    ></mdc-slider>
                </form>
            `)
            expect(rangeForm.getFormData().get('price_min')).toBe('20')
            expect(rangeForm.getFormData().get('price_max')).toBe('80')

            rangeForm.element.values = [30, 70]
            await rangeForm.element.updateComplete
            expect(rangeForm.getFormData().get('price_min')).toBe('30')
            expect(rangeForm.getFormData().get('price_max')).toBe('70')

            await rangeForm.reset()
            expect(rangeForm.element.values).toEqual([20, 80])
            expect(rangeForm.getFormData().get('price_min')).toBe('20')
            expect(rangeForm.getFormData().get('price_max')).toBe('80')
        })
    })
})
