/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css } from 'lit'
import { DensityStyles, stringifyTokens } from '../../utils/style'
import { NumberFieldDefinition } from './number-field.definition'

const Tokens = stringifyTokens('--mdc-number-field')(NumberFieldDefinition)

export const NumberFieldStyles = [
    DensityStyles,
    css`
        @layer mdc.number-field.variable {
            :host {
                ${Tokens};
            }
        }

        @layer mdc.number-field.base {
            :host {
                display: inline-flex;
                flex-direction: column;
                vertical-align: top;
                outline: none;
                box-sizing: border-box;
                min-inline-size: 240px;
                -webkit-tap-highlight-color: transparent;
            }

            .field {
                inline-size: 100%;
            }

            .input {
                font-family: var(--_input-text-font);
                font-size: var(--_input-text-size);
                font-weight: var(--_input-text-weight);
                letter-spacing: var(--_input-text-tracking);
                line-height: var(--_input-text-leading);
                color: var(--_enabled-input-text-color);
                caret-color: var(--_caret-color);
            }

            .input::placeholder {
                color: var(--_enabled-placeholder-color);
                opacity: 1;
            }

            .input::selection {
                background-color: var(--_selection-background-color);
                color: var(--_selection-color);
            }

            :host([error]) .input,
            .field[invalid] .input {
                caret-color: var(--_invalid-caret-color);
            }

            :host(:is([disabled], [soft-disabled])) .input {
                color: var(--_disabled-input-text-color);
                opacity: var(--_disabled-input-text-opacity);
            }

            :host(:is([disabled], [soft-disabled])) .input::placeholder {
                color: var(--_disabled-placeholder-color);
                opacity: var(--_disabled-placeholder-opacity);
            }

            :host([disabled-cursor]) .input,
            :host([disabled-cursor]) .stepper-button {
                cursor: not-allowed;
            }

            .stepper-group {
                display: inline-flex;
                align-items: center;
                gap: var(--_enabled-stepper-gap);
            }

            .stepper-button {
                position: relative;
                isolation: isolate;
                appearance: none;
                border: none;
                background: transparent;
                padding: 0;
                margin: 0;
                cursor: pointer;
                color: var(--_enabled-stepper-button-color);
                display: inline-flex;
                align-items: center;
                justify-content: center;
                inline-size: max(32px, calc(var(--_enabled-stepper-button-size) + var(--_density-offset)));
                block-size: max(32px, calc(var(--_enabled-stepper-button-size) + var(--_density-offset)));
                border-start-start-radius: var(--_enabled-stepper-button-shape-start-start);
                border-start-end-radius: var(--_enabled-stepper-button-shape-start-end);
                border-end-end-radius: var(--_enabled-stepper-button-shape-end-end);
                border-end-start-radius: var(--_enabled-stepper-button-shape-end-start);
                font-family: var(--_stepper-symbol-font);
                font-size: var(--_stepper-symbol-size);
                line-height: var(--_stepper-symbol-leading);
                font-weight: var(--_stepper-symbol-weight);
                outline: none;
            }

            .stepper-button::before {
                content: '';
                position: absolute;
                inset: 0;
                border-radius: inherit;
                background-color: var(--_hovered-stepper-state-layer-color);
                opacity: 0;
                pointer-events: none;
                z-index: 0;
                transition: opacity var(--_stepper-transition-duration) var(--_stepper-transition-easing);
            }

            .stepper-button:hover::before {
                opacity: var(--_hovered-stepper-state-layer-opacity);
            }

            .stepper-button:active::before {
                background-color: var(--_pressed-stepper-state-layer-color);
                opacity: var(--_pressed-stepper-state-layer-opacity);
            }

            .stepper-button:focus-visible {
                outline: 2px solid var(--_caret-color);
                outline-offset: -2px;
            }

            .stepper-button > span {
                position: relative;
                z-index: 1;
            }

            .stepper-button:disabled {
                cursor: default;
                opacity: var(--_disabled-input-text-opacity);
            }

            .stepper-button:disabled::before {
                display: none;
            }
        }

        @layer mdc.number-field.a11y {
            @media (prefers-reduced-motion: reduce) {
                .stepper-button::before {
                    transition: none;
                }
            }

            @media (prefers-reduced-transparency: reduce) {
                .stepper-button::before {
                    display: none;
                }
            }

            @media (prefers-contrast: more) {
                .stepper-button {
                    border: 1px solid currentColor;
                }

                .stepper-button:focus-visible {
                    outline-width: 3px;
                }
            }

            @media (prefers-contrast: less) {
                .stepper-button {
                    opacity: 0.78;
                }
            }

            @media (forced-colors: active) {
                .stepper-button {
                    color: ButtonText;
                    forced-color-adjust: none;
                }

                .stepper-button:disabled {
                    color: GrayText;
                }

                .stepper-button:focus-visible {
                    outline-color: Highlight;
                }

                .input::selection {
                    background-color: Highlight;
                    color: HighlightText;
                }
            }
        }
    `,
]
