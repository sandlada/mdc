/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { isServer, type ReactiveController, type ReactiveControllerHost } from 'lit'
import { SliderDirection, SliderType } from '../slider.interface'
import {
    clamp,
    computeStepDelta,
    fractionToValue,
    getEffectiveMinSeparation,
    getSafeBounds,
    snapRangeBound,
    toVisualFraction,
    valueToFraction,
} from './slider-math'
import {
    CoincidentUnlockPx,
    DefaultNominalLength,
    EdgeInset,
    type ThumbId,
    TouchTargetRadius,
    thumbCenterPx,
} from './slider-metrics'

export interface ISliderInteractionHost extends ReactiveControllerHost, HTMLElement {
    readonly min: number
    readonly max: number
    readonly step: number
    readonly minSeparation: number
    readonly type: SliderType
    readonly direction: SliderDirection
    readonly reversed: boolean
    readonly disabled: boolean
    readonly isDisabledOrSoftDisabled: boolean
    readonly value: number
    readonly valueStart: number
    readonly valueEnd: number
    hoveredThumb: ThumbId | null
    pressedThumb: ThumbId | null
    focusedThumb: ThumbId | null
    trackLength: number
    getContainerElement(): HTMLDivElement | null
    getThumbElement(thumb: ThumbId): HTMLDivElement | null
    applyThumbValue(thumb: ThumbId, rawValue: number): boolean
    emitInteractionEvent(name: 'input' | 'change'): void
}

interface IDragStartSnapshot {
    value     : number
    valueStart: number
    valueEnd  : number
}

/**
 * Lit `ReactiveController` managing pointer drag/hover tracking, coincident range-thumb
 * disambiguation, keyboard navigation, and focus-visible state for `mdc-slider`.
 */
export class SliderInteractionController implements ReactiveController {
    private readonly host: ISliderInteractionHost
    private activePointerId: number | null = null
    private dragStartSnapshot: IDragStartSnapshot | null = null
    private pendingCoincidentDrag: { anchorClientPos: number } | null = null

    public constructor(host: ISliderInteractionHost) {
        this.host = host
        host.addController(this)
    }

    public hostDisconnected(): void {
        this.reset()
    }

    public reset(): void {
        this.activePointerId = null
        this.pendingCoincidentDrag = null
        this.dragStartSnapshot = null
    }

    public isRtlHorizontal(): boolean {
        if (this.host.direction === SliderDirection.Vertical || isServer) return false
        return getComputedStyle(this.host).direction === 'rtl'
    }

    private pointerClientCoord(event: PointerEvent): number {
        return this.host.direction === SliderDirection.Vertical ? event.clientY : event.clientX
    }

    private clientEventToValue(event: PointerEvent): number {
        const container = this.host.getContainerElement()
        if (!container) return this.host.value

        const rect = container.getBoundingClientRect()
        const isVertical = this.host.direction === SliderDirection.Vertical
        const length = isVertical ? rect.height : rect.width
        if (length <= 0) return this.host.value

        const travel = Math.max(1, length - 2 * EdgeInset)
        let visualOffset: number
        if (isVertical) {
            visualOffset = rect.bottom - event.clientY - EdgeInset
        } else if (this.isRtlHorizontal()) {
            visualOffset = rect.right - event.clientX - EdgeInset
        } else {
            visualOffset = event.clientX - rect.left - EdgeInset
        }

        const vf = clamp(0, 1)(visualOffset / travel)
        const logicalFraction = this.host.reversed ? 1 - vf : vf
        return fractionToValue(this.host.min, this.host.max, this.host.step)(logicalFraction)
    }

    private clientEventToVisualPx(event: PointerEvent): number {
        const container = this.host.getContainerElement()
        if (!container) return 0
        const rect = container.getBoundingClientRect()
        if (this.host.direction === SliderDirection.Vertical) {
            return rect.bottom - event.clientY
        }
        return this.isRtlHorizontal() ? rect.right - event.clientX : event.clientX - rect.left
    }

