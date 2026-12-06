/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @version
 * Material Design 3
 *
 * @link
 * https://m3.material.io/components/text-fields/overview
 */
import { Easing, Shape, State, Typescale } from '@sandlada/mdk'
import { Color } from '../../utils/color'
import {
    createStyleDefinition,
    expandShape,
    expandTypescale,
} from '../../utils/style'

export const OtpInputDefinition = createStyleDefinition({
    'enabled-cell-color': Color.SurfaceContainerHighest,
    'enabled-cell-outline-color': Color.Outline,
    'enabled-cell-symbol-color': Color.OnSurface,
    'disabled-cell-color': Color.SurfaceContainerHighest,
    'disabled-cell-outline-color': Color.OnSurface,
    'disabled-content-opacity': `0.38`,
    'active-cell-color': Color.PrimaryContainer,
    'active-cell-outline-color': Color.Primary,
    'active-cell-symbol-color': Color.OnPrimaryContainer,
    'focused-cell-color': Color.SurfaceContainerHighest,
    'focused-cell-outline-color': Color.Primary,
    'caret-color': Color.Primary,
    'cell-size': `48px`,
    'cell-gap': `8px`,
    'cell-group-gap': `16px`,
    'caret-width': `2px`,
    'caret-height': `22px`,
    'cell-transition-duration': `150ms`,
    'cell-transition-easing': Easing.Standard,
    'hovered-cell-state-layer-color': Color.OnSurface,
    'hovered-cell-state-layer-opacity': State.HoveredStateLayerOpacity,

    ...expandShape('cell-shape')(Shape.Small),
    ...expandTypescale('cell-symbol')(Typescale.TitleLarge),
})
