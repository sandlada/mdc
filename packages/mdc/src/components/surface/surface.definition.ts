/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Shape, State } from '@sandlada/mdk'
import { Color } from '../../utils/color'
import {
    createStyleDefinition,
    expandMargin,
    expandPadding,
    expandShape,
    type PrimitiveTokenValue,
} from '../../utils/style'
import { SurfaceTone, type SurfaceElevationLevel } from './surface.interface'

/**
 * Material Design 3 tonal elevation tint percentages for elevation levels 0–5.
 */
export const TonalElevationPercents = {
    0: 0,
    1: 5,
    2: 8,
    3: 11,
    4: 12,
    5: 14,
} as const

/**
 * Resolves the MD3 tonal surface-tint percentage (`0`..`14`) for an elevation level (`0`..`5`).
 * Throws an explicit `Error` if `level` is not an integer in `[0, 5]`.
 */
export function resolveTonalElevationPercent(level: number): number {
    if (!Number.isInteger(level) || !Object.hasOwn(TonalElevationPercents, level)) {
        throw new Error(`resolveTonalElevationPercent: invalid elevation level "${String(level)}", expected integer 0..5`)
    }
    return TonalElevationPercents[level as SurfaceElevationLevel]
}

export const SurfaceDefinition = createStyleDefinition({
    ...expandShape('container-shape')({
        none: Shape.None,
        'extra-small': Shape.ExtraSmall,
        small: Shape.Small,
        medium: Shape.Medium,
        large: Shape.Large,
        'extra-large': Shape.ExtraLarge,
        full: Shape.Full,
    }),

    ...expandPadding('container-padding')(`0px`),
    ...expandMargin('container-margin')(`0px`),

    'container-color': {
        enabled: Color.SurfaceContainer,
        disabled: Color.Surface,
    },
    'content-color': {
        enabled: Color.OnSurface,
        disabled: Color.OnSurface,
    },
    'container-opacity': {
        disabled: `0.38`,
    },
    'surface-tint-color': Color.SurfaceTint,

    'outline-width': `1px`,
    'outline-color': {
        enabled: Color.OutlineVariant,
        hovered: Color.OutlineVariant,
        focused: Color.OnSurface,
        pressed: Color.OutlineVariant,
        selected: Color.Primary,
        disabled: Color.Outline,
    },
    'outline-opacity': {
        disabled: `0.12`,
    },

    'container-shadow-color': {
        enabled: Color.Shadow,
    },

    'state-layer-color': {
        hovered: Color.OnSurface,
        focused: Color.OnSurface,
        pressed: Color.OnSurface,
        selected: Color.Primary,
    },
    'state-layer-opacity': {
        hovered: State.HoveredStateLayerOpacity,
        focused: State.FocusedStateLayerOpacity,
        pressed: State.PressedStateLayerOpacity,
        selected: State.HoveredStateLayerOpacity,
    },

    'indicator-color': {
        focused: Color.Secondary,
    },
    'indicator-offset': {
        focused: State.FocusIndicator.OuterOffset,
    },
    'indicator-thickness': {
        focused: State.FocusIndicator.Thickness,
    },
})

const createToneDefinition = (
    containerColor: PrimitiveTokenValue,
    contentColor: PrimitiveTokenValue,
    stateLayerColor: PrimitiveTokenValue,
) =>
    createStyleDefinition({
        'container-color': {
            enabled: containerColor,
        },
        'content-color': {
            enabled: contentColor,
        },
        'state-layer-color': {
            hovered: stateLayerColor,
            focused: stateLayerColor,
            pressed: stateLayerColor,
        },
    })

export const SurfaceToneDefinitions = {
    [SurfaceTone.Surface]: createToneDefinition(Color.Surface, Color.OnSurface, Color.OnSurface),
    [SurfaceTone.SurfaceDim]: createToneDefinition(Color.SurfaceDim, Color.OnSurface, Color.OnSurface),
    [SurfaceTone.SurfaceBright]: createToneDefinition(Color.SurfaceBright, Color.OnSurface, Color.OnSurface),
    [SurfaceTone.SurfaceContainerLowest]: createToneDefinition(
        Color.SurfaceContainerLowest,
        Color.OnSurface,
        Color.OnSurface,
    ),
    [SurfaceTone.SurfaceContainerLow]: createToneDefinition(
        Color.SurfaceContainerLow,
        Color.OnSurface,
        Color.OnSurface,
    ),
    [SurfaceTone.SurfaceContainer]: createToneDefinition(
        Color.SurfaceContainer,
        Color.OnSurface,
        Color.OnSurface,
    ),
    [SurfaceTone.SurfaceContainerHigh]: createToneDefinition(
        Color.SurfaceContainerHigh,
        Color.OnSurface,
        Color.OnSurface,
    ),
    [SurfaceTone.SurfaceContainerHighest]: createToneDefinition(
        Color.SurfaceContainerHighest,
        Color.OnSurface,
        Color.OnSurface,
    ),
    [SurfaceTone.Primary]: createToneDefinition(Color.Primary, Color.OnPrimary, Color.OnPrimary),
    [SurfaceTone.PrimaryContainer]: createToneDefinition(
        Color.PrimaryContainer,
        Color.OnPrimaryContainer,
        Color.OnPrimaryContainer,
    ),
    [SurfaceTone.Secondary]: createToneDefinition(Color.Secondary, Color.OnSecondary, Color.OnSecondary),
    [SurfaceTone.SecondaryContainer]: createToneDefinition(
        Color.SecondaryContainer,
        Color.OnSecondaryContainer,
        Color.OnSecondaryContainer,
    ),
    [SurfaceTone.Tertiary]: createToneDefinition(Color.Tertiary, Color.OnTertiary, Color.OnTertiary),
    [SurfaceTone.TertiaryContainer]: createToneDefinition(
        Color.TertiaryContainer,
        Color.OnTertiaryContainer,
        Color.OnTertiaryContainer,
    ),
    [SurfaceTone.Error]: createToneDefinition(Color.Error, Color.OnError, Color.OnError),
    [SurfaceTone.ErrorContainer]: createToneDefinition(
        Color.ErrorContainer,
        Color.OnErrorContainer,
        Color.OnErrorContainer,
    ),
    [SurfaceTone.InverseSurface]: createToneDefinition(
        Color.InverseSurface,
        Color.InverseOnSurface,
        Color.InverseOnSurface,
    ),
    [SurfaceTone.Transparent]: createToneDefinition(`transparent`, Color.OnSurface, Color.OnSurface),
} as const
