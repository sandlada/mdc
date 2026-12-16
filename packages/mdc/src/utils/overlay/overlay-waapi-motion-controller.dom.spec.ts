// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveControllerHost } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MotionScheme } from '../motion'
import { OverlayPlacements, OverlayWaapiMotionController } from './index'

const createMockHost = (): ReactiveControllerHost & HTMLElement =>
    Object.assign(document.createElement('div'), {
        addController   : vi.fn(),
        removeController: vi.fn(),
        requestUpdate   : vi.fn(),
        updateComplete  : Promise.resolve(true),
    })

describe('OverlayWaapiMotionController', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
    })

    it('respects quick, isReducedMotion, matchMedia, and missing surface/animate', async () => {
        const host = createMockHost()
        let surface: HTMLElement | null = null
        let quick = true
        document.body.append(host)

        const ctrl = new OverlayWaapiMotionController(host, {
            getSurfaceElement: () => surface,
            getPlacement     : () => OverlayPlacements.BottomStart,
            quick            : () => quick,
        })

        expect(ctrl.shouldAnimate()).toBe(false)
        await ctrl.animate('open')

        quick = false
        vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))
        expect(ctrl.shouldAnimate()).toBe(false)

        vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })))
        expect(ctrl.shouldAnimate()).toBe(true)
        // Null surface returns early
        await ctrl.animate('open')

        // Surface without animate() method returns early
        surface = document.createElement('div')
        Object.defineProperty(surface, 'animate', { configurable: true, value: undefined })
        await ctrl.animate('open')

        // isReducedMotion override
        const ctrlOverride = new OverlayWaapiMotionController(host, {
            getSurfaceElement: () => surface,
            getPlacement     : () => OverlayPlacements.Top,
            isReducedMotion  : () => true,
        })
        expect(ctrlOverride.shouldAnimate()).toBe(false)
    })

    it('animates open/close using resolved placement, cancels on stop/disconnect, and rethrows non-AbortError', async () => {
        const host = createMockHost()
        const surface = document.createElement('div')
        surface.dataset['placement'] = OverlayPlacements.RightStart
        document.body.append(host, surface)

        vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })))

        const cancel = vi.fn()
        let currentResolver!: { resolve: () => void; reject: (e: unknown) => void }
        const animateMock = vi.fn((_keyframes: Keyframe[]) => {
            const p = Promise.withResolvers<void>()
            currentResolver = p
            return { finished: p.promise, cancel }
        })
        Object.defineProperty(surface, 'animate', { configurable: true, value: animateMock })

        const ctrl = new OverlayWaapiMotionController(host, {
            getSurfaceElement: () => surface,
            getPlacement     : () => OverlayPlacements.BottomStart,
            motionScheme     : () => MotionScheme.Standard,
        })

        // Open animation
        const opening = ctrl.animate('open')
        expect(animateMock).toHaveBeenCalledTimes(1)
        const openKeyframes = animateMock.mock.calls[0]?.[0] ?? []
        expect(openKeyframes[0]['opacity']).toBe(0)
        expect(openKeyframes[1]['opacity']).toBe(1)
        currentResolver.resolve()
        await opening

        // Close animation using fallback getPlacement() when dataset.placement is unset
        delete surface.dataset['placement']
        const closing = ctrl.animate('close')
        const closeKeyframes = animateMock.mock.calls[1]?.[0] ?? []
        expect(closeKeyframes[0]['opacity']).toBe(1)
        expect(closeKeyframes[1]['opacity']).toBe(0)
        currentResolver.resolve()
        await closing

        // hostDisconnected cancels active animation and AbortError is swallowed
        const aborted = ctrl.animate('open')
        ctrl.hostDisconnected()
        expect(cancel).toHaveBeenCalledTimes(1)
        currentResolver.reject(new DOMException('Aborted', 'AbortError'))
        await expect(aborted).resolves.toBeUndefined()

        // Non-AbortError is rethrown
        const failed = ctrl.animate('open')
        currentResolver.reject(new Error('Unexpected WAAPI failure'))
        await expect(failed).rejects.toThrow('Unexpected WAAPI failure')
    })
})
