/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { isServer, type ReactiveController, type ReactiveControllerHost } from 'lit'
import {
    ListItemSwipeActionEvent,
    ListItemSwipeChangeEvent,
    type IMDCListItem,
    type IMDCListItemSwipeActionDetail,
    type IMDCListItemSwipeChangeDetail,
    type ListSwipePrimaryMode,
    type ListSwipeSide,
    type ListSwipeState,
} from '../list.interface'

export interface IListItemSwipeHost extends ReactiveControllerHost, HTMLElement {
    swipeState: ListSwipeState
    swipePrimaryMode: ListSwipePrimaryMode
    swipeDisabled: boolean
    hasSwipeStart: boolean
    hasSwipeEnd: boolean
    expanded: boolean
    readonly isDisabledOrSoftDisabled: boolean
    readonly hasSwipeActions: boolean
    getSwipeRowElement: () => HTMLElement | null
    getSwipeStartTrackElement: () => HTMLElement | null
    getSwipeEndTrackElement: () => HTMLElement | null
    getAssignedSwipeStarts: () => HTMLElement[]
    getAssignedSwipeEnds: () => HTMLElement[]
}

interface IPointerDragState {
    pointerId: number
    startX: number
    startY: number
    samples: Array<{ x: number; t: number }>
    startLogicalOffset: number
    currentLogicalOffset: number
    startedOpenSide: ListSwipeSide | null
    engaging: boolean
}

const DragStyleProperties = [
    '--_swipe-drag-start-width',
    '--_swipe-drag-start-gap',
    '--_swipe-drag-start-opacity',
    '--_swipe-drag-start-icon-opacity',
    '--_swipe-drag-end-width',
    '--_swipe-drag-end-gap',
    '--_swipe-drag-end-opacity',
    '--_swipe-drag-end-icon-opacity',
    '--_swipe-content-extra',
    '--_swipe-content-shift',
] as const

const computeRevealMetrics = (absOffset: number, actionCount: number, intrinsicWidth: number, gap: number) => {
    const count = Math.max(1, actionCount)
    const revealWidth = Math.max(0, absOffset - gap)
    const appliedGap = Math.min(gap, absOffset)
    const minGapFloor = (count - 1) * gap
    const availableWidth = Math.max(0, revealWidth - minGapFloor)
    const opacity = intrinsicWidth > 0
        ? Math.min(1, availableWidth / Math.min(24, intrinsicWidth))
        : 1
    const pillWidth = availableWidth / count
    const pillFull = intrinsicWidth > 0
        ? Math.max(25, Math.min(36, Math.max(0, intrinsicWidth - minGapFloor) / count))
        : 36
    const iconOpacity = Math.min(1, Math.max(0, (pillWidth - 24) / (pillFull - 24)))
    return { revealWidth, appliedGap, opacity, iconOpacity }
}

/**
 * Manages horizontal swipe-to-reveal gestures, track measurement, drag CSS
 * custom properties, primary-action overswipe commits, and haptic feedback for
 * `BaseListItem`.
 */
export class ListItemSwipeController implements ReactiveController {
    private readonly host: IListItemSwipeHost

    public swiping = false
    public primaryReady = false
    public dragActiveSide: ListSwipeSide | null = null

    private cachedSwipeStartWidth = 0
    private cachedSwipeEndWidth = 0
    private suppressNextClick = false
    private hasVibratedForExpandedPrimary = false
    private pointerDrag: IPointerDragState | null = null

    public constructor(host: IListItemSwipeHost) {
        this.host = host
        host.addController(this)
    }

    public hostConnected(): void {
        // Pointer and click listeners are bound declaratively in the host template.
    }

    public hostDisconnected(): void {
        if (this.pointerDrag) {
            this.pointerDrag = null
            this.swiping = false
            this.primaryReady = false
            this.dragActiveSide = null
            this.suppressNextClick = false
            this.clearDragStyles()
            this.syncAttributes()
        }
    }

    /** Reveals the swipe actions on the specified side. */
    public openSwipe(side?: ListSwipeSide): void {
        if (this.host.isDisabledOrSoftDisabled || this.host.swipeDisabled) {
            return
        }
        const targetSide: ListSwipeSide = side ?? (this.host.hasSwipeEnd ? 'end' : 'start')
        if (targetSide === 'start' && !this.host.hasSwipeStart) {
            return
        }
        if (targetSide === 'end' && !this.host.hasSwipeEnd) {
            return
        }
        this.measureSwipeTracks()
        this.setSwipeState(targetSide === 'start' ? 'open-start' : 'open-end')
    }

