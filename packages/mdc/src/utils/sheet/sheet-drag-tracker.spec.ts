/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
    applyRubberBand,
    clampProgress,
    computeVelocity,
    SheetDragTracker,
} from './sheet-drag-tracker'

describe('applyRubberBand', () => {
    it('returns value unchanged when within positive limit', () => {
        const rb = applyRubberBand(100, 0.2)
        expect(rb(0)).toBe(0)
        expect(rb(50)).toBe(50)
        expect(rb(100)).toBe(100)
    })

    it('applies resistance factor beyond positive limit', () => {
        const rb = applyRubberBand(100, 0.2)
        expect(rb(150)).toBeCloseTo(110)
        expect(rb(200)).toBeCloseTo(120)
    })

    it('returns value unchanged when within negative limit', () => {
        const rb = applyRubberBand(-100, 0.2)
        expect(rb(0)).toBe(0)
        expect(rb(-50)).toBe(-50)
        expect(rb(-100)).toBe(-100)
    })

    it('applies resistance factor beyond negative limit', () => {
        const rb = applyRubberBand(-100, 0.2)
        expect(rb(-150)).toBeCloseTo(-110)
        expect(rb(-200)).toBeCloseTo(-120)
    })

    it('applies resistance for negative values when limit is 0', () => {
        const rb = applyRubberBand(0, 0.2)
        expect(rb(-50)).toBeCloseTo(-10)
        expect(rb(50)).toBe(50)
    })

    it('throws on invalid limit or factor', () => {
        expect(() => applyRubberBand(Number.NaN, 0.2)).toThrow()
        expect(() => applyRubberBand(100, -0.1)).toThrow()
        expect(() => applyRubberBand(100, Number.POSITIVE_INFINITY)).toThrow()
    })
})

describe('clampProgress', () => {
    it('normalizes and clamps value into [0, 1]', () => {
        const progress = clampProgress(200)
        expect(progress(-50)).toBe(0)
        expect(progress(0)).toBe(0)
        expect(progress(100)).toBeCloseTo(0.5)
        expect(progress(200)).toBe(1)
        expect(progress(400)).toBe(1)
    })

    it('falls back to denominator 1 when denominator is 0 or negative', () => {
        expect(clampProgress(0)(0.5)).toBeCloseTo(0.5)
        expect(clampProgress(-10)(2)).toBe(1)
    })

    it('throws when denominator is NaN or infinite', () => {
        expect(() => clampProgress(Number.NaN)).toThrow()
        expect(() => clampProgress(Number.POSITIVE_INFINITY)).toThrow()
    })
})

describe('computeVelocity', () => {
    it('computes px/ms within the velocity window', () => {
        const velocity = computeVelocity(100, 10, 120, 50, 0, 80)
        expect(velocity).toBeCloseTo(2)
    })

    it('resets velocity to 0 when elapsed time meets or exceeds window', () => {
        expect(computeVelocity(100, 10, 180, 50, 1.5, 80)).toBe(0)
        expect(computeVelocity(100, 10, 250, 50, 1.5, 80)).toBe(0)
    })

    it('preserves currentVelocity on first sample (prevTime <= 0) or zero-dt', () => {
        expect(computeVelocity(0, 0, 100, 10, 0.75, 80)).toBe(0.75)
        expect(computeVelocity(100, 10, 100, 20, 0.75, 80)).toBe(0.75)
    })
})

