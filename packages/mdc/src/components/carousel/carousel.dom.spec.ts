// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fixture, nextFrame, oneEvent } from '../../utils/testing/fixture'
import './carousel'
import './carousel-item'
import type { Carousel } from './carousel'

describe('mdc-carousel (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.restoreAllMocks()
    })

    it('sets region role, carousel roledescription, aria-label, and tabindex="0" on host', async () => {
        const el = await fixture<Carousel>(html`
            <mdc-carousel>
                <mdc-carousel-item label="Slide 1"></mdc-carousel-item>
                <mdc-carousel-item label="Slide 2"></mdc-carousel-item>
            </mdc-carousel>
        `)
        await el.updateComplete

        expect(el.getAttribute('role')).toBe('region')
        expect(el.getAttribute('aria-roledescription')).toBe('carousel')
        expect(el.getAttribute('aria-label')).toBe('Carousel')
        expect(el.getAttribute('tabindex')).toBe('0')
    })

    it('navigates items via ArrowRight / ArrowLeft / Home / End and scrollToItem()', async () => {
        vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
            matches: query.includes('prefers-reduced-motion'),
            media: query,
            onchange: null,
            addListener: () => {},
            removeListener: () => {},
            addEventListener: () => {},
            removeEventListener: () => {},
            dispatchEvent: () => false,
        }))

        const el = await fixture<Carousel>(html`
            <mdc-carousel>
                <mdc-carousel-item label="One"></mdc-carousel-item>
                <mdc-carousel-item label="Two"></mdc-carousel-item>
                <mdc-carousel-item label="Three"></mdc-carousel-item>
            </mdc-carousel>
        `)
        Object.defineProperty(el, 'clientWidth', { value: 600, configurable: true })
        el.getBoundingClientRect = () => ({ width: 600, height: 200, top: 0, left: 0, right: 600, bottom: 200, x: 0, y: 0, toJSON: () => {} })
        await nextFrame()
        await el.updateComplete
        ;(el as unknown as { recomputeStrategy: () => void }).recomputeStrategy()

        const items = el.querySelectorAll('mdc-carousel-item')
        expect(items.length).toBe(3)

        const changePromise = oneEvent<CustomEvent>(el, 'carousel-active-change')
        el.scrollToItem(1)
        const evt = await changePromise
        expect(evt.detail.index).toBe(1)
        expect(el.activeIndex).toBe(1)

        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        expect(el.activeIndex).toBe(2)

        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
        expect(el.activeIndex).toBe(0)

        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
        expect(el.activeIndex).toBe(2)

        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
        expect(el.activeIndex).toBe(1)
    })
})
