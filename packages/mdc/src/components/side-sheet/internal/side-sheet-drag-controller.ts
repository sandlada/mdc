/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { resolveDockSide } from '../../../utils/docking'
import {
    applyRubberBand,
    clampProgress,
    computeVelocity,
    SheetDistanceCommitFraction,
    SheetDragTracker,
    SheetRubberBandFactor,
    SheetScrimOpacityPeak,
    SheetVelocityCommitPxPerMs,
    SheetVelocityWindowMs,
} from '../../../utils/sheet'
import {
    SideSheetDragEndEvent,
    SideSheetDragEvent,
    SideSheetDragStartEvent,
    type ISideSheetDragEndEventDetail,
    type ISideSheetDragEventDetail,
    type ISideSheetDragStartEventDetail,
    type SideSheetDragTarget,
    type SideSheetHandleMode,
    type SideSheetPosition,
    type SideSheetVariant,
} from '../side-sheet.interface'

/**
 * Drag gesture mode:
 * - `move`: sheet is open; free horizontal drag.
 * - `reveal`: sheet is closed in peek mode; dragging pulls the sheet out.
 */
type DragMode = 'move' | 'reveal'

/**
 * Host contract for {@link SideSheetDragController}.
 */
export interface ISideSheetDragHost extends ReactiveControllerHost, HTMLElement {
    containerRef: () => HTMLElement | null
    scrimRef: () => HTMLElement | null
    handleRef: () => HTMLElement | null
    /** Drag gestures allowed at all (`draggable && !quick`). */
    dragEnabled: () => boolean
    /** Whether the sheet currently shows its open resting state. */
    isOpen: () => boolean
    getVariant: () => SideSheetVariant
    getPosition: () => SideSheetPosition
    getHandleMode: () => SideSheetHandleMode
    /** Peek sliver width in CSS px (peek mode only). */
    peekWidthPx: () => number
    /**
     * Clear the live drag artifacts — inline transform / scrim opacity /
     * cursor / `dragged` attribute — when a gesture aborts without a
     * settle animation.
     */
    onDragCleanup: () => void
}

/**
 * Pointer-driven drag controller for side-sheet.
 *
 * Gestures start on the drag handle (or the peek grip) and engage after a
 * 4px horizontal threshold, canceling on vertical-dominant movement:
 * - **Move** (open sheet): the sheet follows the pointer freely for as
 *   long as it is held — outward until fully off the docked edge,
 *   inward until its inner edge reaches the opposite viewport edge —
 *   rubber-banding beyond either limit. On release the controller
 *   decides: push far/fast enough toward the docked edge commits the
 *   dismissal; otherwise the new dock side is judged from the sheet's
 *   center and release velocity — crossing to the opposite side
 *   relocates the sheet, anything else snaps back open.
 * - **Reveal** (peeked sheet): dragging pulls the sheet out; release
 *   commits open on distance/velocity, relocates across the midline, or
 *   snaps back to the peek sliver.
 *
 * All live motion is expressed in a dock-agnostic "push-out value": `0` is
 * the open resting position, `W` fully hidden, `W - peekWidth` the peek
 * sliver, negatives spill toward the opposite midline.
 */
export class SideSheetDragController implements ReactiveController {
    private readonly host: ISideSheetDragHost
    private readonly tracker: SheetDragTracker

    // ── Drag geometry ──────────────────────────────────────────────────────
    private mode: DragMode = 'move'
    /** Dock-agnostic push-out value (0 open, W closed, W - peek sliver). */
    private currentValue = 0
    /** Base value the gesture started from (peek sliver or 0). */
    private baseValue = 0
    private containerWidth = 0
    private lastMoveT = 0
    private lastMoveValue = 0
    private releaseVelocity = 0

    public constructor(host: ISideSheetDragHost) {
        this.host = host
        host.addController(this)

        this.tracker = new SheetDragTracker({
            axis: 'x',
            captureTarget: () => this.host.containerRef(),
            onEngage: () => this.handleEngage(),
            onMove: ({ deltaX }) => this.handleMove(deltaX),
            onEnd: ({ canceled }) => this.handleEnd(canceled),
        })
    }

