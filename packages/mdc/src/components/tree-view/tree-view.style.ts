/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css } from 'lit'
import { DensityStyles, stringifyTokens } from '../../utils/style'
import { TreeViewDefinition } from './tree-view.definition'

const Tokens = stringifyTokens('--mdc-tree-view')(TreeViewDefinition)

export const TreeViewStyles = [
    DensityStyles,
    css`
        @layer mdc.tree-view.variable {
            :host {
                ${Tokens}
            }
        }

        @layer mdc.tree-view.base {
            :host {
                display: block;
                outline: none;
                -webkit-tap-highlight-color: transparent;
            }

            :host([hidden]) {
                display: none;
            }

            .tree {
                display: flex;
                flex-direction: column;
                inline-size: 100%;
                padding-block: max(0px, calc(4px + var(--_density-offset) * 0.5));
            }

            :host([disabled]) ::slotted(mdc-tree-item) {
                pointer-events: none;
            }
        }

        @layer mdc.tree-view.a11y {
            @media (prefers-reduced-motion: reduce) {
                .tree {
                    scroll-behavior: auto;
                }
            }

            @media (prefers-reduced-transparency: reduce) {
                :host([disabled]) ::slotted(mdc-tree-item) {
                    opacity: 1;
                }
            }

            @media (prefers-contrast: more) {
                .tree {
                    outline: 1px solid currentColor;
                }
            }

            @media (prefers-contrast: less) {
                :host([disabled]) ::slotted(mdc-tree-item) {
                    opacity: 0.5;
                }
            }

            @media (forced-colors: active) {
                :host([disabled]) ::slotted(mdc-tree-item) {
                    opacity: 0.38;
                }
            }
        }
    `,
]
