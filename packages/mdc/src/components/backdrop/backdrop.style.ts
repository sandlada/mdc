/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css } from 'lit'
import { stringifyTokens } from '../../utils/style'
import { BackdropDefinition } from './backdrop.definition'

const BackdropTokens = stringifyTokens('--mdc-backdrop')(BackdropDefinition)

const VariablePart = css`
    @layer mdc.backdrop.variable {
        :host {
            ${BackdropTokens};
        }
    }
`

const ComponentPart = css`
    @layer mdc.backdrop.component {
        :host {
            display: contents;
            -webkit-tap-highlight-color: transparent;
        }

        .overlay {
            position: fixed;
            inset: 0;
            box-sizing: border-box;
            width: 100%;
            height: 100%;
            max-width: none;
            max-height: none;
            margin: 0;
            padding: 0;
            border: 0;
            outline: none;
            overflow: clip;
            background: var(--_enabled-container-color);
            color: var(--_enabled-content-color);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: var(--_enabled-z-index);
            isolation: isolate;
        }

        .overlay::backdrop {
            display: none;
        }

        .overlay[hidden],
        .overlay:not(.mounted) {
            display: none;
        }

        .overlay.closing {
            pointer-events: none;
        }

        .scrim {
            position: absolute;
            inset: 0;
            z-index: 0;
            background-color: var(--_enabled-scrim-color);
            opacity: var(--_enabled-scrim-opacity);
        }

        :host([blurred]:not([invisible])) .scrim {
            backdrop-filter: blur(var(--_enabled-scrim-blur));
        }

        :host([invisible]) .scrim {
            background-color: transparent;
            opacity: 0;
            backdrop-filter: none;
        }

        .content {
            position: relative;
            z-index: 1;
            display: flex;
            align-items: center;
            justify-content: center;
            max-width: 100%;
            max-height: 100%;
        }
    }
`

const A11yPart = css`
    @layer mdc.backdrop.a11y {
        @media (prefers-reduced-motion: reduce) {
            .overlay,
            .scrim,
            .content {
                animation: none;
                transition: none;
            }
        }

        @media (prefers-reduced-transparency: reduce) {
            :host(:not([invisible])) .scrim {
                opacity: 0.72;
                backdrop-filter: none;
            }
        }

        @media (prefers-contrast: more) {
            :host(:not([invisible])) .scrim {
                opacity: 0.56;
            }

            .overlay:focus-visible {
                outline: 2px solid currentColor;
                outline-offset: -2px;
            }
        }

        @media (prefers-contrast: less) {
            :host(:not([invisible])) .scrim {
                opacity: 0.24;
            }
        }

        @media (forced-colors: active) {
            .overlay {
                color: CanvasText;
            }

            :host(:not([invisible])) .scrim {
                background-color: Canvas;
                opacity: 0.75;
                backdrop-filter: none;
            }

            .overlay:focus-visible {
                outline: 2px solid Highlight;
                outline-offset: -2px;
            }
        }
    }
`

export const BackdropStyles = [VariablePart, ComponentPart, A11yPart]