    public handlePointerDown(event: PointerEvent): void {
        if (this.host.isDisabledOrSoftDisabled || event.button !== 0) return
        const container = this.host.getContainerElement()
        if (!container) return

        event.preventDefault()
        this.activePointerId = event.pointerId
        container.setPointerCapture(event.pointerId)

        this.dragStartSnapshot = {
            value: this.host.value,
            valueStart: this.host.valueStart,
            valueEnd: this.host.valueEnd,
        }
        this.pendingCoincidentDrag = null

        const rect = container.getBoundingClientRect()
        const length = this.host.direction === SliderDirection.Vertical ? rect.height : rect.width
        if (length > 0) {
            this.host.trackLength = length
        }

        const effectiveLength = this.host.trackLength > 0 ? this.host.trackLength : DefaultNominalLength
        const pointerPx = this.clientEventToVisualPx(event)
        const clickedValue = this.clientEventToValue(event)

        if (this.host.type === SliderType.Range) {
            const startVf = toVisualFraction(this.host.reversed)(
                valueToFraction(this.host.min, this.host.max)(this.host.valueStart),
            )
            const endVf = toVisualFraction(this.host.reversed)(
                valueToFraction(this.host.min, this.host.max)(this.host.valueEnd),
            )
            const startCenter = thumbCenterPx(startVf, effectiveLength)
            const endCenter = thumbCenterPx(endVf, effectiveLength)

            if (this.host.valueStart === this.host.valueEnd && Math.abs(pointerPx - startCenter) <= TouchTargetRadius) {
                this.pendingCoincidentDrag = { anchorClientPos: this.pointerClientCoord(event) }
                const fallbackThumb: ThumbId =
                    this.host.valueEnd >= this.host.max
                        ? 'start'
                        : (this.host.valueStart <= this.host.min ? 'end' : (this.host.focusedThumb ?? 'end'))
                this.host.pressedThumb = fallbackThumb
                this.host.hoveredThumb = fallbackThumb
                this.host.getThumbElement(fallbackThumb)?.focus({ preventScroll: true })
                return
            }

            const distStart = Math.abs(pointerPx - startCenter)
            const distEnd = Math.abs(pointerPx - endCenter)
            let targetThumb: ThumbId
            if (Math.abs(distStart - distEnd) < 0.5) {
                if (clickedValue > this.host.valueEnd) {
                    targetThumb = 'end'
                } else if (clickedValue < this.host.valueStart) {
                    targetThumb = 'start'
                } else {
                    targetThumb = this.host.focusedThumb ?? 'start'
                }
            } else {
                targetThumb = distStart < distEnd ? 'start' : 'end'
            }

            this.host.pressedThumb = targetThumb
            this.host.hoveredThumb = targetThumb
            this.host.getThumbElement(targetThumb)?.focus({ preventScroll: true })
            if (this.host.applyThumbValue(targetThumb, clickedValue)) {
                this.host.emitInteractionEvent('input')
            }
            return
        }

        this.host.pressedThumb = 'end'
        this.host.hoveredThumb = 'end'
        this.host.getThumbElement('end')?.focus({ preventScroll: true })
        if (this.host.applyThumbValue('end', clickedValue)) {
            this.host.emitInteractionEvent('input')
        }
    }

    public handlePointerMove(event: PointerEvent): void {
        if (this.host.isDisabledOrSoftDisabled) {
            this.host.hoveredThumb = null
            return
        }

        const container = this.host.getContainerElement()
        if (!container) return

        if (this.activePointerId === event.pointerId && this.host.pressedThumb) {
            if (this.pendingCoincidentDrag) {
                const delta = this.pointerClientCoord(event) - this.pendingCoincidentDrag.anchorClientPos
                if (Math.abs(delta) < CoincidentUnlockPx) return

                const isVertical = this.host.direction === SliderDirection.Vertical
                const isRtl = this.isRtlHorizontal()
                let towardVisualEnd = isVertical ? delta < 0 : (isRtl ? delta < 0 : delta > 0)
                if (this.host.reversed) {
                    towardVisualEnd = !towardVisualEnd
                }

                const resolvedThumb: ThumbId = towardVisualEnd ? 'end' : 'start'
                this.pendingCoincidentDrag = null
                this.host.pressedThumb = resolvedThumb
                this.host.hoveredThumb = resolvedThumb
                this.host.getThumbElement(resolvedThumb)?.focus({ preventScroll: true })
            }

            const nextValue = this.clientEventToValue(event)
            if (this.host.applyThumbValue(this.host.pressedThumb, nextValue)) {
                this.host.emitInteractionEvent('input')
            }
            return
        }

        // Hover tracking across 48px touch target around each thumb
        const rect = container.getBoundingClientRect()
        const length = this.host.direction === SliderDirection.Vertical ? rect.height : rect.width
        if (length <= 0) return

        const pointerPx = this.clientEventToVisualPx(event)
        const endVf = toVisualFraction(this.host.reversed)(
            valueToFraction(this.host.min, this.host.max)(
                this.host.type === SliderType.Range ? this.host.valueEnd : this.host.value,
            ),
        )
        const endCenter = thumbCenterPx(endVf, length)
        const distEnd = Math.abs(pointerPx - endCenter)

        if (this.host.type === SliderType.Range) {
            const startVf = toVisualFraction(this.host.reversed)(
                valueToFraction(this.host.min, this.host.max)(this.host.valueStart),
            )
            const startCenter = thumbCenterPx(startVf, length)
            const distStart = Math.abs(pointerPx - startCenter)
            if (Math.abs(distStart - distEnd) < 0.5 && distStart <= TouchTargetRadius) {
                this.host.hoveredThumb = this.host.focusedThumb ?? 'start'
            } else if (distStart <= TouchTargetRadius && distStart <= distEnd) {
                this.host.hoveredThumb = 'start'
            } else if (distEnd <= TouchTargetRadius) {
                this.host.hoveredThumb = 'end'
            } else {
                this.host.hoveredThumb = null
            }
            return
        }

        this.host.hoveredThumb = distEnd <= TouchTargetRadius ? 'end' : null
    }

