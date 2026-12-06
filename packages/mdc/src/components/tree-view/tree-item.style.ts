/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Easing } from '@sandlada/mdk'
import { css, unsafeCSS } from 'lit'
import { DensityStyles, stringifyTokens } from '../../utils/style'
import { TreeViewDefinition } from './tree-view.definition'

const Tokens = stringifyTokens('--mdc-tree-view')(TreeViewDefinition)
const StandardEasing = unsafeCSS(Easing.Standard.ToCSSValue())

export const TreeItemStyles = [
    DensityStyles,
    css`
        @layer mdc.tree-item.variable {
            :host {
                ${Tokens}
            }
        }

        @layer mdc.tree-item.base {
            :host {
                display: block;
                color: inherit;
                outline: none;
            }

            :host([hidden]),
            [hidden] {
                display: none;
            }

            .row {
                display: flex;
                align-items: center;
                gap: 8px;
                min-block-size: max(32px, calc(var(--_row-min-block-size) + var(--_density-offset)));
                padding-inline: 4px;
                box-sizing: border-box;
                cursor: pointer;
                color: var(--_enabled-row-label-color);
                outline: none;
            }

            .row.selected {
                background-color: var(--_selected-row-color);
                color: var(--_selected-row-label-color);
            }

            .row:focus-visible {
                outline: 2px solid var(--_active-row-outline-color);
                outline-offset: -2px;
            }

            :host([disabled]) .row,
            :host([loading]) .row {
                cursor: default;
                opacity: var(--_disabled-content-opacity);
            }

            .expand-icon,
            .spacer {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                inline-size: var(--_icon-size);
                block-size: var(--_icon-size);
                flex-shrink: 0;
                color: var(--_enabled-row-icon-color);
            }

            .slot-wrapper {
                display: inline-flex;
                align-items: center;
                flex-shrink: 0;
            }

            .expand-icon mdc-icon {
                font-size: var(--_icon-size);
                transition: rotate 200ms ${StandardEasing};
            }

            .row.expanded .expand-icon mdc-icon {
                rotate: 180deg;
            }

            .row.loading .expand-icon mdc-icon {
                animation: mdc-tree-loading var(--_loading-duration) linear infinite;
            }

            .label {
                min-inline-size: 0;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
                font-family: var(--_row-label-font);
                font-size: var(--_row-label-size);
                line-height: var(--_row-label-leading);
                font-weight: var(--_row-label-weight);
                letter-spacing: var(--_row-label-tracking);
            }

            .children {
                margin-inline-start: var(--_row-indent);
            }

            .visually-hidden {
                position: absolute;
                clip-path: inset(50%);
                overflow: hidden;
                inline-size: 1px;
                block-size: 1px;
                margin: -1px;
                white-space: nowrap;
            }
        }

        @keyframes mdc-tree-loading {
            to {
                rotate: 360deg;
            }
        }

        @layer mdc.tree-item.a11y {
            @media (prefers-reduced-motion: reduce) {
                .expand-icon mdc-icon {
                    transition: none;
                }

                .row.loading .expand-icon mdc-icon {
                    animation: none;
                }
            }

            @media (prefers-reduced-transparency: reduce) {
                :host([disabled]) .row,
                :host([loading]) .row {
                    opacity: 1;
                }
            }

            @media (prefers-contrast: more) {
                .row:focus-visible {
                    outline-width: 3px;
                }

                .row.selected {
                    outline: 1px solid currentColor;
                    outline-offset: -1px;
                }
            }

            @media (prefers-contrast: less) {
                .row {
                    opacity: 0.88;
                }
            }

            @media (forced-colors: active) {
                .row,
                .expand-icon {
                    color: CanvasText;
                    forced-color-adjust: none;
                }

                .row.selected {
                    background-color: Highlight;
                    color: HighlightText;
                }

                .row:focus-visible {
                    outline-color: Highlight;
                }

                :host([disabled]) .row {
                    color: GrayText;
                }
            }
        }
    `,
]