    public hostConnected(): void {
        // Pointer down listeners are bound on the handle / peek grip in template.
    }

    public hostDisconnected(): void {
        this.tracker.reset()
        this.resetState()
    }

    /**
     * Cancel any in-flight drag (e.g. when the host calls `hide()` mid-drag).
     * Idempotent: also drops live artifacts left by an already-finished
     * gesture so a stale state never leaks into the next lifecycle step.
     */
    public cancel(): void {
        this.tracker.reset()
        this.resetState()
        this.host.onDragCleanup()
    }

    // ── Gesture entry point (bound in the host template) ──────────────────

    /**
     * Pointer down on the drag handle. Starts `move` (open sheet) or
     * `reveal` (peeked sheet).
     */
    public handlePointerDown(event: PointerEvent): void {
        if (this.tracker.isTracking) return
        if (!this.host.dragEnabled()) return
        if (!event.isPrimary) return

        const open = this.host.isOpen()
        const peek = this.host.getHandleMode() === 'peek'
        if (!open && !peek) return

        this.mode = open ? 'move' : 'reveal'
        this.releaseVelocity = 0
        this.lastMoveT = 0
        this.lastMoveValue = 0
        this.containerWidth = 0
        this.baseValue = open ? 0 : this.restPeekValue()
        this.currentValue = this.baseValue

        this.tracker.start(event)
    }

    // ── Tracker callbacks ──────────────────────────────────────────────────

    private handleEngage(): void {
        const container = this.host.containerRef()
        if (!container) return
        this.containerWidth = container.getBoundingClientRect().width

        this.host.setAttribute('dragged', '')
        this.host.handleRef()?.style.setProperty('cursor', 'grabbing')
        this.host.dispatchEvent(new CustomEvent<ISideSheetDragStartEventDetail>(
            SideSheetDragStartEvent,
            {
                bubbles: true,
                composed: true,
                detail: { position: this.host.getPosition() },
            },
        ))
    }

    private handleMove(deltaX: number): void {
        const sign = this.host.getPosition() === 'left' ? -1 : 1
        // Dock-agnostic push-out value: pointer travel projected onto the
        // outward axis of the current dock. The sheet follows the pointer
        // for as long as it is held; the limits below only rubber-band.
        let value = this.baseValue + sign * deltaX

        // Outward limit: fully off the docked edge (move) / the peek rest
        // (reveal). Inward limit: the sheet's inner edge reaching the
        // opposite viewport edge.
        const viewportWidth = this.host.containerRef()
            ?.ownerDocument.defaultView?.innerWidth ?? 0
        const outwardHard = this.mode === 'reveal'
            ? this.baseValue
            : this.containerWidth
        const inwardHard = -(viewportWidth - this.containerWidth)

        value = applyRubberBand(outwardHard, SheetRubberBandFactor, 'positive')(value)
        value = applyRubberBand(inwardHard, SheetRubberBandFactor, 'negative')(value)

        this.currentValue = value

        // Track release velocity in push-out space (outward positive).
        const now = performance.now()
        this.releaseVelocity = computeVelocity(
            this.lastMoveT,
            this.lastMoveValue,
            now,
            value,
            this.releaseVelocity,
            SheetVelocityWindowMs,
        )
        this.lastMoveT = now
        this.lastMoveValue = value

        this.paint(value)
        this.emitDrag(value)
    }

