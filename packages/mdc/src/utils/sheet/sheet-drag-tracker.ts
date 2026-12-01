/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

/** Distance (CSS px) the pointer must travel from down before a drag engages. */
export const SheetEngageThresholdPx = 4

/** Snap-decision distance fraction of container size. */
export const SheetDistanceCommitFraction = 0.25

/** Snap-decision velocity threshold in px/ms per MD3 specification. */
export const SheetVelocityCommitPxPerMs = 0.5

/** Moving window (ms) over which release velocity is computed. */
export const SheetVelocityWindowMs = 80

/** Default cross-axis ratio beyond which pre-engage drag is canceled. */
export const SheetMaxCrossAxisRatio = 2

/** Default resistance factor applied beyond a drag boundary. */
export const SheetRubberBandFactor = 0.2

/**
 * Apply rubber-band resistance beyond `limit`.
 * For `limit > 0`, resistance applies when `value > limit`.
 * For `limit <= 0`, resistance applies when `value < limit` (unless `direction` is `'positive'`).
 */
export const applyRubberBand = (
    limit: number,
    factor: number,
    direction?: 'positive' | 'negative',
) => {
    if (!Number.isFinite(limit) || !Number.isFinite(factor) || factor < 0) {
        throw new Error(`applyRubberBand: invalid limit (${limit}) or factor (${factor})`)
    }
    const mode = direction ?? (limit > 0 ? 'positive' : 'negative')
    return (value: number): number => {
        if (mode === 'positive' && value > limit) {
            return limit + (value - limit) * factor
        }
        if (mode === 'negative' && value < limit) {
            return limit + (value - limit) * factor
        }
        return value
    }
}

/**
 * Normalize `value` by `denominator` and clamp the result to `[0, 1]`.
 */
export const clampProgress = (denominator: number) => {
    if (!Number.isFinite(denominator)) {
        throw new Error(`clampProgress: denominator must be finite, got ${denominator}`)
    }
    const safeDenominator = denominator > 0 ? denominator : 1
    return (value: number): number => Math.min(1, Math.max(0, value / safeDenominator))
}

/**
 * Compute instantaneous drag velocity (px/ms) within `windowMs`.
 */
export function computeVelocity(
    prevTime: number,
    prevValue: number,
    now: number,
    value: number,
    currentVelocity: number,
    windowMs: number = SheetVelocityWindowMs,
): number {
    const dt = now - prevTime
    if (prevTime <= 0 || dt <= 0) {
        return currentVelocity
    }
    if (dt < windowMs) {
        return (value - prevValue) / dt
    }
    return 0
}

export type SheetDragAxis = 'x' | 'y'

export interface ISheetDragMoveContext {
    event: PointerEvent
    deltaX: number
    deltaY: number
    primaryDelta: number
}

export interface ISheetDragEndContext {
    event: PointerEvent
    canceled: boolean
}

export interface ISheetDragTrackerOptions {
    axis: SheetDragAxis
    engageThresholdPx?: number
    maxCrossAxisRatio?: number
    captureTarget?: () => HTMLElement | null
    onEngage?: (event: PointerEvent) => void
    onMove?: (context: ISheetDragMoveContext) => void
    onEnd?: (context: ISheetDragEndContext) => void
    onCancel?: () => void
}

/**
 * Shared pointer-tracking state machine for sheet drag controllers.
 * Handles primary-pointer filtering, 4px engagement threshold, cross-axis
 * cancellation, pointer capture, pointercancel, and cleanup.
 */
export class SheetDragTracker {
    private readonly axis: SheetDragAxis
    private readonly engageThresholdPx: number
    private readonly maxCrossAxisRatio: number
    private readonly captureTarget?: () => HTMLElement | null
    private readonly onEngage?: (event: PointerEvent) => void
    private readonly onMove?: (context: ISheetDragMoveContext) => void
    private readonly onEnd?: (context: ISheetDragEndContext) => void
    private readonly onCancel?: () => void

    private pointerId: number | null = null
    private startX = 0
    private startY = 0
    private engaged = false
    private canceled = false

