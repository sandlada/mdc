/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Shape } from '@sandlada/mdk'
import { Color } from '../../utils/color'
import { createStyleDefinition, expandPadding, expandShape } from '../../utils/style'

export const SpatialPanelDefinition = createStyleDefinition({
    ...expandShape('container-shape')({
        medium: Shape.Medium,
        large: Shape.Large,
        'extra-large': `32px`,
        full: Shape.Full,
    }),

    ...expandPadding('container-padding')(`24px`),

    'container-color': Color.SurfaceContainerLow,
    'xr-container-color': Color.SurfaceContainer,
    'content-color': Color.OnSurface,
    'outline-color': Color.OutlineVariant,
    'outline-width': `1px`,

    'container-min-width': `280px`,
    'container-min-height': `180px`,

    'orbiter-offset': `20px`,

    'handle-color': Color.OnSurfaceVariant,
    'handle-active-color': Color.Primary,
    'handle-width': `64px`,
    'handle-height': `4px`,
})
