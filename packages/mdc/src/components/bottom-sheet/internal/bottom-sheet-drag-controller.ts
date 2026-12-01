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
    SheetDistanceCommitFraction,
    SheetDragTracker,
    SheetRubberBandFactor,
    SheetScrimOpacityPeak,
    SheetVelocityCommitPxPerMs,
    type ISheetDragEndContext,
    type ISheetDragMoveContext,
} from '../../../utils/sheet'
import {
    BottomSheetDragEndEvent,
    BottomSheetDragEvent,
    BottomSheetDragStartEvent,
    type BottomSheetDetent,
    type BottomSheetDragTarget,
    type BottomSheetVariant,
    type IBottomSheetDragEndEventDetail,
    type IBottomSheetDragEventDetail,
    type IBottomSheetDragStartEventDetail,
} from '../bottom-sheet.interface'
import { resolveBottomSheetDetentMetrics } from './bottom-sheet-metrics'

const MinCloseThresholdPx = 30
const MinDetentThresholdPx = 40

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
}

/**
 * 3-State pointer-driven drag controller for bottom-sheet (both standard and modal).
 * Tracks vertical pointer movement, engages after 4px threshold, applies live
 * translateY during drag (supporting upward expansion from peek to full, downward
 * collapse from full to peek, and dismissal to closed), and decides 3-state snap target
 * on release using distance and velocity heuristics per M3 specifications.
 */
export class BottomSheetDragController implements ReactiveController {
    private readonly host: IBottomSheetDragHost
    private readonly tracker: SheetDragTracker

    // ── Drag & 3-state geometry ────────────────────────────────────────────
    private initialDetent: BottomSheetDetent = 'peek'
    private currentDy = 0
    private containerHeight = 0
    private peekHeight = 0
    private deltaH = 0
    private lastMoveT = 0
    private lastMoveDy = 0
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

    /**
     * Whether the bottom sheet supports multi-detent (3-stage) transitions.
     * True only when BOTH header and lower body content are provided.
     * When there is no lower content (or no header), the sheet operates as a 2-stage
     * sheet (closed <-> full/header) and downward drag closes directly in one step.
     */
    private hasMultiDetent(): boolean {
        return this.host.hasHeaderContent() && this.host.hasBodyContent()
    }

    // ── Pointer handlers ───────────────────────────────────────────────────

    public handlePointerDown(event: PointerEvent): void {
        if (!this.host.enabled()) return
        this.initialDetent = this.host.getRestingDetent()
        this.currentDy = 0
        this.releaseVelocity = 0
        this.lastMoveT = 0
        this.lastMoveDy = 0
        this.tracker.start(event)
    }

