/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css } from 'lit'
import { DensityStyles, stringifyTokens } from '../../utils/style'
import { OtpInputDefinition } from './otp-input.definition'

const Tokens = stringifyTokens('--mdc-otp-input')(OtpInputDefinition)

export const OtpInputStyles = [
    DensityStyles,
    css`
        @layer mdc.otp-input.variable {
            :host {
                ${Tokens};
            }
        }

        @layer mdc.otp-input.base {
            :host {
                display: inline-flex;
                flex-direction: column;
                vertical-align: top;
                outline: none;
                -webkit-tap-highlight-color: transparent;
            }

            .field {
                inline-size: fit-content;
            }

            .container {
                position: relative;
                display: grid;
                justify-items: center;
            }

            .cells {
                display: flex;
                align-items: center;
                gap: var(--_cell-gap);
            }

            .cell {
                position: relative;
                display: grid;
                place-items: center;
                inline-size: var(--_cell-size);
                block-size: max(40px, calc(var(--_cell-size) + var(--_density-offset)));
                box-sizing: border-box;
                border: 1px solid var(--_enabled-cell-outline-color);
                border-start-start-radius: var(--_cell-shape-start-start);
                border-start-end-radius: var(--_cell-shape-start-end);
                border-end-end-radius: var(--_cell-shape-end-end);
                border-end-start-radius: var(--_cell-shape-end-start);
                background-color: var(--_enabled-cell-color);
                color: var(--_enabled-cell-symbol-color);
                font-family: var(--_cell-symbol-font);
                font-size: var(--_cell-symbol-size);
                line-height: var(--_cell-symbol-leading);
                font-weight: var(--_cell-symbol-weight);
                letter-spacing: var(--_cell-symbol-tracking);
                transition:
                    background-color var(--_cell-transition-duration) var(--_cell-transition-easing),
                    border-color var(--_cell-transition-duration) var(--_cell-transition-easing),
                    color var(--_cell-transition-duration) var(--_cell-transition-easing);
            }

            .cell.group-end:not(:last-child) {
                margin-inline-end: var(--_cell-group-gap);
            }

            .cell.active {
                background-color: var(--_active-cell-color);
                border-color: var(--_active-cell-outline-color);
                color: var(--_active-cell-symbol-color);
            }

            .cells.focused .cell.active::after {
                content: '';
                position: absolute;
                inline-size: var(--_caret-width);
                block-size: var(--_caret-height);
                border-radius: 1px;
                background-color: var(--_caret-color);
                animation: mdc-otp-caret 1000ms steps(2, start) infinite;
            }

            .input {
                position: absolute;
                inset: 0;
                border: none;
                margin: 0;
                padding: 0;
                background: transparent;
                color: transparent;
                caret-color: transparent;
                font-size: 16px;
                outline: none;
            }

            :host(:is([disabled], [soft-disabled])) .cell {
                background-color: var(--_disabled-cell-color);
                border-color: var(--_disabled-cell-outline-color);
                opacity: var(--_disabled-content-opacity);
            }

            :host([disabled-cursor]) .input {
                cursor: not-allowed;
            }
        }

        @keyframes mdc-otp-caret {
            0% {
                opacity: 1;
            }
            50% {
                opacity: 0;
            }
            100% {
                opacity: 1;
            }
        }

        @layer mdc.otp-input.a11y {
            @media (prefers-reduced-motion: reduce) {
                .cell,
                .cells.focused .cell.active::after {
                    animation: none;
                    transition: none;
                }
            }

            @media (prefers-reduced-transparency: reduce) {
                .cell {
                    transition: none;
                }
            }

            @media (prefers-contrast: more) {
                .cell {
                    border-width: 2px;
                }

                .cell.active {
                    outline: 2px solid var(--_active-cell-outline-color);
                    outline-offset: -2px;
                }
            }

            @media (prefers-contrast: less) {
                .cell {
                    opacity: 0.9;
                }
            }

            @media (forced-colors: active) {
                .cell {
                    background-color: Canvas;
                    border-color: CanvasText;
                    color: CanvasText;
                    forced-color-adjust: none;
                }

                .cell.active {
                    background-color: Highlight;
                    border-color: Highlight;
                    color: HighlightText;
                }

                .cell.active::after {
                    background-color: HighlightText;
                }

                :host(:is([disabled], [soft-disabled])) .cell {
                    border-color: GrayText;
                    color: GrayText;
                }
            }
        }
    `,
]