    private readonly handlePointerMoveBound: (e: PointerEvent) => void
    private readonly handlePointerUpBound: (e: PointerEvent) => void
    private readonly handlePointerCancelBound: (e: PointerEvent) => void

    public constructor(options: ISheetDragTrackerOptions) {
        if (options.axis !== 'x' && options.axis !== 'y') {
            throw new Error(`SheetDragTracker: invalid axis "${String(options.axis)}", expected "x" or "y"`)
        }
        this.axis = options.axis
        this.engageThresholdPx = options.engageThresholdPx ?? SheetEngageThresholdPx
        this.maxCrossAxisRatio = options.maxCrossAxisRatio ?? SheetMaxCrossAxisRatio
        this.captureTarget = options.captureTarget
        this.onEngage = options.onEngage
        this.onMove = options.onMove
        this.onEnd = options.onEnd
        this.onCancel = options.onCancel

        this.handlePointerMoveBound = (e) => this.handlePointerMove(e)
        this.handlePointerUpBound = (e) => this.handlePointerUp(e, false)
        this.handlePointerCancelBound = (e) => this.handlePointerUp(e, true)
    }

    public get isTracking(): boolean {
        return this.pointerId !== null
    }

    public get isEngaged(): boolean {
        return this.engaged
    }

    public get isCanceled(): boolean {
        return this.canceled
    }

    public start(event: PointerEvent): boolean {
        if (this.pointerId !== null) return false
        if (!event.isPrimary) return false

        this.pointerId = event.pointerId
        this.startX = event.clientX
        this.startY = event.clientY
        this.engaged = false
        this.canceled = false

        window.addEventListener('pointermove', this.handlePointerMoveBound)
        window.addEventListener('pointerup', this.handlePointerUpBound)
        window.addEventListener('pointercancel', this.handlePointerCancelBound)
        return true
    }

    public cancel(): void {
        if (this.pointerId === null && !this.engaged) return
        this.reset()
        this.onCancel?.()
    }

    public reset(): void {
        this.detachWindowListeners()
        this.pointerId = null
        this.startX = 0
        this.startY = 0
        this.engaged = false
        this.canceled = false
    }

    private detachWindowListeners(): void {
        window.removeEventListener('pointermove', this.handlePointerMoveBound)
        window.removeEventListener('pointerup', this.handlePointerUpBound)
        window.removeEventListener('pointercancel', this.handlePointerCancelBound)
    }

    private handlePointerMove(event: PointerEvent): void {
        if (this.pointerId !== event.pointerId || this.canceled) return

        const deltaX = event.clientX - this.startX
        const deltaY = event.clientY - this.startY
        const primaryDelta = this.axis === 'x' ? deltaX : deltaY
        const crossAbs = Math.abs(this.axis === 'x' ? deltaY : deltaX)
        const primaryAbs = Math.abs(primaryDelta)

        if (!this.engaged && crossAbs > this.maxCrossAxisRatio * Math.max(primaryAbs, 1)) {
            this.canceled = true
            this.handlePointerUp(event, true)
            return
        }

        if (!this.engaged) {
            if (primaryAbs < this.engageThresholdPx) return
            const target = this.captureTarget?.()
            if (this.captureTarget && !target) return
            try {
                target?.setPointerCapture(event.pointerId)
            } catch {
                // setPointerCapture can throw on detached elements; safe to ignore.
            }
            this.engaged = true
            this.onEngage?.(event)
        }

        this.onMove?.({ event, deltaX, deltaY, primaryDelta })
    }

    private handlePointerUp(event: PointerEvent, isCancel: boolean): void {
        if (this.pointerId !== event.pointerId) return
        this.detachWindowListeners()

        const wasEngaged = this.engaged
        const wasCanceled = isCancel || this.canceled
        const target = this.captureTarget?.()

        this.reset()

        if (!wasEngaged) return

        try {
            target?.releasePointerCapture(event.pointerId)
        } catch {
            // releasePointerCapture can throw on detached elements; safe to ignore.
        }

        this.onEnd?.({ event, canceled: wasCanceled })
    }
}
