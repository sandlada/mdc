/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @version
 * Material Design 3
 *
 * @link
 * https://m3.material.io/components/menus/specs
 */
import { ElevationLevel, Shape, State, Typescale } from '@sandlada/mdk'
import { Color } from '../../utils/color'
import { createStyleDefinition, expandPadding, expandShape, expandTypescale } from '../../utils/style'

/**
 * Style definition for `mdc-legacy-menu-submenu` — MD3 Baseline standard submenu.
 *
 * The nested surface mirrors the standard menu container (4dp corners,
 * SurfaceContainer, Level2, 8dp block padding) and opens at `right-start`
 * (mirrored in RTL) with no overlap. Hover-intent delays are numeric props
 * on the element (`openDelay` 200 / `closeDelay` 150), not style tokens.
 */
export const LegacyMenuSubmenuDefinition = createStyleDefinition({
    ...expandShape('enabled-container-shape')(Shape.ExtraSmall),

    'enabled-container-color'    : Color.SurfaceContainer,
    'enabled-container-elevation': ElevationLevel.Level2,

    ...expandPadding('enabled-container-padding')({ block: `8px`, inline: `0px` }),

    'enabled-container-min-width' : `112px`,
    'enabled-container-max-width' : `280px`,
    'enabled-container-max-height': `calc(100dvh - 48px)`,

    // Trigger row
    'enabled-trigger-container-height': `48px`,
    'enabled-trigger-container-color': `transparent`,
    'enabled-trigger-container-color-open': Color.SecondaryContainer,
    'enabled-trigger-leading-icon-size': `24px`,
    'enabled-trigger-leading-icon-color': Color.OnSurfaceVariant,
    'enabled-trigger-leading-icon-color-open': Color.OnSecondaryContainer,
    'disabled-trigger-leading-icon-color': Color.OnSurface,
    'disabled-trigger-leading-icon-opacity': State.DisabledStateLayerOpacity,
    'enabled-trigger-leading-icon-label-space': `12px`,

    // Trigger row label — label-large
    ...expandTypescale('enabled-trigger-label')(Typescale.LabelLarge),
    'enabled-trigger-label-opacity': `1`,
    'enabled-trigger-label-color'  : Color.OnSurface,
    'enabled-trigger-label-color-open': Color.OnSecondaryContainer,
    'disabled-trigger-label-color' : Color.OnSurface,
    'disabled-trigger-label-opacity': State.DisabledStateLayerOpacity,

    // Trigger expand icon — 24dp (baseline menu leading/trailing icon size)
    'enabled-trigger-icon-size' : `24px`,
    'enabled-trigger-icon-color': Color.OnSurfaceVariant,
    'enabled-trigger-icon-color-open': Color.OnSecondaryContainer,
    'disabled-trigger-icon-color': Color.OnSurface,
    'disabled-trigger-icon-opacity': State.DisabledStateLayerOpacity,
})
