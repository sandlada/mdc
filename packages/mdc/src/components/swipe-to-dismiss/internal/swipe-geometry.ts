/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { SwipeToDismissValue, type SwipeToDismissDirection } from '../swipe-to-dismiss.interface'

export interface IClampSwipeOffsetOptions {
    readonly enableStartToEnd: boolean
    readonly enableEndToStart: boolean
    readonly isRtl: boolean
    readonly maxOffset: number
}

export interface ICommitSwipeOptions {
    readonly width: number
    readonly dismissThreshold: number
    readonly velocityThreshold: number
}

const assertFiniteNumber = (name: string, value: number): void => {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new Error(`swipe-geometry: "${name}" must be a finite number, got ${String(value)}`)
    }
}

const assertNonNegativeFinite = (name: string, value: number): void => {
    assertFiniteNumber(name, value)
    if (value < 0) {
        throw new Error(`swipe-geometry: "${name}" must be >= 0, got ${value}`)
    }
}

const assertDismissThreshold = (threshold: number): void => {
    assertFiniteNumber('dismissThreshold', threshold)
    if (threshold <= 0 || threshold > 1) {
        throw new Error(`swipe-geometry: "dismissThreshold" must be in (0, 1], got ${threshold}`)
    }
}

const assertVelocityThreshold = (threshold: number): void => {
    assertFiniteNumber('velocityThreshold', threshold)
    if (threshold <= 0) {
        throw new Error(`swipe-geometry: "velocityThreshold" must be > 0, got ${threshold}`)
    }
}

const assertDirection = (direction: string): SwipeToDismissDirection => {
    if (direction !== SwipeToDismissValue.StartToEnd && direction !== SwipeToDismissValue.EndToStart) {
        throw new Error(
            `swipe-geometry: invalid direction "${String(direction)}", expected "${SwipeToDismissValue.StartToEnd}" or "${SwipeToDismissValue.EndToStart}"`,
        )
    }
    return direction
}

/**
 * Resolves a physical horizontal pointer delta (`deltaX`) into a logical
 * RTL-aware swipe direction (`'start-to-end'`, `'end-to-start'`, or `null`).
 */
export const resolveLogicalDirection =
    (isRtl: boolean) =>
    (deltaX: number): SwipeToDismissDirection | null => {
        assertFiniteNumber('deltaX', deltaX)
        if (deltaX === 0) return null
        const isPositive = deltaX > 0
        if (isRtl) {
            return isPositive ? SwipeToDismissValue.EndToStart : SwipeToDismissValue.StartToEnd
        }
        return isPositive ? SwipeToDismissValue.StartToEnd : SwipeToDismissValue.EndToStart
    }

/**
 * Clamps a raw horizontal delta against enabled logical directions (strictly `0`
 * for disabled directions) and `[-maxOffset, maxOffset]`.
 */
export const clampSwipeOffset = (options: IClampSwipeOffsetOptions) => {
    const { enableStartToEnd, enableEndToStart, isRtl, maxOffset } = options
    assertNonNegativeFinite('maxOffset', maxOffset)
    const resolveDirection = resolveLogicalDirection(isRtl)

    return (rawDeltaX: number): number => {
        assertFiniteNumber('rawDeltaX', rawDeltaX)
        const direction = resolveDirection(rawDeltaX)
        if (direction === null) return 0
        if (direction === SwipeToDismissValue.StartToEnd && !enableStartToEnd) return 0
        if (direction === SwipeToDismissValue.EndToStart && !enableEndToStart) return 0
        return Math.min(maxOffset, Math.max(-maxOffset, rawDeltaX))
    }
}

/**
 * Determines whether a swipe release should commit to a dismiss based on
 * distance fraction (`|offset| / width >= dismissThreshold`) or directional
 * fling velocity (`|velocityPxPerMs| >= velocityThreshold` aligned with `offset`).
 */
export const shouldCommitSwipe = (options: ICommitSwipeOptions) => {
    const { width, dismissThreshold, velocityThreshold } = options
    assertNonNegativeFinite('width', width)
    assertDismissThreshold(dismissThreshold)
    assertVelocityThreshold(velocityThreshold)

    return (offset: number, velocityPxPerMs: number): boolean => {
        assertFiniteNumber('offset', offset)
        assertFiniteNumber('velocityPxPerMs', velocityPxPerMs)
        if (offset === 0 || width === 0) return false

        const distanceReached = Math.abs(offset) / width >= dismissThreshold
        const sameDirectionVelocity = Math.sign(velocityPxPerMs) === Math.sign(offset)
        const velocityReached = sameDirectionVelocity && Math.abs(velocityPxPerMs) >= velocityThreshold
        return distanceReached || velocityReached
    }
}

/**
 * Computes the physical X exit translation (in px) for a logical dismiss direction,
 * accounting for RTL writing direction.
 */
export const resolveExitOffset = (isRtl: boolean, width: number) => {
    assertNonNegativeFinite('width', width)
    return (direction: SwipeToDismissDirection): number => {
        const validDirection = assertDirection(direction)
        if (validDirection === SwipeToDismissValue.StartToEnd) {
            return isRtl ? -width : width
        }
        return isRtl ? width : -width
    }
}