    private handleEngage(): void {
        const container = this.host.containerRef()
        if (!container) return

        this.containerHeight = container.getBoundingClientRect().height
        const headerEl = this.host.headerRef()
        const dragHandleEl = this.host.dragHandleRef()
        const headerAndHandleHeight = headerEl && dragHandleEl
            ? dragHandleEl.getBoundingClientRect().height + headerEl.getBoundingClientRect().height
            : undefined

        const metrics = resolveBottomSheetDetentMetrics({
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
            containerHeight: this.containerHeight,
            multiDetent: this.hasMultiDetent(),
            detent: this.initialDetent,
            headerAndHandleHeight,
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
        const multiDetent = this.hasMultiDetent()

        const dy = this.computeDragOffset(deltaY, multiDetent)

        const now = performance.now()
        this.releaseVelocity = computeVelocity(
            this.lastMoveT,
            this.lastMoveDy,
            now,
            dy,
            this.releaseVelocity,
        )
        this.lastMoveT = now
        this.lastMoveDy = dy

        this.currentDy = dy
        if (dy < 0) {
            this.host.setAttribute('dragged-upward', '')
        } else {
            this.host.removeAttribute('dragged-upward')
        }

        const container = this.host.containerRef()
        const scrim = this.host.scrimRef()

        if (scrim && !isStandard) {
            scrim.style.opacity = String(this.computeScrimOpacity(dy, multiDetent))
        }

        if (container) container.style.transform = `translateY(${dy}px)`

        const progress = clampProgress(this.containerHeight)(dy)

        this.host.dispatchEvent(new CustomEvent<IBottomSheetDragEventDetail>(
            BottomSheetDragEvent,
            {
                bubbles: true,
                composed: true,
                detail: { dy, progress },
            },
        ))
    }

    private handleEnd({ canceled }: ISheetDragEndContext): void {
        const lastDy = this.currentDy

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
                        dy: lastDy,
                    },
                },
            ))
            this.resetState()
            return
        }

        const { target, reason } = this.decideSnapTarget()
        const isClosing = target === 'closed'

        this.host.dispatchEvent(new CustomEvent<IBottomSheetDragEndEventDetail>(
            BottomSheetDragEndEvent,
            {
                bubbles: true,
                composed: true,
                detail: {
                    committed: isClosing,
                    target,
                    reason,
                    dy: lastDy,
                },
            },
        ))
        this.resetState()
    }

    private handleTrackerCancel(): void {
        this.clearInlineDragStyles()
        this.resetState()
    }

    private computeDragOffset(deltaY: number, multiDetent: boolean): number {
        if (!multiDetent) {
            return deltaY <= 0
                ? applyRubberBand(0, SheetRubberBandFactor, 'negative')(deltaY)
                : deltaY
        }
        if (this.initialDetent === 'peek') {
            return deltaY <= 0
                ? applyRubberBand(-this.deltaH, SheetRubberBandFactor, 'negative')(deltaY)
                : deltaY
        }
        return deltaY <= 0
            ? applyRubberBand(0, SheetRubberBandFactor, 'negative')(deltaY)
            : applyRubberBand(this.deltaH, SheetRubberBandFactor, 'positive')(deltaY)
    }

    private computeScrimOpacity(dy: number, multiDetent: boolean): number {
        if (!multiDetent) {
            const progress = clampProgress(this.containerHeight)(dy)
            return SheetScrimOpacityPeak * (1 - progress)
        }
        if (this.initialDetent === 'peek') {
            if (dy <= 0) return SheetScrimOpacityPeak
            const progress = clampProgress(this.peekHeight)(dy)
            return SheetScrimOpacityPeak * (1 - progress)
        }
        return SheetScrimOpacityPeak
    }

    private decideSnapTarget(): {
        target: BottomSheetDragTarget
        reason: 'distance' | 'velocity' | undefined
    } {
        const multiDetent = this.hasMultiDetent()

        if (!multiDetent) {
            const closeThreshold = Math.max(
                MinCloseThresholdPx,
                this.containerHeight * SheetDistanceCommitFraction,
            )
            if (this.releaseVelocity > SheetVelocityCommitPxPerMs || this.currentDy > closeThreshold) {
                return {
                    target: 'closed',
                    reason: this.releaseVelocity > SheetVelocityCommitPxPerMs ? 'velocity' : 'distance',
                }
            }
            return { target: this.initialDetent, reason: undefined }
        }

        if (this.initialDetent === 'full') {
            const collapseThreshold = Math.max(
                MinDetentThresholdPx,
                this.deltaH * SheetDistanceCommitFraction,
            )
            if (this.releaseVelocity > SheetVelocityCommitPxPerMs || this.currentDy >= collapseThreshold) {
                return {
                    target: 'peek',
                    reason: this.releaseVelocity > SheetVelocityCommitPxPerMs ? 'velocity' : 'distance',
                }
            }
            return { target: 'full', reason: undefined }
        }

        const expandThreshold = Math.max(
            MinDetentThresholdPx,
            this.deltaH * SheetDistanceCommitFraction,
        )
        const closeThreshold = Math.max(
            MinCloseThresholdPx,
            this.peekHeight * SheetDistanceCommitFraction,
        )

        if (this.releaseVelocity < -SheetVelocityCommitPxPerMs || this.currentDy < -expandThreshold) {
            return {
                target: 'full',
                reason: this.releaseVelocity < -SheetVelocityCommitPxPerMs ? 'velocity' : 'distance',
            }
        }
        if (this.releaseVelocity > SheetVelocityCommitPxPerMs || this.currentDy > closeThreshold) {
            return {
                target: 'closed',
                reason: this.releaseVelocity > SheetVelocityCommitPxPerMs ? 'velocity' : 'distance',
            }
        }
        return { target: 'peek', reason: undefined }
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
        this.currentDy = 0
        this.containerHeight = 0
        this.peekHeight = 0
        this.deltaH = 0
        this.releaseVelocity = 0
        this.lastMoveT = 0
        this.lastMoveDy = 0
    }
}
