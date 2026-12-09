/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { LitElement } from 'lit'

export const SpatialPanelTone = {
    Surface: 'surface',
    SurfaceDim: 'surface-dim',
    SurfaceBright: 'surface-bright',
    SurfaceContainerLowest: 'surface-container-lowest',
    SurfaceContainerLow: 'surface-container-low',
    SurfaceContainer: 'surface-container',
    SurfaceContainerHigh: 'surface-container-high',
    SurfaceContainerHighest: 'surface-container-highest',
} as const
export type SpatialPanelTone = (typeof SpatialPanelTone)[keyof typeof SpatialPanelTone]

export const SpatialPanelShape = {
    Medium: 'medium',
    Large: 'large',
    ExtraLarge: 'extra-large',
    Full: 'full',
} as const
export type SpatialPanelShape = (typeof SpatialPanelShape)[keyof typeof SpatialPanelShape]

export const SpatialElevationLevels = [0, 1, 2, 3, 4, 5] as const
export type SpatialElevationLevel = (typeof SpatialElevationLevels)[number]

export const SpatialDomOverlayTypes = {
    Screen: 'screen',
    Floating: 'floating',
    HeadLocked: 'head-locked',
} as const
export type SpatialDomOverlayType = (typeof SpatialDomOverlayTypes)[keyof typeof SpatialDomOverlayTypes]

export const SpatialPanelMoveEvent = 'spatial-panel-move'
export const SpatialPanelResizeEvent = 'spatial-panel-resize'
export const SpatialPanelXrChangeEvent = 'spatial-panel-xr-change'

export interface ISpatialPanelMoveDetail {
    x: number
    y: number
}

export interface ISpatialPanelResizeDetail {
    width: number
    height: number
}

export interface ISpatialPanelXrChangeDetail {
    xrActive: boolean
    domOverlayType: SpatialDomOverlayType | null
    session: IXRSessionLike | null
}

/**
 * Structural subset of the WebXR `XRDOMOverlayState` interface.
 */
export interface IXRDomOverlayState {
    readonly type: SpatialDomOverlayType
}

/**
 * Structural subset of the WebXR `XRSession` interface so `@sandlada/mdc`
 * accepts native `XRSession` instances without requiring `@types/webxr`.
 */
export interface IXRSessionLike extends EventTarget {
    readonly domOverlayState?: IXRDomOverlayState | null
    end(): Promise<void>
}

/**
 * Structural subset of `navigator.xr` (`XRSystem`).
 */
export interface IXRSystemLike extends EventTarget {
    isSessionSupported(mode: string): Promise<boolean>
}

export interface IMDCSpatialPanelAttributes {
    tone: SpatialPanelTone
    shape: SpatialPanelShape
    elevation: SpatialElevationLevel
    movable: boolean
    resizable: boolean
    x: number
    y: number
    width: number | null
    height: number | null
    minWidth: number
    minHeight: number
    maxWidth: number
    maxHeight: number
    panelTitle: string
    xrActive: boolean
    domOverlayType: SpatialDomOverlayType | null
}

export interface IMDCSpatialPanelEvents {
    'spatial-panel-move': CustomEvent<ISpatialPanelMoveDetail>
    'spatial-panel-resize': CustomEvent<ISpatialPanelResizeDetail>
    'spatial-panel-xr-change': CustomEvent<ISpatialPanelXrChangeDetail>
}

export interface IMDCSpatialPanel extends LitElement, IMDCSpatialPanelAttributes {
    session: IXRSessionLike | null
    readonly xrSupported: boolean
    attachSession(session: IXRSessionLike | null): void
    resetPosition(): void
}