    public handlePointerUp(event: PointerEvent): void {
        if (this.activePointerId !== event.pointerId) return
        const container = this.host.getContainerElement()
        if (container && container.hasPointerCapture(event.pointerId)) {
            container.releasePointerCapture(event.pointerId)
        }

        const snapshot = this.dragStartSnapshot
        this.activePointerId = null
        this.host.pressedThumb = null
        this.pendingCoincidentDrag = null
        this.dragStartSnapshot = null

        if (snapshot) {
            const changed =
                snapshot.value !== this.host.value ||
                snapshot.valueStart !== this.host.valueStart ||
                snapshot.valueEnd !== this.host.valueEnd
            if (changed) {
                this.host.emitInteractionEvent('change')
            }
        }
    }

    public handlePointerLeave(): void {
        if (this.activePointerId === null) {
            this.host.hoveredThumb = null
        }
    }

    public handleThumbFocusIn(thumb: ThumbId, event: FocusEvent): void {
        if (this.host.disabled) return
        const target = event.currentTarget as HTMLElement
        if (target.matches(':focus-visible')) {
            this.host.focusedThumb = thumb
        }
    }

    public handleThumbFocusOut(thumb: ThumbId): void {
        if (this.host.focusedThumb === thumb) {
            this.host.focusedThumb = null
        }
    }

    public handleThumbKeyDown(thumb: ThumbId, event: KeyboardEvent): void {
        if (this.host.isDisabledOrSoftDisabled) return

        const delta = computeStepDelta(this.host.min, this.host.max, this.host.step)
        const bigDelta = Math.max(delta, (this.host.max - this.host.min) / 10)
        const isVertical = this.host.direction === SliderDirection.Vertical
        const isRtl = this.isRtlHorizontal()
        const hDir = (isRtl ? -1 : 1) * (this.host.reversed ? -1 : 1)
        const vDir = this.host.reversed ? -1 : 1

        const currentVal = this.host.type === SliderType.Range
            ? (thumb === 'start' ? this.host.valueStart : this.host.valueEnd)
            : this.host.value

        let nextVal: number | null = null
        switch (event.key) {
            case 'ArrowRight':
                nextVal = currentVal + (isVertical ? 1 : hDir) * delta
                break
            case 'ArrowLeft':
                nextVal = currentVal - (isVertical ? 1 : hDir) * delta
                break
            case 'ArrowUp':
                nextVal = currentVal + vDir * delta
                break
            case 'ArrowDown':
                nextVal = currentVal - vDir * delta
                break
            case 'PageUp':
                nextVal = currentVal + (isVertical ? vDir : hDir) * bigDelta
                break
            case 'PageDown':
                nextVal = currentVal - (isVertical ? vDir : hDir) * bigDelta
                break
            case 'Home': {
                const { safeMin, safeMax } = getSafeBounds(this.host.min, this.host.max)
                const minSep = getEffectiveMinSeparation(this.host.minSeparation, safeMin, safeMax)
                nextVal = this.host.type === SliderType.Range && thumb === 'end'
                    ? snapRangeBound(safeMin, safeMax, this.host.step, this.host.valueStart + minSep, 'ceil')
                    : safeMin
                break
            }
            case 'End': {
                const { safeMin, safeMax } = getSafeBounds(this.host.min, this.host.max)
                const minSep = getEffectiveMinSeparation(this.host.minSeparation, safeMin, safeMax)
                nextVal = this.host.type === SliderType.Range && thumb === 'start'
                    ? snapRangeBound(safeMin, safeMax, this.host.step, this.host.valueEnd - minSep, 'floor')
                    : safeMax
                break
            }
            default:
                return
        }

        event.preventDefault()
        this.host.focusedThumb = thumb
        if (this.host.applyThumbValue(thumb, nextVal)) {
            this.host.emitInteractionEvent('input')
            this.host.emitInteractionEvent('change')
        }
    }
}
