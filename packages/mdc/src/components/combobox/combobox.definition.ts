/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { ElevationLevel, State, Typescale } from '@sandlada/mdk'
import { Color } from '../../utils/color'
import { createStyleDefinition, expandPadding, expandShape, expandTypescale } from '../../utils/style'

/**
 * Style definitions for `mdc-combobox`.
 */
const SharedComboboxTokens = {
    ...expandTypescale('input-text')(Typescale.BodyLarge),
    ...expandTypescale('empty-text')(Typescale.BodyMedium),

    'enabled-input-text-color': Color.OnSurface,
    'disabled-input-text-color': Color.OnSurface,
    'disabled-input-text-opacity': '0.38',
    'enabled-placeholder-color': Color.OnSurfaceVariant,
    'caret-color': Color.Primary,
    'invalid-caret-color': Color.Error,
    'selection-background-color': Color.PrimaryContainer,
    'selection-color': Color.OnPrimaryContainer,

    'dropdown-icon-size': '24px',
    'enabled-dropdown-icon-color': Color.OnSurfaceVariant,
    'focused-dropdown-icon-color': Color.Primary,
    'invalid-dropdown-icon-color': Color.Error,
    'disabled-dropdown-icon-color': Color.OnSurface,
    'disabled-dropdown-icon-opacity': '0.38',

    'loading-indicator-size': '18px',
    'loading-indicator-color': Color.Primary,
    'chips-gap': '4px',

    ...expandShape('menu-container-shape')('16px'),
    ...expandPadding('menu-container-padding')({ block: '4px', inline: '0px' }),
    'menu-container-elevation': ElevationLevel.Level3,
    'menu-container-max-height': '320px',
    'menu-container-min-width': '112px',

    'empty-text-color': Color.OnSurfaceVariant,
    ...expandPadding('empty-padding')({ block: '12px', inline: '16px' }),

    'hovered-state-layer-opacity': State.HoveredStateLayerOpacity,
    'focused-state-layer-opacity': State.FocusedStateLayerOpacity,
    'pressed-state-layer-opacity': State.PressedStateLayerOpacity,
} as const

export const StandardComboboxDefinition = createStyleDefinition({
    ...SharedComboboxTokens,
    'menu-container-color': Color.SurfaceContainerLow,
})

export const VibrantComboboxDefinition = createStyleDefinition({
    ...SharedComboboxTokens,
    'menu-container-color': Color.TertiaryContainer,
})

export const ComboboxDefinitions = {
    Standard: StandardComboboxDefinition,
    Vibrant: VibrantComboboxDefinition,
} as const
