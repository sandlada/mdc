/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css } from 'lit'
import { stringifyTokens } from '../../utils/style'
import { BadgeDefinition } from './badge.definition'

const Tokens = stringifyTokens('--mdc-badge')(BadgeDefinition)

const StylePart = css`
    :host {
        box-sizing: border-box;
        position: relative;
        vertical-align: top;
        display: inline-flex;
        -webkit-tap-highlight-color: transparent;
        flex-grow: 0;
        flex-shrink: 0;
    }

    :host([hidden]) {
        display: none;
    }

    :host([hidden][data-exiting]) {
        display: inline-flex;
        pointer-events: none;
    }

    .container {
        box-sizing: border-box;
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        transform-origin: center;
        background: var(--_container-color);

        .label {
            color: var(--_label-color);
            font-family: var(--_label-font);
            line-height: var(--_label-leading);
            font-size: var(--_label-size);
            letter-spacing: var(--_label-tracking);
            font-weight: var(--_label-weight);
        }
    }

    .container.small {
        border-start-start-radius: var(--_container-shape-start-start);
        border-start-end-radius: var(--_container-shape-start-end);
        border-end-end-radius: var(--_container-shape-end-end);
        border-end-start-radius: var(--_container-shape-end-start);
        height: var(--_small-container-size);
        min-width: var(--_small-container-size);
        padding-block-start: var(--_small-container-padding-block-start);
        padding-block-end: var(--_small-container-padding-block-end);
        padding-inline-start: var(--_small-container-padding-inline-start);
        padding-inline-end: var(--_small-container-padding-inline-end);
    }

    .container.large {
        border-start-start-radius: var(--_container-shape-start-start);
        border-start-end-radius: var(--_container-shape-start-end);
        border-end-end-radius: var(--_container-shape-end-end);
        border-end-start-radius: var(--_container-shape-end-start);
        height: var(--_large-container-size);
        min-width: var(--_large-container-size);
        padding-block-start: var(--_large-container-padding-block-start);
        padding-block-end: var(--_large-container-padding-block-end);
        padding-inline-start: var(--_large-container-padding-inline-start);
        padding-inline-end: var(--_large-container-padding-inline-end);
    }

    .label {
        display: inline-flex;
        transform: scale(1);
        transform-origin: center;
        transition-duration: 100ms;
    }

    .container.small .label {
        transform: scale(0);
    }

    @media (forced-colors: active) {
        .container {
            forced-color-adjust: none;
        }

        .container.large {
            background: Highlight;
            color: HighlightText;
        }

        .container.small {
            background: Highlight;
        }
    }

    @media (prefers-contrast: more) {
        .container.large {
            background: Canvas;
            color: CanvasText;
            border: 1px solid CanvasText;
        }

        .container.small {
            background: CanvasText;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .container,
        .label {
            transition: none;
            animation: none;
        }
    }

    @media (prefers-contrast: less) {
        .container.large {
            opacity: 0.85;
        }

        .container.small {
            opacity: 0.85;
        }
    }
`

export const BadgeStyles = [
    css`:host {${Tokens};}`,
    StylePart,
]