describe('SheetDragTracker', () => {
    let listeners: Map<string, Set<EventListener>>
    let originalWindow: typeof globalThis.window

    beforeEach(() => {
        listeners = new Map()
        originalWindow = globalThis.window
        const mockWindow = {
            addEventListener: vi.fn((type: string, fn: EventListener, options?: AddEventListenerOptions) => {
                if (options?.signal?.aborted) return
                if (!listeners.has(type)) listeners.set(type, new Set())
                listeners.get(type)!.add(fn)
                options?.signal?.addEventListener('abort', () => {
                    listeners.get(type)?.delete(fn)
                }, { once: true })
            }),
            removeEventListener: vi.fn((type: string, fn: EventListener) => {
                listeners.get(type)?.delete(fn)
            }),
        }
        vi.stubGlobal('window', mockWindow)
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        if (originalWindow !== undefined) {
            vi.stubGlobal('window', originalWindow)
        }
    })

    const dispatchWindowEvent = (type: string, event: Partial<PointerEvent>) => {
        for (const fn of listeners.get(type) ?? []) {
            fn(event as unknown as Event)
        }
    }

    const createPointerEvent = (overrides: Partial<PointerEvent> = {}): PointerEvent =>
        ({
            pointerId: 1,
            isPrimary: true,
            clientX: 0,
            clientY: 0,
            ...overrides,
        }) as unknown as PointerEvent

    it('throws on invalid axis', () => {
        expect(() => new SheetDragTracker({ axis: 'z' as 'x' })).toThrow()
    })

    it('engages only after crossing the 4px threshold along primary axis', () => {
        const onEngage = vi.fn()
        const onMove = vi.fn()
        const onEnd = vi.fn()
        const captureEl = {
            setPointerCapture: vi.fn(),
            releasePointerCapture: vi.fn(),
        } as unknown as HTMLElement

        const tracker = new SheetDragTracker({
            axis: 'y',
            captureTarget: () => captureEl,
            onEngage,
            onMove,
            onEnd,
        })

        expect(tracker.start(createPointerEvent({ clientX: 100, clientY: 100 }))).toBe(true)
        expect(tracker.isTracking).toBe(true)
        expect(tracker.isEngaged).toBe(false)

        // Move 3px: below 4px threshold -> does not engage
        dispatchWindowEvent('pointermove', createPointerEvent({ clientX: 100, clientY: 103 }))
        expect(tracker.isEngaged).toBe(false)
        expect(onEngage).not.toHaveBeenCalled()
        expect(onMove).not.toHaveBeenCalled()

        // Move 5px: crosses 4px threshold -> engages and calls onMove
        dispatchWindowEvent('pointermove', createPointerEvent({ clientX: 100, clientY: 105 }))
        expect(tracker.isEngaged).toBe(true)
        expect(onEngage).toHaveBeenCalledTimes(1)
        expect(captureEl.setPointerCapture).toHaveBeenCalledWith(1)
        expect(onMove).toHaveBeenCalledWith(expect.objectContaining({
            deltaX: 0,
            deltaY: 5,
            primaryDelta: 5,
        }))

        // Release
        dispatchWindowEvent('pointerup', createPointerEvent({ clientX: 100, clientY: 105 }))
        expect(captureEl.releasePointerCapture).toHaveBeenCalledWith(1)
        expect(onEnd).toHaveBeenCalledWith(expect.objectContaining({ canceled: false }))
        expect(tracker.isTracking).toBe(false)
        expect(tracker.isEngaged).toBe(false)
    })

    it('cancels before engagement on cross-axis dominant movement', () => {
        const onEngage = vi.fn()
        const onEnd = vi.fn()
        const tracker = new SheetDragTracker({
            axis: 'y',
            onEngage,
            onEnd,
        })

        tracker.start(createPointerEvent({ clientX: 100, clientY: 100 }))
        // Horizontal delta = 10, vertical delta = 1 -> 10 > 2 * max(1, 1) -> cross-axis cancel
        dispatchWindowEvent('pointermove', createPointerEvent({ clientX: 110, clientY: 101 }))

        expect(onEngage).not.toHaveBeenCalled()
        expect(onEnd).not.toHaveBeenCalled()
        expect(tracker.isTracking).toBe(false)
    })

    it('reports canceled: true on pointercancel after engagement', () => {
        const onEnd = vi.fn()
        const tracker = new SheetDragTracker({
            axis: 'x',
            onEnd,
        })

        tracker.start(createPointerEvent({ clientX: 50, clientY: 50 }))
        dispatchWindowEvent('pointermove', createPointerEvent({ clientX: 60, clientY: 50 }))
        expect(tracker.isEngaged).toBe(true)

        dispatchWindowEvent('pointercancel', createPointerEvent({ clientX: 60, clientY: 50 }))
        expect(onEnd).toHaveBeenCalledWith(expect.objectContaining({ canceled: true }))
        expect(tracker.isTracking).toBe(false)
    })

    it('supports cancel() and reset() to abort tracking', () => {
        const onCancel = vi.fn()
        const onEnd = vi.fn()
        const tracker = new SheetDragTracker({
            axis: 'y',
            onCancel,
            onEnd,
        })

        tracker.start(createPointerEvent({ clientX: 0, clientY: 0 }))
        dispatchWindowEvent('pointermove', createPointerEvent({ clientX: 0, clientY: 10 }))
        expect(tracker.isEngaged).toBe(true)

        tracker.cancel()
        expect(onCancel).toHaveBeenCalledTimes(1)
        expect(onEnd).not.toHaveBeenCalled()
        expect(tracker.isTracking).toBe(false)
        expect(tracker.isEngaged).toBe(false)

        // reset() does not invoke onCancel
        tracker.start(createPointerEvent({ clientX: 0, clientY: 0 }))
        tracker.reset()
        expect(onCancel).toHaveBeenCalledTimes(1)
        expect(tracker.isTracking).toBe(false)
    })

    it('ignores non-primary pointers and duplicate start calls', () => {
        const tracker = new SheetDragTracker({ axis: 'y' })
        expect(tracker.start(createPointerEvent({ isPrimary: false }))).toBe(false)
        expect(tracker.start(createPointerEvent({ pointerId: 1, isPrimary: true }))).toBe(true)
        expect(tracker.start(createPointerEvent({ pointerId: 2, isPrimary: true }))).toBe(false)
    })
})
