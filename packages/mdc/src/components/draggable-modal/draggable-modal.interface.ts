/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { LitElement } from 'lit'

export const PositioningModes = {
    Absolute: 'absolute',
    Fixed: 'fixed',
} as const
export type PositioningMode = (typeof PositioningModes)[keyof typeof PositioningModes]

export interface IDraggableModalControllerConfig {
    initialX?: number
    initialY?: number
    positioningMode?: PositioningMode
    boundaryProtection?: boolean
}

export interface IMDCDraggableModalAttributes {
    boundaryProtection: boolean
    position: PositioningMode
}

export interface IMDCDraggableModal extends LitElement, IMDCDraggableModalAttributes {}
