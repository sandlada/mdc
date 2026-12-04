/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css } from 'lit'
import { DensityStyles, stringifyTokens } from '../../utils/style'
import {
    StandardSelectOptionGroupDefinition,
    VibrantSelectOptionGroupDefinition,
} from './select-option-group.definition'

const Stringify = stringifyTokens('--mdc-select-option-group')
const StandardTokens = Stringify(StandardSelectOptionGroupDefinition)
const VibrantTokens = Stringify(VibrantSelectOptionGroupDefinition)

const VariablePart = css`
    @layer mdc.select-option-group.variable {
        :host([variant='standard']),
        :host(:not([variant])) {
            ${StandardTokens};
        }
        :host([variant='vibrant']) {
            ${VibrantTokens};
        }
    }
`

const ComponentPart = css`
    @layer mdc.select-option-group.component {
        :host {
            display: block;
            box-sizing: border-box;
        }

        :host(:not(:first-child)) .group {
            border-block-start: var(--_divider-height) solid var(--_divider-color);
            margin-block-start: var(--_divider-inset-block);
            padding-block-start: var(--_divider-inset-block);
        }

        .group {
            display: flex;
            flex-direction: column;
        }

        .group-label {
            padding-block-start: var(--_label-padding-block-start);
            padding-block-end: var(--_label-padding-block-end);
            padding-inline-start: var(--_label-padding-inline-start);
            padding-inline-end: var(--_label-padding-inline-end);
            color: var(--_label-color);
            font-family: var(--_label-font);
            font-size: var(--_label-size);
            font-weight: var(--_label-weight);
            line-height: var(--_label-leading);
            letter-spacing: var(--_label-tracking);
            user-select: none;
        }

        .group-options {
            display: flex;
            flex-direction: column;
        }

        :host([disabled]) .group-label {
            opacity: var(--_disabled-opacity);
        }

        :host([disabled]) {
            pointer-events: none;
        }
    }
`

const A11yPart = css`
    @layer mdc.select-option-group.a11y {
        @media (forced-colors: active) {
            .group-label {
                color: CanvasText;
            }
            :host([disabled]) .group-label {
                color: GrayText;
                opacity: 1;
            }
            :host(:not(:first-child)) .group {
                border-block-start-color: CanvasText;
            }
        }
    }
`

export const SelectOptionGroupStyles = [DensityStyles, VariablePart, ComponentPart, A11yPart]
