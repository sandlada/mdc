/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { describe, expect, it, vi } from 'vitest'
import {
    AdaptiveInfoController,
    observeAdaptiveInfo,
    readViewportAdaptiveInfo,
} from './adaptive-info-controller'
import {
    AdaptiveBreakpointSource,
    WindowHeightSizeClass,
    WindowWidthSizeClass,
} from './window-size-class'

class FakeControllerHost implements ReactiveControllerHost {
    public readonly controllers: ReactiveController[] = []
    public updateRequests = 0
    public updateComplete = Promise.resolve(true)

    public addController(controller: ReactiveController): void {
        this.controllers.push(controller)
    }

    public removeController(controller: ReactiveController): void {
        const idx = this.controllers.indexOf(controller)
        if (idx >= 0) this.controllers.splice(idx, 1)
    }

    public requestUpdate(): void {
        this.updateRequests++
    }
}

describe('AdaptiveInfoController and observeAdaptiveInfo (node SSR)', () => {
    it('returns zeroed Compact adaptive info when window is undefined', () => {
        const info = readViewportAdaptiveInfo(undefined)
        expect(info.windowSizeClass.width).toBe(0)
        expect(info.windowSizeClass.height).toBe(0)
        expect(info.windowSizeClass.widthSizeClass).toBe(WindowWidthSizeClass.Compact)
        expect(info.windowSizeClass.heightSizeClass).toBe(WindowHeightSizeClass.Compact)
        expect(info.posture.isTabletop).toBe(false)
        expect(info.posture.hingeList).toEqual([])
    })

    it('emits initial snapshot once and returns noop cleanup when window is undefined', () => {
        const cb = vi.fn()
        const stop = observeAdaptiveInfo({ source: AdaptiveBreakpointSource.Viewport }, cb)
        expect(cb).toHaveBeenCalledTimes(1)
        expect(cb.mock.calls[0][1]).toBeUndefined()
        expect(() => stop()).not.toThrow()
    })

    it('defaults non-Element host to Viewport source and exposes getters', () => {
        const host = new FakeControllerHost()
        const onChange = vi.fn()
        const controller = new AdaptiveInfoController(host, { onChange })

        expect(controller.source).toBe(AdaptiveBreakpointSource.Viewport)
        expect(controller.info.windowSizeClass.width).toBe(0)
        expect(controller.windowSizeClass).toBe(controller.info.windowSizeClass)
        expect(controller.widthSizeClass).toBe(WindowWidthSizeClass.Compact)
        expect(controller.heightSizeClass).toBe(WindowHeightSizeClass.Compact)
        expect(controller.posture.isTabletop).toBe(false)

        // Setting same source is a no-op
        controller.source = AdaptiveBreakpointSource.Viewport
        // Setting different source while disconnected does not trigger observation yet
        controller.source = AdaptiveBreakpointSource.Container
        expect(controller.source).toBe(AdaptiveBreakpointSource.Container)
        expect(onChange).not.toHaveBeenCalled()

        controller.hostConnected()
        expect(onChange).toHaveBeenCalledTimes(1)
        expect(host.updateRequests).toBe(1)

        controller.refresh()
        expect(onChange).toHaveBeenCalledTimes(1)

        controller.hostDisconnected()
    })
})
