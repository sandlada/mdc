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

export const NumberFieldDefinition = createStyleDefinition({
    'enabled-input-text-color': Color.OnSurface,
    'enabled-placeholder-color': Color.OnSurfaceVariant,
    'caret-color': Color.Primary,
    'invalid-caret-color': Color.Error,
    'disabled-input-text-color': Color.OnSurface,
    'disabled-input-text-opacity': `0.38`,
    'disabled-placeholder-color': Color.OnSurface,
    'disabled-placeholder-opacity': `0.38`,
    'selection-background-color': Color.Primary,
    'selection-color': Color.OnPrimary,

    'enabled-stepper-button-color': Color.OnSurfaceVariant,
    'hovered-stepper-state-layer-color': Color.OnSurface,
    'hovered-stepper-state-layer-opacity': State.HoveredStateLayerOpacity,
    'pressed-stepper-state-layer-color': Color.OnSurface,
    'pressed-stepper-state-layer-opacity': State.PressedStateLayerOpacity,
    'enabled-stepper-button-size': `40px`,
    'enabled-stepper-symbol-size': `18px`,
    'enabled-stepper-gap': `0px`,
    ...expandShape('enabled-stepper-button-shape')(Shape.Full),

    'stepper-transition-duration': `150ms`,
    'stepper-transition-easing': Easing.Standard,

    ...expandTypescale('input-text')(Typescale.BodyLarge),
    ...expandTypescale('stepper-symbol')(Typescale.LabelLarge),
})
