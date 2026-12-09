/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css } from 'lit'

export const OtpInputStyles = [
    css`
        @layer mdc.otp-input.base {
            :host {
                position: relative;
                display: inline-block;
                vertical-align: top;
                outline: none;
                -webkit-tap-highlight-color: transparent;
            }

            .container {
                position: relative;
                display: inline-block;
                inline-size: 100%;
                block-size: 100%;
                isolation: isolate;
            }

            .input {
                position: absolute;
                inset: 0;
                z-index: 1;
                inline-size: 100%;
                block-size: 100%;
                box-sizing: border-box;
                border: none;
                margin: 0;
                padding: 0;
                opacity: 0;
                background: transparent;
                color: transparent;
                caret-color: transparent;
                font-size: 16px;
                outline: none;
                cursor: text;
            }

            :host([disabled]) .input,
            :host([soft-disabled]) .input {
                cursor: default;
            }

            :host([disabled-cursor]) .input {
                cursor: not-allowed;
            }
        }
    `,
]
