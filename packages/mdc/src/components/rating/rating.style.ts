/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css } from 'lit'
import { DensityStyles, stringifyTokens } from '../../utils/style'
import { RatingDefinition } from './rating.definition'

const Tokens = stringifyTokens('--mdc-rating')(RatingDefinition)

export const RatingStyles = [
    DensityStyles,
    css`
        @layer mdc.rating.variable {
            :host {
                ${Tokens};
            }
        }

        @layer mdc.rating.base {
            :host {
                display: inline-flex;
                flex-direction: column;
                align-items: flex-start;
                gap: 4px;
                vertical-align: top;
                outline: none;
                -webkit-tap-highlight-color: transparent;
            }

            .label {
                color: inherit;
                font-family: var(--_label-font);
                font-size: var(--_label-size);
                line-height: var(--_label-leading);
                font-weight: var(--_label-weight);
                letter-spacing: var(--_label-tracking);
            }

            .container {
                display: inline-flex;
                align-items: center;
                gap: var(--_star-gap);
                min-block-size: max(48px, calc(var(--_container-min-block-size) + var(--_density-offset)));
                padding-inline: 4px;
                box-sizing: border-box;
                cursor: pointer;
                outline: none;
            }

            :host([readonly]) .container {
                cursor: default;
            }

            :host(:is([disabled], [soft-disabled])) .container {
                cursor: not-allowed;
                opacity: var(--_disabled-content-opacity);
            }

            .container:focus-visible {
                outline: 2px solid var(--_focus-outline-color);
                outline-offset: 4px;
                border-start-start-radius: var(--_focus-outline-shape-start-start);
                border-start-end-radius: var(--_focus-outline-shape-start-end);
                border-end-end-radius: var(--_focus-outline-shape-end-end);
                border-end-start-radius: var(--_focus-outline-shape-end-start);
            }

            .star {
                position: relative;
                display: inline-block;
                inline-size: var(--_star-size);
                block-size: var(--_star-size);
                color: var(--_enabled-star-color);
            }

            .star mdc-icon {
                font-size: var(--_star-size);
            }

            .star .fill {
                position: absolute;
                inset: 0;
                display: block;
                overflow: hidden;
                color: var(--_active-star-color);
                clip-path: inset(0 calc(100% - var(--fill)) 0 0);
            }

            :host(:dir(rtl)) .star .fill {
                clip-path: inset(0 0 0 calc(100% - var(--fill)));
            }

            .container.previewing .star .fill {
                opacity: 0.85;
            }
        }

        @layer mdc.rating.a11y {
            @media (prefers-reduced-motion: reduce) {
                .star .fill {
                    transition: none;
                }
            }

            @media (prefers-reduced-transparency: reduce) {
                .container.previewing .star .fill {
                    opacity: 1;
                }
            }

            @media (prefers-contrast: more) {
                .container:focus-visible {
                    outline-width: 3px;
                }
            }

            @media (prefers-contrast: less) {
                .star {
                    opacity: 0.82;
                }
            }

            @media (forced-colors: active) {
                .star {
                    color: CanvasText;
                }

                .star .fill {
                    color: Highlight;
                }

                .container:focus-visible {
                    outline-color: Highlight;
                }

                :host(:is([disabled], [soft-disabled])) .star,
                :host(:is([disabled], [soft-disabled])) .star .fill {
                    color: GrayText;
                }
            }
        }
    `,
]
