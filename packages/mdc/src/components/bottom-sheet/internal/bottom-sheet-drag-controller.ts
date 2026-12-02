/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import {
    applyRubberBand,
    clampProgress,
    computeVelocity,
    SheetDragTracker,
    SheetRubberBandFactor,
    type ISheetDragEndContext,
    type ISheetDragMoveContext,
} from '../../../utils/sheet'
import {
    BottomSheetDragEndEvent,
    BottomSheetDragEvent,
    BottomSheetDragStartEvent,
    type BottomSheetDetent,
    type BottomSheetVariant,
    type IBottomSheetDragEndEventDetail,
    type IBottomSheetDragEventDetail,
    type IBottomSheetDragStartEventDetail,
} from '../bottom-sheet.interface'
import {
    computeBottomSheetScrimOpacity,
    resolveBottomSheetDetentMetrics,
    resolveBottomSheetDragTarget,
} from './bottom-sheet-metrics'

/**
 * Host contract for {@link BottomSheetDragController}.
 *
 * The host must provide refs that resolve to the drag handle (where
 * `pointerdown` is observed), the inner container (whose `transform` is
 * animated), the header, and the scrim (whose `opacity` is animated). The `enabled`
 * function is re-evaluated on every `pointerdown` so changes to `open`,
 * `variant`, or `draggable` take effect immediately.
 */
export interface IBottomSheetDragHost extends ReactiveControllerHost, HTMLElement {
    dragHandleRef: () => HTMLElement | null
    containerRef: () => HTMLElement | null
    headerRef: () => HTMLElement | null
    scrimRef: () => HTMLElement | null
    enabled: () => boolean
    getVariant: () => BottomSheetVariant
    /**
     * Returns the resting detent. Read at drag-start and at pointerup (for
     * the `drag-end` event detail and for snap-back target).
     */
    getRestingDetent: () => BottomSheetDetent
    /** Whether slot="header" has assigned content. */
    hasHeaderContent: () => boolean
    /** Whether the default body slot has assigned content. */
    hasBodyContent: () => boolean
    /** Abort any in-flight WAAPI transition and return the live `translateY` in px. */
    interruptTransition: () => number
    /** Configured `max-height` ceiling in CSS px (`0` when unset). */
    getMaxHeight: () => number
}

/**
 * Continuous 3-state pointer-driven drag controller for bottom-sheet (both standard and modal).
 * Tracks vertical pointer movement in the unified `y in [0, fullHeight]` coordinate system,
 * supports grabbing mid-animation, continuous dragging across `full <-> peek <-> closed`,
 * and delegates snap decisions to {@link resolveBottomSheetDragTarget}.
 */
export class BottomSheetDragController implements ReactiveController {
    private readonly host: IBottomSheetDragHost
    private readonly tracker: SheetDragTracker

    // ── Drag & 3-state geometry ────────────────────────────────────────────
    private initialDetent: BottomSheetDetent = 'peek'
    private startOffsetY = 0
    private currentY = 0
    private containerHeight = 0
    private peekHeight = 0
    private deltaH = 0
    private lastMoveT = 0
    private lastMoveY = 0
    private releaseVelocity = 0

    public constructor(host: IBottomSheetDragHost) {
        this.host = host
        host.addController(this)
        this.tracker = new SheetDragTracker({
            axis: 'y',
            captureTarget: () => this.host.containerRef(),
            onEngage: () => this.handleEngage(),
            onMove: (ctx) => this.handleMove(ctx),
            onEnd: (ctx) => this.handleEnd(ctx),
            onCancel: () => this.handleTrackerCancel(),
        })
    }

    // ── ReactiveController lifecycle ───────────────────────────────────────

    public hostConnected(): void {
        // Pointer down listener is bound declaratively on the drag-handle in template.
    }

    public hostDisconnected(): void {
        this.tracker.reset()
        this.resetState()
    }

    // ── Public API ─────────────────────────────────────────────────────────

    /**
     * Cancel any in-flight drag (e.g. when the host calls `hide()` mid-drag).
     * Snaps back to the current detent without dispatching a drag-end event
     * (the host's lifecycle events own the close path).
     */
    public cancel(): void {
        if (!this.tracker.isTracking && !this.tracker.isEngaged) return
        this.tracker.cancel()
    }

    private hasMultiDetent(): boolean {
        return this.host.hasHeaderContent() && this.host.hasBodyContent()
    }

    // ── Pointer handlers ───────────────────────────────────────────────────

    public handlePointerDown(event: PointerEvent): void {
        if (!this.host.enabled()) return
        this.initialDetent = this.host.getRestingDetent()
        this.startOffsetY = 0
        this.currentY = 0
        this.releaseVelocity = 0
        this.lastMoveT = 0
        this.lastMoveY = 0
        this.tracker.start(event)
    }

