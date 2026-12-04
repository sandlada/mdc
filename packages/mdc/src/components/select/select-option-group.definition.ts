/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Typescale } from '@sandlada/mdk'
import { Color } from '../../utils/color'
import { createStyleDefinition, expandPadding, expandTypescale } from '../../utils/style'

const SharedSelectOptionGroupTokens = {
    ...expandTypescale('label')(Typescale.LabelLarge),
    ...expandPadding('label-padding')({ blockStart: '8px', blockEnd: '4px', inlineStart: '16px', inlineEnd: '16px' }),
    'divider-height': '1px',
    'divider-inset-block': '4px',
    'disabled-opacity': '0.38',
} as const

export const StandardSelectOptionGroupDefinition = createStyleDefinition({
    ...SharedSelectOptionGroupTokens,
    'label-color': Color.OnSurfaceVariant,
    'divider-color': Color.OutlineVariant,
})

export const VibrantSelectOptionGroupDefinition = createStyleDefinition({
    ...SharedSelectOptionGroupTokens,
    'label-color': Color.OnTertiaryContainer,
    'divider-color': Color.OnTertiaryContainer,
})

export const SelectOptionGroupDefinitions = {
    Standard: StandardSelectOptionGroupDefinition,
    Vibrant: VibrantSelectOptionGroupDefinition,
} as const
