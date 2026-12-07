/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { LitElement } from 'lit'
import type { MotionScheme } from '../../utils/motion'

export const SwipeToDismissValue = {
    Settled: 'settled',
    StartToEnd: 'start-to-end',
    EndToStart: 'end-to-start',
} as const
export type SwipeToDismissValue = (typeof SwipeToDismissValue)[keyof typeof SwipeToDismissValue]

export type SwipeToDismissDirection =
    | typeof SwipeToDismissValue.StartToEnd
    | typeof SwipeToDismissValue.EndToStart

export interface ISwipeToDismissStartDetail {
    direction: SwipeToDismissDirection | null
}

export interface ISwipeToDismissProgressDetail {
    direction: SwipeToDismissDirection | null
    offset: number
    progress: number
    thresholdReached: boolean
}

export interface ISwipeToDismissEventDetail {
    direction: SwipeToDismissDirection
    value: SwipeToDismissDirection
}

export interface IMDCSwipeToDismissAttributes {
    value: SwipeToDismissValue
    enableStartToEnd: boolean
    enableEndToStart: boolean
    dismissThreshold: number
    velocityThreshold: number
    collapseOnDismiss: boolean
    disabled: boolean
    quick: boolean
    motionScheme?: MotionScheme
}

export interface IMDCSwipeToDismissEvents {
    'swipe-start': CustomEvent<ISwipeToDismissStartDetail>
    'swipe-progress': CustomEvent<ISwipeToDismissProgressDetail>
    'swipe-dismiss': CustomEvent<ISwipeToDismissEventDetail>
    'swipe-dismissed': CustomEvent<ISwipeToDismissEventDetail>
    'swipe-reset': CustomEvent<Record<string, never>>
}

export interface IMDCSwipeToDismiss extends LitElement, IMDCSwipeToDismissAttributes {
    dismiss(direction: SwipeToDismissDirection): Promise<boolean>
    reset(): Promise<void>
}
