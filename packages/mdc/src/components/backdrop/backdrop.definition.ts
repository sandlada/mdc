/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Duration, Easing } from '@sandlada/mdk'
import { Color } from '../../utils/color'
import { createStyleDefinition } from '../../utils/style'

/**
 * Style token definition for `mdc-backdrop`.
 *
 * Aligned with Material Design 3 Scrim tokens:
 * - Scrim color: `md.sys.color.scrim` at 32% opacity
 * - Optional blur: `4px`
 * - Motion: StandardDecelerate enter (`Medium1` / 250ms), StandardAccelerate exit (`Short4` / 200ms)
 * - Z-index: `1` (within MDC's strict `-1 | 0 | 1` stacking contract)
 */
export const BackdropDefinition = createStyleDefinition({
    'enabled-scrim-color': Color.Scrim,
    'enabled-scrim-opacity': '0.32',
    'enabled-scrim-blur': '4px',
    'enabled-container-color': 'transparent',
    'enabled-content-color': Color.InverseOnSurface,
    'enabled-enter-duration': Duration.Medium1,
    'enabled-exit-duration': Duration.Short4,
    'enabled-enter-easing': Easing.StandardDecelerate,
    'enabled-exit-easing': Easing.StandardAccelerate,
    'enabled-z-index': '1',
})
