/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css } from 'lit'
import { DensityStyles, stringifyTokens } from '../../utils/style'
import { StepperDefinition } from './stepper.definition'

const Tokens = stringifyTokens('--mdc-stepper')(StepperDefinition)

export const StepperStyles = [
    DensityStyles,
    css`
        @layer mdc.stepper.variable {
            :host {
                ${Tokens};
            }
        }

        @layer mdc.stepper.base {
            :host {
                display: block;
                color: inherit;
                outline: none;
            }

            .container {
                inline-size: 100%;
            }

            .steps {
                display: flex;
                margin: 0;
                padding: 0;
                list-style: none;
            }

            .steps.vertical {
                flex-direction: column;
            }

            .step {
                position: relative;
                display: flex;
                flex: 1 1 0;
                align-items: center;
                min-inline-size: 0;
            }

            .steps.horizontal .step.last {
                flex: 0 0 auto;
            }

            .steps.horizontal .step:not(:last-child)::after {
                content: '';
                flex: 1 1 auto;
                block-size: var(--_connector-size);
                margin-inline: var(--_indicator-gap);
                background-color: var(--_connector-color);
            }

            .steps.vertical .step {
                display: block;
                padding-block-end: var(--_content-padding-block);
            }

            .steps.vertical .step:not(:last-child)::after {
                content: '';
                position: absolute;
                inset-block: var(--_header-min-block-size) 0;
                inset-inline-start: calc(var(--_indicator-size) / 2 - var(--_connector-size) / 2);
                inline-size: var(--_connector-size);
                background-color: var(--_connector-color);
            }

            .header {
                appearance: none;
                border: none;
                margin: 0;
                padding: 0;
                background: transparent;
                display: inline-flex;
                align-items: center;
                gap: var(--_indicator-gap);
                min-block-size: max(48px, calc(var(--_header-min-block-size) + var(--_density-offset)));
                color: var(--_enabled-header-label-color);
                cursor: pointer;
                font: inherit;
                outline: none;
            }

            .step.active .header {
                color: var(--_active-header-label-color);
            }

            .header:disabled {
                cursor: default;
                opacity: var(--_disabled-content-opacity);
            }

            .header:focus-visible {
                outline: 2px solid var(--_active-indicator-color);
                outline-offset: 4px;
            }

            .indicator {
                display: inline-grid;
                place-items: center;
                inline-size: var(--_indicator-size);
                block-size: var(--_indicator-size);
                box-sizing: border-box;
                border-start-start-radius: var(--_indicator-shape-start-start);
                border-start-end-radius: var(--_indicator-shape-start-end);
                border-end-end-radius: var(--_indicator-shape-end-end);
                border-end-start-radius: var(--_indicator-shape-end-start);
                color: var(--_enabled-indicator-color);
                font-family: var(--_header-label-font);
                font-size: var(--_header-label-size);
                line-height: var(--_header-label-leading);
                font-weight: var(--_header-label-weight);
            }

            .step.completed .indicator {
                color: var(--_completed-indicator-color);
            }

            .step.active .indicator {
                color: var(--_active-indicator-color);
            }

            .step.error .indicator {
                color: var(--_error-indicator-color);
            }

            .indicator mdc-icon {
                font-size: var(--_indicator-size);
            }

            .text {
                display: inline-flex;
                flex-direction: column;
                min-inline-size: 0;
            }

            .label {
                font-family: var(--_header-label-font);
                font-size: var(--_header-label-size);
                line-height: var(--_header-label-leading);
                font-weight: var(--_header-label-weight);
                letter-spacing: var(--_header-label-tracking);
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            .optional {
                font-family: var(--_optional-label-font);
                font-size: var(--_optional-label-size);
                line-height: var(--_optional-label-leading);
                font-weight: var(--_optional-label-weight);
                letter-spacing: var(--_optional-label-tracking);
                color: var(--_enabled-indicator-color);
            }

            .content {
                padding-block: var(--_content-padding-block);
            }

            .steps.horizontal .content {
                padding-inline: var(--_indicator-gap);
            }

            .steps.vertical .content {
                padding-inline-start: var(--_content-padding-inline-start);
            }

            .step-definitions {
                display: none;
            }
        }

        @layer mdc.stepper.a11y {
            @media (prefers-reduced-motion: reduce) {
                .header,
                .indicator {
                    transition: none;
                }
            }

            @media (prefers-reduced-transparency: reduce) {
                .header:disabled {
                    opacity: 1;
                }
            }

            @media (prefers-contrast: more) {
                .header:focus-visible {
                    outline-width: 3px;
                }

                .steps.horizontal .step:not(:last-child)::after,
                .steps.vertical .step:not(:last-child)::after {
                    background-color: CanvasText;
                }
            }

            @media (prefers-contrast: less) {
                .steps.horizontal .step:not(:last-child)::after,
                .steps.vertical .step:not(:last-child)::after {
                    opacity: 0.72;
                }
            }

            @media (forced-colors: active) {
                .header,
                .indicator,
                .label,
                .optional {
                    color: CanvasText;
                    forced-color-adjust: none;
                }

                .header:disabled {
                    color: GrayText;
                }

                .step.completed .indicator,
                .step.active .indicator {
                    color: Highlight;
                }

                .step.error .indicator {
                    color: Mark;
                }

                .header:focus-visible {
                    outline-color: Highlight;
                }

                .steps.horizontal .step:not(:last-child)::after,
                .steps.vertical .step:not(:last-child)::after {
                    background-color: CanvasText;
                }
            }
        }
    `,
]