    private handleEnd(canceled: boolean): void {
        if (canceled) {
            this.finishGesture(this.mode === 'reveal' ? 'peek' : 'open', false, 'cancel')
            return
        }

        const container = this.host.containerRef()
        const lastValue = this.currentValue
        const width = this.containerWidth > 0 ? this.containerWidth : 1
        const commitDistance = Math.max(40, width * SheetDistanceCommitFraction)

        let target: SideSheetDragTarget = this.mode === 'reveal' ? 'peek' : 'open'
        let reason: 'distance' | 'velocity' | undefined = undefined
        let relocateTo: SideSheetPosition | undefined = undefined

        const rect = container?.getBoundingClientRect()
        const viewportWidth = container?.ownerDocument.defaultView?.innerWidth
            ?? rect?.width ?? 0
        const sideByCenter = rect
            ? resolveDockSide(viewportWidth)(rect.left + rect.width / 2)
            : this.host.getPosition()

        if (this.mode === 'reveal' && (
            lastValue < this.baseValue - commitDistance
            || this.releaseVelocity < -SheetVelocityCommitPxPerMs
        )) {
            // Pulling the sheet out: far enough / fast enough reveals it.
            // The opened sheet re-docks to the side its center ended on.
            target = 'reveal'
            reason = this.releaseVelocity < -SheetVelocityCommitPxPerMs
                ? 'velocity'
                : 'distance'
            if (sideByCenter !== this.host.getPosition()) relocateTo = sideByCenter
        } else if (this.mode === 'move' && (
            lastValue > commitDistance
            || this.releaseVelocity > SheetVelocityCommitPxPerMs
        )) {
            target = 'closed'
            reason = this.releaseVelocity > SheetVelocityCommitPxPerMs
                ? 'velocity'
                : 'distance'
        } else if (sideByCenter !== this.host.getPosition()) {
            // Free travel released away from a commit boundary: judge the
            // new dock side on release.
            target = 'relocate'
            relocateTo = sideByCenter
        }

        this.finishGesture(target, target === 'closed' || target === 'reveal', reason, relocateTo)
    }

    /**
     * Emits the drag-end event and clears the live drag bookkeeping. The
     * inline transform stays on the container until the host's settle
     * animation takes over.
     */
    private finishGesture(
        target: SideSheetDragTarget,
        committed: boolean,
        reason: 'distance' | 'velocity' | 'cancel' | undefined,
        relocateTo?: SideSheetPosition,
    ): void {
        const sign = this.host.getPosition() === 'left' ? -1 : 1
        this.host.dispatchEvent(new CustomEvent<ISideSheetDragEndEventDetail>(
            SideSheetDragEndEvent,
            {
                bubbles: true,
                composed: true,
                detail: {
                    committed,
                    target,
                    reason,
                    dx: sign * this.currentValue,
                    relocateTo,
                },
            },
        ))
        this.resetState()
    }

    private emitDrag(value: number): void {
        const sign = this.host.getPosition() === 'left' ? -1 : 1
        const translateX = sign * value
        const width = this.containerWidth > 0 ? this.containerWidth : 1
        const progress = this.mode === 'reveal'
            ? clampProgress(Math.max(1, width - this.host.peekWidthPx()))(this.baseValue - value)
            : clampProgress(width)(value)

        this.host.dispatchEvent(new CustomEvent<ISideSheetDragEventDetail>(
            SideSheetDragEvent,
            {
                bubbles: true,
                composed: true,
                detail: { dx: translateX, progress },
            },
        ))
    }

    /**
     * Paint the live translation for the current push-out value.
     */
    private paint(value: number): void {
        const sign = this.host.getPosition() === 'left' ? -1 : 1
        const container = this.host.containerRef()
        if (container) container.style.transform = `translateX(${sign * value}px)`
        // The scrim only follows the OUTWARD (dismiss) direction; pulling
        // the sheet inward (negative value) must never dim it.
        const scrim = this.host.scrimRef()
        if (scrim && this.host.getVariant() === 'modal' && value > 0) {
            const width = this.containerWidth > 0 ? this.containerWidth : 1
            const progress = clampProgress(Math.max(1, width))(value)
            scrim.style.opacity = String(SheetScrimOpacityPeak * (1 - progress))
        }
    }

    private restPeekValue(): number {
        const width = this.host.containerRef()?.getBoundingClientRect().width
            ?? this.host.getBoundingClientRect().width
        return Math.max(0, width - this.host.peekWidthPx())
    }

    private resetState(): void {
        this.mode = 'move'
        this.currentValue = 0
        this.baseValue = 0
        this.containerWidth = 0
        this.releaseVelocity = 0
        this.lastMoveT = 0
        this.lastMoveValue = 0
    }
}
