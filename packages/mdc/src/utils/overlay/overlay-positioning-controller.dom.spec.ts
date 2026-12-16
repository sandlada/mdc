// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { computePosition } from '@floating-ui/dom'
import type { ReactiveControllerHost } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OverlayPlacements, OverlayPositioningController } from './index'

vi.mock(import('@floating-ui/dom'), async (importOriginal) => {
    const actual = await importOriginal()
    return { ...actual, computePosition: vi.fn(actual.computePosition) }
})

const createMockHost = (): ReactiveControllerHost & HTMLElement => {
    const el = document.createElement('div') as unknown as ReactiveControllerHost & HTMLElement
    el.addController = vi.fn()
    el.removeController = vi.fn()
    el.requestUpdate = vi.fn()
    Object.defineProperty(el, 'updateComplete', { value: Promise.resolve(true), configurable: true })
    return el
}

describe('OverlayPositioningController', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.clearAllMocks()
    })

    it('positions against element or virtual point, updates arrow, and notifies resolved placement', async () => {
        const host = createMockHost()
        const anchor = document.createElement('button')
        const surface = document.createElement('div')
        const arrow = document.createElement('div')
        surface.append(arrow)
        document.body.append(host, anchor, surface)

        const onResolvedPlacementChange = vi.fn()
        vi.mocked(computePosition).mockResolvedValueOnce({
            x: 120.4,
            y: 44.6,
            placement: OverlayPlacements.TopStart,
            strategy: 'fixed',
            middlewareData: { arrow: { x: 18.2, y: undefined, centerOffset: 0 } },
        })

        const ctrl = new OverlayPositioningController(host, {
            getSurfaceElement: () => surface,
            getAnchorElement: () => anchor,
            arrow: () => arrow,
            arrowOffset: -6,
            placement: OverlayPlacements.BottomStart,
            offset: { mainAxis: 10, crossAxis: 4 },
            flip: { mainAxis: true, crossAxis: false },
            shift: { padding: 12 },
            resetLayoutStyles: true,
            onResolvedPlacementChange,
        })

        await ctrl.update()
        expect(surface.style.left).toBe('120px')
        expect(surface.style.top).toBe('45px')
        expect(surface.style.transform).toBe('none')
        expect(surface.style.margin).toBe('0px')
        expect(surface.dataset['placement']).toBe(OverlayPlacements.TopStart)
        expect(arrow.style.left).toBe('18px')
        expect(arrow.style.bottom).toBe('-6px')
        expect(onResolvedPlacementChange).toHaveBeenCalledWith(OverlayPlacements.TopStart)

        // Virtual point mode
        vi.mocked(computePosition).mockResolvedValueOnce({
            x: 200,
            y: 300,
            placement: OverlayPlacements.RightStart,
            strategy: 'fixed',
            middlewareData: {},
        })
        ctrl.setVirtualPoint(200, 300)
        await ctrl.update()
        const virtualRef = vi.mocked(computePosition).mock.calls[1][0]
        expect(virtualRef.getBoundingClientRect().x).toBe(200)
        expect(virtualRef.getBoundingClientRect().y).toBe(300)

        ctrl.clearVirtualPoint()
        ctrl.stop()
        expect(surface.style.left).toBe('')
        expect(surface.style.transform).toBe('')
    })

    it('mirrors placement in RTL when mirrorForRtl is enabled', async () => {
        const host = createMockHost()
        host.setAttribute('dir', 'rtl')
        const anchor = document.createElement('button')
        const surface = document.createElement('div')
        document.body.append(host, anchor, surface)

        vi.mocked(computePosition).mockResolvedValueOnce({
            x: 10,
            y: 20,
            placement: OverlayPlacements.LeftStart,
            strategy: 'fixed',
            middlewareData: {},
        })

        const ctrl = new OverlayPositioningController(host, {
            getSurfaceElement: () => surface,
            getAnchorElement: () => anchor,
            placement: OverlayPlacements.RightStart,
            mirrorForRtl: true,
        })

        await ctrl.update()
        expect(vi.mocked(computePosition).mock.calls[0][2]?.placement).toBe(OverlayPlacements.LeftStart)
    })

    it('anchors to right/bottom viewport edges when anchorToViewportEdges is true and preserves styles when preserveStylesOnStop is true', async () => {
        const host = createMockHost()
        const anchor = document.createElement('button')
        const surface = document.createElement('div')
        surface.getBoundingClientRect = () => ({ width: 100, height: 50 } as DOMRect)
        document.body.append(host, anchor, surface)

        vi.stubGlobal('innerWidth', 1000)
        vi.stubGlobal('innerHeight', 800)

        vi.mocked(computePosition).mockResolvedValueOnce({
            x: 300,
            y: 250,
            placement: OverlayPlacements.LeftEnd,
            strategy: 'fixed',
            middlewareData: {},
        })

        const ctrl = new OverlayPositioningController(host, {
            getSurfaceElement: () => surface,
            getAnchorElement: () => anchor,
            placement: OverlayPlacements.LeftEnd,
            anchorToViewportEdges: true,
            preserveStylesOnStop: true,
        })

        ctrl.start()
        await ctrl.update()
        // right = 1000 - 300 - 100 = 600, bottom = 800 - 250 - 50 = 500
        expect(surface.style.right).toBe('600px')
        expect(surface.style.left).toBe('')
        expect(surface.style.bottom).toBe('500px')
        expect(surface.style.top).toBe('')

        ctrl.stop()
        expect(surface.style.right).toBe('600px')
        expect(surface.style.bottom).toBe('500px')
        vi.unstubAllGlobals()
    })

    it('handles missing surface/anchor, hostUpdated surface swap, RTL variants, numeric/disabled shift/flip, and horizontal arrow', async () => {
        const host = createMockHost()
        const anchor = document.createElement('button')
        let surface: HTMLElement | null = document.createElement('div')
        const arrow = document.createElement('div')
        document.body.append(host, anchor, surface)

        vi.mocked(computePosition).mockResolvedValue({
            x: 40,
            y: 60,
            placement: OverlayPlacements.Right,
            strategy: 'absolute',
            middlewareData: { arrow: { x: undefined, y: 12.6, centerOffset: 0 } },
        })

        let mirrorFn = false
        const ctrl = new OverlayPositioningController(host, {
            getSurfaceElement: () => surface,
            getAnchorElement : () => anchor,
            arrow            : () => arrow,
            placement        : () => OverlayPlacements.RightStart,
            strategy         : 'absolute',
            offset           : () => 4,
            flip             : false,
            shift            : 16,
            mirrorForRtl     : () => mirrorFn,
            autoUpdate       : false,
            anchorToViewportEdges: true,
        })

        ctrl.start()
        expect(ctrl.isTracking()).toBe(false)
        await ctrl.update()
        expect(arrow.style.top).toBe('13px')
        expect(arrow.style.left).toBe('-5px')
        expect(arrow.style.right).toBe('')
        expect(surface.style.left).toBe('40px')
        expect(surface.style.top).toBe('60px')

        // Swap surface while active -> hostUpdated triggers update()
        const nextSurface = document.createElement('div')
        document.body.append(nextSurface)
        surface = nextSurface
        ctrl.hostUpdated()
        await vi.waitFor(() => expect(nextSurface.style.left).toBe('40px'))

        // Missing surface during active update() stops controller
        surface = null
        await ctrl.update()
        expect(nextSurface.style.left).toBe('')

        // start() with missing surface returns cleanly
        ctrl.start()
        ctrl.hostDisconnected()

        // RTL detection paths: dir="ltr", documentElement.dir="rtl", isRtl callback
        host.setAttribute('dir', 'ltr')
        const surface2 = document.createElement('div')
        document.body.append(surface2)
        const ctrlLtr = new OverlayPositioningController(host, {
            getSurfaceElement: () => surface2,
            getAnchorElement : () => anchor,
            placement        : OverlayPlacements.RightStart,
            mirrorForRtl     : true,
            shift            : false,
        })
        await ctrlLtr.update()
        expect(vi.mocked(computePosition).mock.lastCall?.[2]?.placement).toBe(OverlayPlacements.RightStart)

        host.removeAttribute('dir')
        host.style.direction = 'rtl'
        await ctrlLtr.update()
        expect(vi.mocked(computePosition).mock.lastCall?.[2]?.placement).toBe(OverlayPlacements.LeftStart)
        host.style.direction = ''

        host.remove()
        document.documentElement.dir = 'rtl'
        await ctrlLtr.update()
        expect(vi.mocked(computePosition).mock.lastCall?.[2]?.placement).toBe(OverlayPlacements.LeftStart)
        document.documentElement.dir = ''

        const ctrlIsRtl = new OverlayPositioningController(host, {
            getSurfaceElement: () => surface2,
            getAnchorElement : () => anchor,
            placement        : OverlayPlacements.RightStart,
            mirrorForRtl     : true,
            isRtl            : () => true,
        })
        await ctrlIsRtl.update()
        expect(vi.mocked(computePosition).mock.lastCall?.[2]?.placement).toBe(OverlayPlacements.LeftStart)
    })
})
