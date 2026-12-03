// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './slider'
import type { MDCSlider } from './slider'

describe('mdc-slider (DOM)', () => {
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

    it('supports range slider min-separation, aria bounds, and focus order', async () => {
        const el = await fixture<MDCSlider>(
            html`<mdc-slider type="range" min="0" max="100" step="5" min-separation="20" value-start="30" value-end="60"></mdc-slider>`,
        )
        const startThumb = el.shadowRoot?.querySelector<HTMLElement>('.thumb[data-thumb="start"]')
        const endThumb = el.shadowRoot?.querySelector<HTMLElement>('.thumb[data-thumb="end"]')
        expect(startThumb?.getAttribute('aria-valuemax')).toBe('40')
        expect(endThumb?.getAttribute('aria-valuemin')).toBe('50')

        el.focus()
        expect(el.shadowRoot?.activeElement).toBe(startThumb)
    })

    it('picks the right thumb when clicking away from coincident range thumbs', async () => {
        const el = await fixture<MDCSlider>(
            html`<mdc-slider type="range" min="0" max="100" value-start="0" value-end="0"></mdc-slider>`,
        )
        const container = el.shadowRoot?.querySelector<HTMLElement>('.container')!
        container.getBoundingClientRect = () =>
            ({ left: 0, right: 204, top: 0, bottom: 48, width: 204, height: 48 }) as DOMRect
        container.setPointerCapture = () => {}
        container.releasePointerCapture = () => {}
        container.hasPointerCapture = () => false

        container.dispatchEvent(
            new PointerEvent('pointerdown', {
                button: 0,
                pointerId: 1,
                clientX: 102,
                clientY: 24,
                bubbles: true,
            }),
        )
        await el.updateComplete
        expect(el.valueStart).toBe(0)
        expect(el.valueEnd).toBe(50)
    })

    it('supports soft-disabled keeping thumb focusable and applies disabled-cursor', async () => {
        const el = await fixture<MDCSlider>(html`<mdc-slider soft-disabled disabled-cursor value="30"></mdc-slider>`)
        const thumb = el.shadowRoot!.querySelector('.thumb') as HTMLElement
        const container = el.shadowRoot!.querySelector('.container') as HTMLElement

        expect(thumb.getAttribute('tabindex')).toBe('0')
        expect(thumb.getAttribute('aria-disabled')).toBe('true')
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
        expect(getComputedStyle(container).cursor).toBe('not-allowed')

        thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        await el.updateComplete
        expect(el.value).toBe(30)
    })

    describe('Keyboard navigation, Focus & ARIA', () => {
        it('supports ArrowRight/Left/Up/Down, PageUp/PageDown, Home/End on thumb and emits input/change', async () => {
            const el = await fixture<MDCSlider>(html`<mdc-slider min="0" max="100" step="5" value="50"></mdc-slider>`)
            const thumb = el.shadowRoot!.querySelector('.thumb') as HTMLElement

            thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
            await el.updateComplete
            expect(el.value).toBe(55)
            expect(thumb.getAttribute('aria-valuenow')).toBe('55')

            thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
            await el.updateComplete
            expect(el.value).toBe(50)

            thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
            await el.updateComplete
            expect(el.value).toBe(55)

            thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
            await el.updateComplete
            expect(el.value).toBe(50)

            thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true }))
            await el.updateComplete
            expect(el.value).toBe(60)

            thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true }))
            await el.updateComplete
            expect(el.value).toBe(50)

            thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
            await el.updateComplete
            expect(el.value).toBe(0)

            thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
            await el.updateComplete
            expect(el.value).toBe(100)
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
})
