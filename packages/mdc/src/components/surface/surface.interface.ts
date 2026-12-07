/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { LitElement } from 'lit'
import type { IMixinDisabledCursorAttributes, IMixinSoftDisabledAttributes } from '../../utils/behaviors'
import type { IMixinElevationAttributes } from '../elevation/elevation-options.mixin'
import type { IMixinFocusRingAttributes } from '../focus-ring/focus-ring-options.mixin'
import type { IMixinRippleAttributes } from '../ripple/ripple-options.mixin'

export const SurfaceTone = {
    Surface: 'surface',
    SurfaceDim: 'surface-dim',
    SurfaceBright: 'surface-bright',
    SurfaceContainerLowest: 'surface-container-lowest',
    SurfaceContainerLow: 'surface-container-low',
    SurfaceContainer: 'surface-container',
    SurfaceContainerHigh: 'surface-container-high',
    SurfaceContainerHighest: 'surface-container-highest',
    Primary: 'primary',
    PrimaryContainer: 'primary-container',
    Secondary: 'secondary',
    SecondaryContainer: 'secondary-container',
    Tertiary: 'tertiary',
    TertiaryContainer: 'tertiary-container',
    Error: 'error',
    ErrorContainer: 'error-container',
    InverseSurface: 'inverse-surface',
    Transparent: 'transparent',
} as const
export type SurfaceTone = (typeof SurfaceTone)[keyof typeof SurfaceTone]

export const SurfaceShape = {
    None: 'none',
    ExtraSmall: 'extra-small',
    Small: 'small',
    Medium: 'medium',
    Large: 'large',
    ExtraLarge: 'extra-large',
    Full: 'full',
} as const
export type SurfaceShape = (typeof SurfaceShape)[keyof typeof SurfaceShape]

export const SurfaceElevationLevels = [0, 1, 2, 3, 4, 5] as const
export type SurfaceElevationLevel = (typeof SurfaceElevationLevels)[number]

export interface IMDCSurfaceAttributes
    extends IMixinSoftDisabledAttributes,
        IMixinDisabledCursorAttributes,
        IMixinElevationAttributes,
        IMixinRippleAttributes,
        IMixinFocusRingAttributes {
    tone: SurfaceTone
    shape: SurfaceShape
    tonalElevation: SurfaceElevationLevel
    shadowElevation: SurfaceElevationLevel
    outlined: boolean
    clip: boolean
    interactive: boolean
    selected: boolean
    disabled: boolean
    href: string
    target: string
    surfaceTabIndex: number
}

export interface IMDCSurfaceEvents {}

export interface IMDCSurface extends LitElement, IMDCSurfaceAttributes {
    readonly isInteractive: boolean
}
