/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @version
 * Material Design 3
 *
 * @link
 * https://m3.material.io/components/overview
 */
import { Shape, Typescale } from '@sandlada/mdk'
import { Color } from '../../utils/color'
import {
    createStyleDefinition,
    expandShape,
    expandTypescale,
} from '../../utils/style'

export const StepperDefinition = createStyleDefinition({
    'enabled-header-label-color': Color.OnSurface,
    'enabled-indicator-color': Color.OnSurfaceVariant,
    'active-header-label-color': Color.Primary,
    'active-indicator-color': Color.Primary,
    'completed-indicator-color': Color.Primary,
    'error-indicator-color': Color.Error,
    'disabled-content-opacity': `0.38`,
    'indicator-size': `24px`,
    'indicator-gap': `8px`,
    'header-min-block-size': `48px`,
    'connector-color': Color.OutlineVariant,
    'connector-size': `2px`,
    'content-padding-block': `16px`,
    'content-padding-inline-start': `40px`,
    ...expandShape('indicator-shape')(Shape.Full),
    ...expandTypescale('header-label')(Typescale.TitleSmall),
    ...expandTypescale('optional-label')(Typescale.LabelMedium),
})
