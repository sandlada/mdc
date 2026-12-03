/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Styles for `mdc-on-this-page-item`.
 */
import { css } from 'lit'
import { DisabledCursorStyles } from '../../utils/behaviors'
import { stringifyTokens } from '../../utils/style'
import { OnThisPageItemDefinition } from './on-this-page.definition'

const TokenString = stringifyTokens('--mdc-on-this-page-item')(OnThisPageItemDefinition)

export const OnThisPageItemStyles = [
    css`
    :host {
        ${TokenString};
        display: inline-flex;
        box-sizing: border-box;
        outline: none;
        user-select: none;
        -webkit-user-select: none;
        -webkit-tap-highlight-color: transparent;
    }

    :host([indicator-fit="full"]),
    :host-context([indicator-fit="full"]) {
        display: flex;
        width: 100%;
    }

    .item {
        display: inline-flex;
        align-items: center;
        position: relative;
        box-sizing: border-box;
        min-height: var(--_enabled-container-height);
        height: auto;
        padding-inline-start: var(--_enabled-container-padding-inline-start);
        padding-inline-end: var(--_enabled-container-padding-inline-end);
        padding-block-start: var(--_enabled-container-padding-block-start);
        padding-block-end: var(--_enabled-container-padding-block-end);
        border-top-left-radius: var(--_enabled-container-shape-start-start);
        border-top-right-radius: var(--_enabled-container-shape-start-end);
        border-bottom-left-radius: var(--_enabled-container-shape-end-start);
        border-bottom-right-radius: var(--_enabled-container-shape-end-end);
        background-color: var(--_enabled-container-color);
        color: var(--_enabled-label-color-unselected);
        text-decoration: none;
        cursor: pointer;
        outline: none;
        transition: color 200ms cubic-bezier(0.2, 0, 0, 1), font-weight 200ms cubic-bezier(0.2, 0, 0, 1);
    }

    :host([indicator-fit="full"]) .item,
    :host-context([indicator-fit="full"]) .item {
        width: 100%;
    }

    .item.level-2 {
        padding-inline-start: calc(var(--_enabled-container-padding-inline-start) + 12px);
    }

    .item.level-3 {
        padding-inline-start: calc(var(--_enabled-container-padding-inline-start) + 24px);
    }

    .item.level-4 {
        padding-inline-start: calc(var(--_enabled-container-padding-inline-start) + 36px);
    }

    .label {
        font-family: var(--_enabled-label-font);
        font-size: var(--_enabled-label-size);
        line-height: var(--_enabled-label-leading);
        font-weight: var(--_enabled-label-weight);
        letter-spacing: var(--_enabled-label-tracking);
        opacity: var(--_enabled-label-opacity);
        color: inherit;
        white-space: normal;
        word-break: break-word;
        transition: color 200ms cubic-bezier(0.2, 0, 0, 1), font-weight 200ms cubic-bezier(0.2, 0, 0, 1);
    }

    :host(:hover) .item:not(.disabled, .soft-disabled) {
        color: var(--_hovered-label-color);
    }

    :host(:focus-visible) .item:not(.disabled, .soft-disabled) {
        color: var(--_focused-label-color);
    }

    :host(:active) .item:not(.disabled, .soft-disabled) {
        color: var(--_pressed-label-color);
    }

    .item.active {
        color: var(--_enabled-label-color-selected);
    }

    .item.active .label {
        font-weight: var(--_enabled-label-weight-selected);
    }

    .item:is(.disabled, .soft-disabled) {
        color: var(--_disabled-label-color);
        cursor: default;
    }

    .item.disabled {
        pointer-events: none;
    }

    :host([disabled-cursor]) .item {
        cursor: not-allowed;
    }

    .item:is(.disabled, .soft-disabled) .label {
        opacity: var(--_disabled-label-opacity);
    }

    @media (prefers-reduced-motion: reduce) {
        .item,
        .label {
            transition: none;
            animation: none;
        }
    }

    @media (forced-colors: active) {
        .item.active {
            color: Highlight;
        }
        .item:is(.disabled, .soft-disabled) {
            color: GrayText;
        }
        .item:is(.disabled, .soft-disabled) .label {
            opacity: 1;
        }
    }

    @media (prefers-contrast: more) {
        .item.active {
            outline: 1px solid CanvasText;
        }
    }

    @media (prefers-contrast: less) {
        .item.active {
            outline: 1px solid GrayText;
        }
    }
`,
    DisabledCursorStyles,
]
