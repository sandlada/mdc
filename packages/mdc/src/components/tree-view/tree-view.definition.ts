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
import { Typescale } from '@sandlada/mdk'
import { Color } from '../../utils/color'
import { createStyleDefinition, expandTypescale } from '../../utils/style'

export const TreeViewDefinition = createStyleDefinition({
    'enabled-row-label-color': Color.OnSurface,
    'enabled-row-icon-color': Color.OnSurfaceVariant,
    'selected-row-color': Color.SecondaryContainer,
    'selected-row-label-color': Color.OnSecondaryContainer,
    'active-row-outline-color': Color.Primary,
    'disabled-content-opacity': `0.38`,
    'row-min-block-size': `40px`,
    'row-indent': `24px`,
    'icon-size': `20px`,
    'loading-duration': `800ms`,
    ...expandTypescale('row-label')(Typescale.BodyMedium),
})
