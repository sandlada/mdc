// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveControllerHost } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OverlayCssAnimationController } from './index'

const createMockHost = (): ReactiveControllerHost & HTMLElement => {
    const el = document.createElement('div') as unknown as ReactiveControllerHost & HTMLElement
    el.addController = vi.fn()
    el.removeController = vi.fn()
    el.requestUpdate = vi.fn()
    Object.defineProperty(el, 'updateComplete', { value: Promise.resolve(true), configurable: true })
    return el
}

describe('OverlayCssAnimationController', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.useRealTimers()
        vi.restoreAllMocks()
    })

    it('awaits subtree getAnimations() and resolves early on notifyAnimationEnd()', async () => {
        const host = createMockHost()
        const surface = document.createElement('div')
        document.body.append(host, surface)

        const animGate = Promise.withResolvers<void>()
        surface.getAnimations = vi.fn(() => [{ finished: animGate.promise } as unknown as Animation])

        const ctrl = new OverlayCssAnimationController(host, {
            getSurfaceElement: () => surface,
            getTimeoutMs: () => 5000,
        })

        let settled = false
        const running = ctrl.animate('open').then(() => { settled = true })
        await Promise.resolve()
        expect(settled).toBe(false)

        ctrl.notifyAnimationEnd()
        await running
        expect(settled).toBe(true)
    })

    it('resolves when getTimeoutMs expires if animation never finishes', async () => {
        vi.useFakeTimers()
        const host = createMockHost()
        const surface = document.createElement('div')
        document.body.append(host, surface)

        const never = new Promise<void>(() => {})
        surface.getAnimations = vi.fn(() => [{ finished: never } as unknown as Animation])

        const ctrl = new OverlayCssAnimationController(host, {
            getSurfaceElement: () => surface,
            getTimeoutMs: (mode) => (mode === 'open' ? 200 : 100),
        })

        let settled = false
        const running = ctrl.animate('close').then(() => { settled = true })
        await vi.advanceTimersByTimeAsync(99)
        expect(settled).toBe(false)

        await vi.advanceTimersByTimeAsync(1)
        await running
        expect(settled).toBe(true)
    })

    it('skips waiting when quick or isReducedMotion is true', async () => {
        const host = createMockHost()
        const surface = document.createElement('div')
        const getAnimations = vi.fn(() => [{ finished: new Promise<void>(() => {}) } as unknown as Animation])
        surface.getAnimations = getAnimations
        document.body.append(host, surface)

        let quick = true
        let reduced = false
        const ctrl = new OverlayCssAnimationController(host, {
            getSurfaceElement: () => surface,
            quick: () => quick,
            isReducedMotion: () => reduced,
        })

        await ctrl.animate('open')
        expect(getAnimations).not.toHaveBeenCalled()

        quick = false
        reduced = true
        await ctrl.animate('open')
        expect(getAnimations).not.toHaveBeenCalled()

        reduced = false
        surface.getAnimations = vi.fn(() => [])
        await ctrl.animate('open')
        expect(surface.getAnimations).toHaveBeenCalledWith({ subtree: true })
    })

    it('handles null surface, matchMedia reduced-motion, rejected animations, and hostDisconnected()', async () => {
        const host = createMockHost()
        let surface: HTMLElement | null = null
        document.body.append(host)

        vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))
        const ctrl = new OverlayCssAnimationController(host, {
            getSurfaceElement: () => surface,
            getTimeoutMs     : () => 0,
        })
        expect(ctrl.shouldAnimate()).toBe(false)
        await ctrl.animate('open')

        vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })))
        expect(ctrl.shouldAnimate()).toBe(true)
        // Null surface returns early
        await ctrl.animate('open')

        // Rejected animation.finished is caught and resolves cleanly; hostDisconnected calls stop()
        surface = document.createElement('div')
        document.body.append(surface)
        Object.defineProperty(surface, 'getAnimations', {
            configurable: true,
            value       : () => [{ finished: Promise.reject(new Error('aborted')) }],
        })
        await expect(ctrl.animate('close')).resolves.toBeUndefined()

        const never = new Promise<void>(() => {})
        Object.defineProperty(surface, 'getAnimations', {
            configurable: true,
            value       : () => [{ finished: never }],
        })
        const pending = ctrl.animate('open')
        ctrl.hostDisconnected()
        await pending
        vi.unstubAllGlobals()
    })
})
