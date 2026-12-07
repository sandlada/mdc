/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Shape } from '@sandlada/mdk'
import { Color } from '../../utils/color'
import { createStyleDefinition, expandShape } from '../../utils/style'

export const SwipeToDismissDefinition = createStyleDefinition({
    ...expandShape('container-shape')(Shape.None),

    'start-background-color': Color.PrimaryContainer,
    'start-content-color': Color.OnPrimaryContainer,
    'end-background-color': Color.ErrorContainer,
    'end-content-color': Color.OnErrorContainer,
    'background-padding-inline': `24px`,
})
