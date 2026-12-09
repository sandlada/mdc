// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import './spatial-panel'
import type { MDCSpatialPanel } from './spatial-panel'
import {
    SpatialPanelMoveEvent,
    SpatialPanelXrChangeEvent,
    type IXRSessionLike,
} from './spatial-panel.interface'

class FakeXRSession extends EventTarget implements IXRSessionLike {
    public readonly domOverlayState: { readonly type: 'screen' | 'floating' | 'head-locked' } | null

    public constructor(type: 'screen' | 'floating' | 'head-locked' = 'floating') {
        super()
        this.domOverlayState = { type }
    }

    public async end(): Promise<void> {
        this.dispatchEvent(new Event('end'))
    }
}

describe('mdc-spatial-panel (DOM)', () => {
    const elements: HTMLElement[] = []

    afterEach(() => {
        for (const el of elements) {
            el.remove()
        }
        elements.length = 0
    })

    async function mountPanel(htmlContent = ''): Promise<MDCSpatialPanel> {
        const panel = document.createElement('mdc-spatial-panel') as MDCSpatialPanel
        panel.innerHTML = htmlContent
        document.body.appendChild(panel)
        elements.push(panel)
        await panel.updateComplete
        return panel
    }

    it('renders default panel region and hides empty orbiter slots', async () => {
        const panel = await mountPanel('<p>Hello XR</p>')
        const region = panel.shadowRoot?.querySelector('[role="region"]')
        const bottomOrbiter = panel.shadowRoot?.querySelector('.orbiter-bottom') as HTMLElement | null

        expect(region).not.toBeNull()
        expect(bottomOrbiter?.hasAttribute('hidden')).toBe(true)
    })

    it('reveals orbiter slot when slotted content is provided', async () => {
        const panel = await mountPanel('<div slot="orbiter-bottom">Nav</div>')
        await panel.updateComplete
        const bottomOrbiter = panel.shadowRoot?.querySelector('.orbiter-bottom') as HTMLElement | null

        expect(bottomOrbiter?.hasAttribute('hidden')).toBe(false)
    })

    it('binds a real-shaped XRSession and cleans up on end', async () => {
        const panel = await mountPanel()
        const session = new FakeXRSession('floating')
        const xrListener = vi.fn()
        panel.addEventListener(SpatialPanelXrChangeEvent, xrListener)

        panel.session = session
        await panel.updateComplete

        expect(panel.xrActive).toBe(true)
        expect(panel.hasAttribute('xr-active')).toBe(true)
        expect(panel.domOverlayType).toBe('floating')
        expect(panel.getAttribute('dom-overlay-type')).toBe('floating')
        expect(xrListener).toHaveBeenCalledTimes(1)

        await session.end()
        await panel.updateComplete

        expect(panel.xrActive).toBe(false)
        expect(panel.hasAttribute('xr-active')).toBe(false)
        expect(panel.domOverlayType).toBeNull()
        expect(xrListener).toHaveBeenCalledTimes(2)
    })

    it('supports keyboard nudging when movable is enabled', async () => {
        const panel = await mountPanel()
        panel.movable = true
        await panel.updateComplete

        const handle = panel.shadowRoot?.querySelector('.drag-handle') as HTMLButtonElement | null
        expect(handle).not.toBeNull()

        const moveListener = vi.fn()
        panel.addEventListener(SpatialPanelMoveEvent, moveListener)

        handle?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        handle?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true, bubbles: true }))
        await panel.updateComplete

        expect(panel.x).toBe(8)
        expect(panel.y).toBe(24)
        expect(panel.style.transform).toContain('translate3d(8px, 24px, 0px)')
        expect(moveListener).toHaveBeenCalledTimes(2)
    })

    it('renders 4 corner resize handles only when resizable is true', async () => {
        const panel = await mountPanel()
        expect(panel.shadowRoot?.querySelectorAll('.resize-handle').length).toBe(0)

        panel.resizable = true
        await panel.updateComplete
        expect(panel.shadowRoot?.querySelectorAll('.resize-handle').length).toBe(4)
    })
})