    private handleEngage(): void {
        const container = this.host.containerRef()
        if (!container) return

        this.startOffsetY = this.host.interruptTransition()
        this.currentY = this.startOffsetY
        this.containerHeight = container.getBoundingClientRect().height

        const headerEl = this.host.headerRef()
        const dragHandleEl = this.host.dragHandleRef()
        const measuredHeaderAndHandle = headerEl && dragHandleEl
            ? dragHandleEl.getBoundingClientRect().height + headerEl.getBoundingClientRect().height
            : 0
        const headerAndHandleHeight = measuredHeaderAndHandle > 0
            ? measuredHeaderAndHandle
            : undefined

        const metrics = resolveBottomSheetDetentMetrics({
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
            containerHeight: this.containerHeight,
            multiDetent: this.hasMultiDetent(),
            detent: this.initialDetent,
            headerAndHandleHeight,
            maxHeight: this.host.getMaxHeight(),
        })

        this.peekHeight = metrics.peekHeight
        this.deltaH = metrics.deltaH

        this.host.setAttribute('touch-action', 'none')
        container.style.cursor = 'grabbing'
        this.host.dispatchEvent(new CustomEvent<IBottomSheetDragStartEventDetail>(
            BottomSheetDragStartEvent,
            {
                bubbles: true,
                composed: true,
                detail: { detent: this.initialDetent },
            },
        ))
    }

    private handleMove({ deltaY }: ISheetDragMoveContext): void {
        const isStandard = this.host.getVariant() === 'standard'
        const rawY = this.startOffsetY + deltaY
        const y = rawY < 0
            ? applyRubberBand(0, SheetRubberBandFactor, 'negative')(rawY)
            : rawY

        const now = performance.now()
        this.releaseVelocity = computeVelocity(
            this.lastMoveT,
            this.lastMoveY,
            now,
            y,
            this.releaseVelocity,
        )
        this.lastMoveT = now
        this.lastMoveY = y
        this.currentY = y

        if (y < 0) {
            this.host.setAttribute('dragged-upward', '')
        } else {
            this.host.removeAttribute('dragged-upward')
        }

        const container = this.host.containerRef()
        const scrim = this.host.scrimRef()

        if (scrim && !isStandard) {
            const opacity = computeBottomSheetScrimOpacity(
                y,
                this.deltaH,
                this.peekHeight,
                this.containerHeight,
            )
            scrim.style.opacity = String(opacity)
        }

        if (container) container.style.transform = `translateY(${y}px)`

        const progress = clampProgress(this.containerHeight)(y)

        this.host.dispatchEvent(new CustomEvent<IBottomSheetDragEventDetail>(
            BottomSheetDragEvent,
            {
                bubbles: true,
                composed: true,
                detail: {
                    dy: y - this.startOffsetY,
                    offsetY: y,
                    progress,
                },
            },
        ))
    }

    private handleEnd({ canceled }: ISheetDragEndContext): void {
        const lastY = this.currentY

        if (canceled) {
            this.clearInlineDragStyles()
            this.host.dispatchEvent(new CustomEvent<IBottomSheetDragEndEventDetail>(
                BottomSheetDragEndEvent,
                {
                    bubbles: true,
                    composed: true,
                    detail: {
                        committed: false,
                        target: this.initialDetent,
                        reason: 'cancel',
                        dy: lastY,
                    },
                },
            ))
            this.resetState()
            return
        }

        const { target, reason } = resolveBottomSheetDragTarget({
            y: this.currentY,
            startY: this.startOffsetY,
            velocity: this.releaseVelocity,
            fullHeight: this.containerHeight,
            peekHeight: this.peekHeight,
            deltaH: this.deltaH,
            initialDetent: this.initialDetent,
        })

        this.host.dispatchEvent(new CustomEvent<IBottomSheetDragEndEventDetail>(
            BottomSheetDragEndEvent,
            {
                bubbles: true,
                composed: true,
                detail: {
                    committed: target === 'closed',
                    target,
                    reason,
                    dy: lastY,
                },
            },
        ))
        this.resetState()
    }

    private handleTrackerCancel(): void {
        this.clearInlineDragStyles()
        this.resetState()
    }

    private clearInlineDragStyles(): void {
        const container = this.host.containerRef()
        if (container) {
            container.style.removeProperty('transform')
            container.style.removeProperty('cursor')
        }
        const scrim = this.host.scrimRef()
        if (scrim) scrim.style.removeProperty('opacity')
        this.host.removeAttribute('touch-action')
        this.host.removeAttribute('dragged-upward')
    }

    private resetState(): void {
        this.host.removeAttribute('dragged-upward')
        const container = this.host.containerRef()
        if (container) {
            container.style.removeProperty('cursor')
        }
        this.startOffsetY = 0
        this.currentY = 0
        this.containerHeight = 0
        this.peekHeight = 0
        this.deltaH = 0
        this.releaseVelocity = 0
        this.lastMoveT = 0
        this.lastMoveY = 0
    }
}
