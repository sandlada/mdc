// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { simulatePointerDrag } from '../../utils/testing/fixture'
import './spatial-panel'
import type { MDCSpatialPanel } from './spatial-panel'
import {
    SpatialPanelMoveEvent,
    SpatialPanelResizeEvent,
    SpatialPanelXrChangeEvent,
    type IXRSessionLike,
    type IXRSystemLike,
} from './spatial-panel.interface'

class FakeXRSession extends EventTarget implements IXRSessionLike {
    public readonly domOverlayState: { readonly type: 'screen' | 'floating' | 'head-locked' } | null

    public constructor(type: 'screen' | 'floating' | 'head-locked' | null = 'floating') {
        super()
        this.domOverlayState = type ? { type } : null
    }

    public async end(): Promise<void> {
        this.dispatchEvent(new Event('end'))
    }
}

describe('mdc-spatial-panel (DOM)', () => {
    const elements: HTMLElement[] = []
    const originalXrDescriptor = Object.getOwnPropertyDescriptor(Navigator.prototype, 'xr')

    afterEach(() => {
        for (const el of elements) {
            el.remove()
        }
        elements.length = 0
        if (originalXrDescriptor) {
            Object.defineProperty(Navigator.prototype, 'xr', originalXrDescriptor)
        } else {
            delete (navigator as { xr?: unknown }).xr
        }
    })

    function setNavigatorXr(xr: IXRSystemLike | undefined): void {
        Object.defineProperty(navigator, 'xr', {
            configurable: true,
            value: xr,
        })
    }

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

    it('probes navigator.xr support for immersive-ar, immersive-vr fallback, and error states', async () => {
        setNavigatorXr(undefined)
        const noXrPanel = await mountPanel()
        await Promise.resolve()
        expect(noXrPanel.xrSupported).toBe(false)

        setNavigatorXr({
            isSessionSupported: vi.fn(async (mode) => mode === 'immersive-ar'),
        })
        const arPanel = await mountPanel()
        await Promise.resolve()
        expect(arPanel.xrSupported).toBe(true)

        setNavigatorXr({
            isSessionSupported: vi.fn(async (mode) => mode === 'immersive-vr'),
        })
        const vrPanel = await mountPanel()
        await Promise.resolve()
        await Promise.resolve()
        expect(vrPanel.xrSupported).toBe(true)

        setNavigatorXr({
            isSessionSupported: vi.fn(async () => {
                throw new Error('XR blocked')
            }),
        })
        const errPanel = await mountPanel()
        await Promise.resolve()
        expect(errPanel.xrSupported).toBe(false)
    })

    it('ignores re-attaching the same session, switches sessions cleanly, and handles null domOverlayState', async () => {
        const panel = await mountPanel()
        panel.elevation = 1
        await panel.updateComplete

        const sessionA = new FakeXRSession(null)
        const sessionB = new FakeXRSession('screen')
        const xrListener = vi.fn()
        panel.addEventListener(SpatialPanelXrChangeEvent, xrListener)

        panel.attachSession(sessionA)
        await panel.updateComplete
        expect(panel.session).toBe(sessionA)
        expect(panel.xrActive).toBe(true)
        expect(panel.domOverlayType).toBeNull()
        expect(panel.style.getPropertyValue('--mdc-elevation-level')).toBe('3')
        expect(xrListener).toHaveBeenCalledTimes(1)

        // Same session is a no-op
        panel.attachSession(sessionA)
        expect(xrListener).toHaveBeenCalledTimes(1)

        // Switch to another session; old session end event should no longer clear panel
        panel.attachSession(sessionB)
        await panel.updateComplete
        expect(panel.session).toBe(sessionB)
        expect(panel.domOverlayType).toBe('screen')
        expect(xrListener).toHaveBeenCalledTimes(2)

        await sessionA.end()
        expect(panel.xrActive).toBe(true)

        panel.attachSession(null)
        await panel.updateComplete
        expect(panel.xrActive).toBe(false)
        expect(panel.style.getPropertyValue('--mdc-elevation-level')).toBe('1')
    })

    it('supports pointer drag move, ignores non-primary button and mismatched pointerIds, and resets position', async () => {
        const panel = await mountPanel()
        panel.movable = true
        await panel.updateComplete

        const handle = panel.shadowRoot?.querySelector('.drag-handle') as HTMLButtonElement
        const moveListener = vi.fn()
        panel.addEventListener(SpatialPanelMoveEvent, moveListener)

        // Right-click ignored
        handle.dispatchEvent(new PointerEvent('pointerdown', { button: 2, pointerId: 1, bubbles: true }))
        expect(panel.hasAttribute('dragging')).toBe(false)

        // Primary pointer drag starts
        handle.dispatchEvent(new PointerEvent('pointerdown', {
            button: 0,
            pointerId: 5,
            clientX: 10,
            clientY: 20,
            bubbles: true,
        }))
        expect(panel.hasAttribute('dragging')).toBe(true)

        // Different pointerId move/up are ignored
        window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 99, clientX: 500, clientY: 500 }))
        window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 99 }))
        expect(panel.x).toBe(0)
        expect(panel.hasAttribute('dragging')).toBe(true)

        // Matching pointerId moves and completes
        window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 5, clientX: 40, clientY: 65 }))
        await panel.updateComplete
        expect(panel.x).toBe(30)
        expect(panel.y).toBe(45)
        expect(moveListener).toHaveBeenCalledTimes(1)

        window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 5 }))
        expect(panel.hasAttribute('dragging')).toBe(false)

        // Subsequent move after pointerup does nothing
        window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 5, clientX: 100, clientY: 100 }))
        expect(panel.x).toBe(30)

        panel.resetPosition()
        await panel.updateComplete
        expect(panel.x).toBe(0)
        expect(panel.y).toBe(0)
        expect(panel.style.transform).toBe('')
    })

    it('supports keyboard ArrowLeft and ArrowUp nudging and ignores non-arrow keys', async () => {
        const panel = await mountPanel()
        panel.movable = true
        panel.x = 40
        panel.y = 40
        await panel.updateComplete

        const handle = panel.shadowRoot?.querySelector('.drag-handle') as HTMLButtonElement
        handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        expect(panel.x).toBe(40)

        handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
        handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, bubbles: true }))
        await panel.updateComplete

        expect(panel.x).toBe(32)
        expect(panel.y).toBe(16)
    })

    it('supports resizing from se, ne, sw, and nw corners with clamping and pointercancel cleanup', async () => {
        const panel = await mountPanel()
        panel.resizable = true
        panel.width = 400
        panel.height = 300
        panel.minWidth = 200
        panel.maxWidth = 600
        panel.minHeight = 150
        panel.maxHeight = 500
        await panel.updateComplete

        const resizeListener = vi.fn()
        const moveListener = vi.fn()
        panel.addEventListener(SpatialPanelResizeEvent, resizeListener)
        panel.addEventListener(SpatialPanelMoveEvent, moveListener)

        // SE resize with clamping to maxWidth / minHeight
        const seHandle = panel.shadowRoot?.querySelector('.resize-se') as HTMLButtonElement
        seHandle.dispatchEvent(new PointerEvent('pointerdown', { button: 2, pointerId: 1, bubbles: true }))
        expect(panel.hasAttribute('resizing')).toBe(false)

        seHandle.dispatchEvent(new PointerEvent('pointerdown', {
            button: 0,
            pointerId: 1,
            clientX: 400,
            clientY: 300,
            bubbles: true,
        }))
        expect(panel.hasAttribute('resizing')).toBe(true)

        // Mismatched pointerId ignored
        window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 2, clientX: 900, clientY: 900 }))
        window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2 }))
        expect(panel.width).toBe(400)

        window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 900, clientY: 50 }))
        await panel.updateComplete
        expect(panel.width).toBe(600)
        expect(panel.height).toBe(150)
        expect(panel.style.width).toBe('600px')
        expect(panel.style.height).toBe('150px')
        expect(resizeListener).toHaveBeenCalled()

        window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }))
        expect(panel.hasAttribute('resizing')).toBe(false)

        // NW resize shifts x and y as well as width and height
        panel.x = 100
        panel.y = 100
        panel.width = 400
        panel.height = 300
        await panel.updateComplete

        const nwHandle = panel.shadowRoot?.querySelector('.resize-nw') as HTMLButtonElement
        simulatePointerDrag(nwHandle, {
            from: { x: 100, y: 100 },
            to: { x: 60, y: 80 },
            steps: 1,
            pointerId: 3,
            cancel: true,
        })
        await panel.updateComplete
        expect(panel.width).toBe(440)
        expect(panel.height).toBe(320)
        expect(panel.x).toBe(60)
        expect(panel.y).toBe(80)
        expect(panel.hasAttribute('resizing')).toBe(false)
        expect(moveListener).toHaveBeenCalled()

        // NE and SW corners
        const neHandle = panel.shadowRoot?.querySelector('.resize-ne') as HTMLButtonElement
        simulatePointerDrag(neHandle, {
            from: { x: 500, y: 80 },
            to: { x: 520, y: 100 },
            steps: 1,
            pointerId: 4,
        })
        expect(panel.width).toBe(460)
        expect(panel.height).toBe(300)

        const swHandle = panel.shadowRoot?.querySelector('.resize-sw') as HTMLButtonElement
        simulatePointerDrag(swHandle, {
            from: { x: 60, y: 400 },
            to: { x: 40, y: 410 },
            steps: 1,
            pointerId: 5,
        })
        expect(panel.width).toBe(480)
        expect(panel.height).toBe(310)
    })

    it('cleans up active drag, resize, and XR session listeners on disconnect and reveals all orbiter slots', async () => {
        const panel = await mountPanel(`
            <div slot="orbiter-top">Top</div>
            <div slot="orbiter-start">Start</div>
            <div slot="orbiter-end">End</div>
        `)
        panel.movable = true
        panel.resizable = true
        const session = new FakeXRSession('head-locked')
        panel.attachSession(session)
        await panel.updateComplete

        expect(panel.shadowRoot?.querySelector('.orbiter-top')?.hasAttribute('hidden')).toBe(false)
        expect(panel.shadowRoot?.querySelector('.orbiter-start')?.hasAttribute('hidden')).toBe(false)
        expect(panel.shadowRoot?.querySelector('.orbiter-end')?.hasAttribute('hidden')).toBe(false)

        const dragHandle = panel.shadowRoot?.querySelector('.drag-handle') as HTMLButtonElement
        dragHandle.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 7, clientX: 0, clientY: 0, bubbles: true }))
        const seHandle = panel.shadowRoot?.querySelector('.resize-se') as HTMLButtonElement
        seHandle.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 8, clientX: 0, clientY: 0, bubbles: true }))

        panel.remove()
        expect(panel.hasAttribute('dragging')).toBe(false)
        expect(panel.hasAttribute('resizing')).toBe(false)

        // Ending session after disconnect should not throw or re-trigger
        await session.end()
    })
})
