/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @implements
 * - navigation-suite-scaffold
 *
 * @link
 * https://m3.material.io/components/navigation-bar/overview
 * https://m3.material.io/components/navigation-rail/overview
 * https://m3.material.io/components/navigation-drawer/overview
 */
import { Duration, Easing } from '@sandlada/mdk'
import { createStyleDefinition } from '../../utils/style'

export const NavigationSuiteDefinition = createStyleDefinition({
    'enabled-transition-duration': Duration.Medium2,
    'enabled-transition-easing'  : Easing.Standard,
})
