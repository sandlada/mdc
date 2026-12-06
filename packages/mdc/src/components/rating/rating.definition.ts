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

export const RatingDefinition = createStyleDefinition({
    'enabled-star-color': Color.OnSurfaceVariant,
    'active-star-color': Color.Primary,
    'disabled-content-opacity': `0.38`,
    'star-size': `24px`,
    'star-gap': `4px`,
    'container-min-block-size': `48px`,
    'focus-outline-color': Color.Primary,
    ...expandShape('focus-outline-shape')(Shape.Full),
    ...expandTypescale('label')(Typescale.BodyMedium),
})