    /** Closes any currently revealed swipe actions. */
    public closeSwipe(): void {
        this.clearDragStyles()
        this.setDragState(false, false, null)
        this.setSwipeState('closed')
    }

    /** Syncs host boolean attributes reflecting current swipe state. */
    public syncAttributes(): void {
        this.host.toggleAttribute('has-swipe-actions', this.host.hasSwipeActions)
        this.host.toggleAttribute('swiping', this.swiping)
        this.host.toggleAttribute('swipe-primary-ready', this.primaryReady)
    }

    /** Measures intrinsic widths of populated `swipe-start` and `swipe-end` tracks. */
    public measureSwipeTracks(): void {
        const swipeRow = this.host.getSwipeRowElement()
        if (!swipeRow || !this.host.style) {
            return
        }
        this.cachedSwipeStartWidth = this.measureTrack(
            this.host.getSwipeStartTrackElement(),
            '--_swipe-start-intrinsic',
        )
        this.cachedSwipeEndWidth = this.measureTrack(
            this.host.getSwipeEndTrackElement(),
            '--_swipe-end-intrinsic',
        )
        this.host.style.setProperty('--_swipe-dir', `${this.getDirectionSign()}`)
    }

    /** Triggers a short haptic pulse once when an expanded item reaches primary-ready. */
    public maybeVibrateOnExpandedPrimaryReady(): void {
        if (!this.host.expanded || !this.primaryReady) {
            this.hasVibratedForExpandedPrimary = false
            return
        }
        if (this.hasVibratedForExpandedPrimary) {
            return
        }
        if (isServer && typeof window === 'undefined') {
            return
        }
        if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
            return
        }
        if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) {
            return
        }
        try {
            navigator.vibrate(15)
            this.hasVibratedForExpandedPrimary = true
        } catch {
            // Haptic feedback is best-effort and must not interrupt gestures.
        }
    }

    /** Consumes a post-drag click event if click suppression is active. */
    public consumeSuppressedClick(event: Event): boolean {
        if (!this.suppressNextClick) {
            return false
        }
        this.suppressNextClick = false
        event.preventDefault()
        event.stopPropagation()
        return true
    }

    public readonly handleSwipeStartSlotChange = (): void => {
        this.handleSwipeSlotChange('start')
    }

    public readonly handleSwipeEndSlotChange = (): void => {
        this.handleSwipeSlotChange('end')
    }

    public readonly handleHostClick = (event: Event): void => {
        this.handleSwipeActionsClick('start', event)
        this.handleSwipeActionsClick('end', event)
    }

    public readonly handleSwipeActionsClick = (side: ListSwipeSide, event: Event): void => {
        const slotList = side === 'start' ? this.host.getAssignedSwipeStarts() : this.host.getAssignedSwipeEnds()
        const path = event.composedPath()
        const action = slotList.find((el) => path.includes(el)) ?? null
        if (!action) {
            return
        }
        this.host.dispatchEvent(new CustomEvent<IMDCListItemSwipeActionDetail>(
            ListItemSwipeActionEvent,
            {
                detail: { item: this.host as unknown as IMDCListItem, side, action, trigger: 'click' },
                bubbles: true,
                composed: true,
            }
        ))
    }

    public readonly handleTextSwipeClick = (event: Event): void => {
        if (this.consumeSuppressedClick(event)) {
            return
        }
        if (this.host.swipeState !== 'closed') {
            event.preventDefault()
            this.closeSwipe()
        }
    }

    public readonly handlePointerDown = (event: PointerEvent): void => {
        if (!this.host.hasSwipeActions || this.host.isDisabledOrSoftDisabled || this.host.swipeDisabled) {
            return
        }
        if (event.pointerType === 'mouse' && event.button !== 0) {
            return
        }
        this.measureSwipeTracks()
        const gap = this.getSwipeGap()
        const dir = this.getDirectionSign()
        let startLogicalOffset = 0
        if (this.host.swipeState === 'open-start') {
            startLogicalOffset = this.cachedSwipeStartWidth + gap
        } else if (this.host.swipeState === 'open-end') {
            startLogicalOffset = -(this.cachedSwipeEndWidth + gap)
        }
        const startedOpenSide: ListSwipeSide | null =
            this.host.swipeState === 'open-start' ? 'start' : this.host.swipeState === 'open-end' ? 'end' : null

        this.pointerDrag = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            samples: [{ x: event.clientX, t: performance.now() }],
            startLogicalOffset,
            currentLogicalOffset: startLogicalOffset,
            startedOpenSide,
            engaging: false,
        }
        // Store physical direction multiplier on drag update via dir.
        this.host.style?.setProperty('--_swipe-dir', `${dir}`)
    }

    public readonly handlePointerMove = (event: PointerEvent): void => {
        const drag = this.pointerDrag
        if (!drag || event.pointerId !== drag.pointerId) {
            return
        }
        const dx = event.clientX - drag.startX
        const dy = event.clientY - drag.startY

        if (!drag.engaging) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
                return
            }
            if (Math.abs(dy) >= Math.abs(dx)) {
                // Vertical scroll gesture wins; abandon horizontal drag.
                this.pointerDrag = null
                return
            }
            drag.engaging = true
            this.suppressNextClick = true
            this.setDragState(true, this.primaryReady, this.dragActiveSide)
            this.syncAttributes()
            if (event.isTrusted) {
                this.host.getSwipeRowElement()?.setPointerCapture?.(drag.pointerId)
            }
        }

        const now = performance.now()
        const dir = this.getDirectionSign()
        drag.samples.push({ x: event.clientX, t: now })
        while (drag.samples.length > 2 && now - drag.samples[0].t > 100) {
            drag.samples.shift()
        }

        const gap = this.getSwipeGap()
        const logicalDelta = dx * dir
        const candidate = drag.startLogicalOffset + logicalDelta
        const rowWidth = this.host.getSwipeRowElement()?.getBoundingClientRect().width ?? 320

        let clamped = 0
        let activeSide: ListSwipeSide | null = null
        let primaryReady = false

        if (candidate > 0 && this.host.hasSwipeStart) {
            activeSide = 'start'
            const result = this.resolveSideClamp(candidate, 'start', this.cachedSwipeStartWidth, gap, rowWidth, drag.startedOpenSide)
            clamped = result.absClamped
            primaryReady = result.primaryReady
        } else if (candidate < 0 && this.host.hasSwipeEnd) {
            activeSide = 'end'
            const result = this.resolveSideClamp(-candidate, 'end', this.cachedSwipeEndWidth, gap, rowWidth, drag.startedOpenSide)
            clamped = -result.absClamped
            primaryReady = result.primaryReady
        }

        drag.currentLogicalOffset = clamped
        this.setDragState(this.swiping, primaryReady, activeSide)
        this.syncAttributes()
        this.maybeVibrateOnExpandedPrimaryReady()
        this.applyDragStyles(clamped, gap)
    }

    public readonly handlePointerUp = (event: PointerEvent): void => {
        const drag = this.pointerDrag
        if (!drag || event.pointerId !== drag.pointerId) {
            return
        }
        this.pointerDrag = null
        if (!drag.engaging) {
            return
        }

        const swipeRow = this.host.getSwipeRowElement()
        if (event.isTrusted && swipeRow?.hasPointerCapture?.(drag.pointerId)) {
            swipeRow.releasePointerCapture(drag.pointerId)
        }

        const gap = this.getSwipeGap()
        const offset = drag.currentLogicalOffset
        const side: ListSwipeSide | null = offset > 0 ? 'start' : offset < 0 ? 'end' : null
        const intrinsic = side === 'start' ? this.cachedSwipeStartWidth : side === 'end' ? this.cachedSwipeEndWidth : 0

        let nextState: ListSwipeState = 'closed'
        let committedPrimary = false

        if (side && this.primaryReady) {
            committedPrimary = true
            nextState = 'closed'
        } else if (side && intrinsic > 0) {
            nextState = this.resolveSnapState(side, Math.abs(offset), intrinsic + gap, drag.samples)
        }

        // Flush layout once with [swiping] removed so snap animates from current offset.
        this.setDragState(false, false, null)
        this.syncAttributes()
        this.setSwipeState(nextState)
        void swipeRow?.offsetWidth
        this.clearDragStyles()

        if (committedPrimary && side) {
            const action = this.getPrimaryActionElement(side)
            this.host.dispatchEvent(new CustomEvent<IMDCListItemSwipeActionDetail>(
                ListItemSwipeActionEvent,
                {
                    detail: { item: this.host as unknown as IMDCListItem, side, action, trigger: 'swipe' },
                    bubbles: true,
                    composed: true,
                }
            ))
        }

        // Clear click suppression after browser's synchronous click tick.
        queueMicrotask(() => {
            setTimeout(() => {
                this.suppressNextClick = false
            }, 0)
        })
    }

    public readonly handlePointerCancel = (event: PointerEvent): void => {
        const drag = this.pointerDrag
        if (!drag || event.pointerId !== drag.pointerId) {
            return
        }
        this.pointerDrag = null
        if (!drag.engaging) {
            return
        }
        this.setDragState(false, false, null)
        this.suppressNextClick = false
        this.syncAttributes()
        void this.host.getSwipeRowElement()?.offsetWidth
        this.clearDragStyles()
    }

    private setDragState(swiping: boolean, primaryReady: boolean, dragActiveSide: ListSwipeSide | null): void {
        if (
            this.swiping !== swiping ||
            this.primaryReady !== primaryReady ||
            this.dragActiveSide !== dragActiveSide
        ) {
            this.swiping = swiping
            this.primaryReady = primaryReady
            this.dragActiveSide = dragActiveSide
            this.host.requestUpdate()
        }
    }

    private handleSwipeSlotChange(side: ListSwipeSide): void {
        const items = side === 'start' ? this.host.getAssignedSwipeStarts() : this.host.getAssignedSwipeEnds()
        const hasItems = items.length > 0
        if (side === 'start') {
            this.host.hasSwipeStart = hasItems
        } else {
            this.host.hasSwipeEnd = hasItems
        }
        const primary = side === 'start' ? items[0] : items[items.length - 1]
        for (const item of items) {
            item.toggleAttribute('data-swipe-primary', item === primary)
        }
        const expectedOpen: ListSwipeState = side === 'start' ? 'open-start' : 'open-end'
        if (!hasItems && this.host.swipeState === expectedOpen) {
            this.closeSwipe()
        }
        this.measureSwipeTracks()
    }

    private setSwipeState(nextState: ListSwipeState): void {
        const previousState = this.host.swipeState
        if (previousState === nextState) {
            return
        }
        this.host.swipeState = nextState
        this.host.dispatchEvent(new CustomEvent<IMDCListItemSwipeChangeDetail>(
            ListItemSwipeChangeEvent,
            {
                detail: { item: this.host as unknown as IMDCListItem, state: nextState, previousState },
                bubbles: true,
                composed: true,
            }
        ))
    }

    private getDirectionSign(): 1 | -1 {
        if (isServer || typeof getComputedStyle !== 'function') {
            return 1
        }
        return getComputedStyle(this.host).direction === 'rtl' ? -1 : 1
    }

    private getSwipeGap(): number {
        if (isServer || typeof getComputedStyle !== 'function') {
            return 4
        }
        const raw = parseFloat(getComputedStyle(this.host).getPropertyValue('--_enabled-swipe-gap'))
        return Number.isFinite(raw) ? raw : 4
    }

    private measureTrack(track: HTMLElement | null, cssVar: string): number {
        if (!track) {
            return 0
        }
        const container = track.parentElement
        container?.classList.add('measuring')
        const width = Math.ceil(track.scrollWidth || track.getBoundingClientRect().width)
        container?.classList.remove('measuring')
        this.host.style.setProperty(cssVar, `${width}px`)
        return width
    }

    private resolveSideClamp(
        absCandidate: number,
        side: ListSwipeSide,
        intrinsicWidth: number,
        gap: number,
        rowWidth: number,
        startedOpenSide: ListSwipeSide | null,
    ) {
        const maxOpen = intrinsicWidth + gap
        if (absCandidate <= maxOpen) {
            return { absClamped: absCandidate, primaryReady: false }
        }
        const over = absCandidate - maxOpen
        if (this.host.swipePrimaryMode === 'none') {
            const maxOvershoot = 48
            return {
                absClamped: maxOpen + (maxOvershoot * over) / (over + 160),
                primaryReady: false,
            }
        }
        const commitThreshold = Math.max(maxOpen + 56, rowWidth * 0.55)
        const maxExtent = Math.max(commitThreshold + 40, maxOpen + 112)
        const allowPrimary =
            this.host.swipePrimaryMode === 'direct' ||
            (this.host.swipePrimaryMode === 'indirect' && startedOpenSide === side)
        return {
            absClamped: maxOpen + Math.min(over, maxExtent - maxOpen) * 0.65,
            primaryReady: allowPrimary && absCandidate >= commitThreshold,
        }
    }

    private resolveSnapState(
        side: ListSwipeSide,
        absOffset: number,
        targetOpen: number,
        samples: Array<{ x: number; t: number }>,
    ): ListSwipeState {
        const now = performance.now()
        const lastSample = samples[samples.length - 1]
        const firstSample = samples[0]
        const dtSinceLastMove = lastSample ? now - lastSample.t : Infinity
        let effectiveVx = 0
        if (dtSinceLastMove <= 80 && samples.length >= 2) {
            const dir = this.getDirectionSign()
            const totalDx = (lastSample.x - firstSample.x) * dir
            if (Math.abs(totalDx) >= 8) {
                effectiveVx = totalDx / Math.max(1, lastSample.t - firstSample.t)
            }
        }
        const openingVelocity = side === 'start' ? effectiveVx : -effectiveVx
        const openState: ListSwipeState = side === 'start' ? 'open-start' : 'open-end'
        if (openingVelocity > 0.35 && absOffset > 16) {
            return openState
        }
        if (openingVelocity < -0.35 && absOffset < targetOpen) {
            return 'closed'
        }
        if (absOffset >= targetOpen * 0.5) {
            return openState
        }
        return 'closed'
    }

    private setSideDragStyles(
        side: ListSwipeSide,
        width: string,
        gap: string,
        opacity: string,
        iconOpacity: string,
    ): void {
        this.host.style.setProperty(`--_swipe-drag-${side}-width`, width)
        this.host.style.setProperty(`--_swipe-drag-${side}-gap`, gap)
        this.host.style.setProperty(`--_swipe-drag-${side}-opacity`, opacity)
        this.host.style.setProperty(`--_swipe-drag-${side}-icon-opacity`, iconOpacity)
    }

    private applyDragStyles(logicalOffset: number, gap: number): void {
        if (!this.host.style) {
            return
        }
        const dir = this.getDirectionSign()
        if (logicalOffset > 0) {
            const { revealWidth, appliedGap, opacity, iconOpacity } = computeRevealMetrics(
                logicalOffset,
                this.host.getAssignedSwipeStarts().length,
                this.cachedSwipeStartWidth,
                gap,
            )
            this.setSideDragStyles('start', `${revealWidth}px`, `${appliedGap}px`, `${opacity}`, `${iconOpacity}`)
            this.setSideDragStyles('end', '0px', '0px', '0', '0')
            this.host.style.setProperty('--_swipe-content-extra', `${logicalOffset}px`)
            this.host.style.setProperty('--_swipe-content-shift', '0px')
        } else if (logicalOffset < 0) {
            const absOffset = -logicalOffset
            const { revealWidth, appliedGap, opacity, iconOpacity } = computeRevealMetrics(
                absOffset,
                this.host.getAssignedSwipeEnds().length,
                this.cachedSwipeEndWidth,
                gap,
            )
            this.setSideDragStyles('end', `${revealWidth}px`, `${appliedGap}px`, `${opacity}`, `${iconOpacity}`)
            this.setSideDragStyles('start', '0px', '0px', '0', '0')
            this.host.style.setProperty('--_swipe-content-extra', `${absOffset}px`)
            this.host.style.setProperty('--_swipe-content-shift', `${-dir * absOffset}px`)
        } else {
            // Keep explicit 0px overrides while dragging so open-* host rules do not bleed through.
            this.setSideDragStyles('start', '0px', '0px', '0', '0')
            this.setSideDragStyles('end', '0px', '0px', '0', '0')
            this.host.style.setProperty('--_swipe-content-extra', '0px')
            this.host.style.setProperty('--_swipe-content-shift', '0px')
        }
    }

    private clearDragStyles(): void {
        if (!this.host.style) {
            return
        }
        for (const prop of DragStyleProperties) {
            this.host.style.removeProperty(prop)
        }
    }

    private getPrimaryActionElement(side: ListSwipeSide): HTMLElement | null {
        if (side === 'start') {
            return this.host.getAssignedSwipeStarts()[0] ?? null
        }
        const ends = this.host.getAssignedSwipeEnds()
        return ends[ends.length - 1] ?? null
    }
}
