/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css } from 'lit'
import { stringifyTokens } from '../../utils/style'
import { SwipeToDismissDefinition } from './swipe-to-dismiss.definition'

const BaseTokens = stringifyTokens('--mdc-swipe-to-dismiss')(SwipeToDismissDefinition)

const StylePart = css`
    @layer mdc.swipe-to-dismiss.component {
        :host {
            display: block;
            overflow: hidden;
            box-sizing: border-box;
            touch-action: pan-y;
            --_swipe-offset: 0px;
            --_swipe-progress: 0;
        }

        :host([disabled]) {
            touch-action: auto;
        }

        [hidden] {
            display: none;
        }

        .container {
            position: relative;
            isolation: isolate;
            width: 100%;
            box-sizing: border-box;
            overflow: hidden;
            border-start-start-radius: var(--_container-shape-start-start);
            border-start-end-radius: var(--_container-shape-start-end);
            border-end-end-radius: var(--_container-shape-end-end);
            border-end-start-radius: var(--_container-shape-end-start);
        }

        .background {
            position: absolute;
            inset: 0;
            z-index: 0;
            display: flex;
            align-items: center;
            box-sizing: border-box;
            padding-inline: var(--_background-padding-inline);
            pointer-events: none;
            opacity: 0;
            transition: opacity 120ms ease;
        }

        .background.active {
            opacity: 1;
        }

        .start-background {
            justify-content: flex-start;
            background-color: var(--_start-background-color);
            color: var(--_start-content-color);
        }

        .end-background {
            justify-content: flex-end;
            background-color: var(--_end-background-color);
            color: var(--_end-content-color);
        }

        .foreground {
            position: relative;
            z-index: 1;
            width: 100%;
            box-sizing: border-box;
            will-change: transform;
            transform: translate3d(var(--_swipe-offset), 0, 0);
        }

        .container.dragging .foreground {
            user-select: none;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .background {
            transition: none;
        }
    }

    @media (forced-colors: active) {
        .background {
            border: 1px solid CanvasText;
            background-color: Canvas;
            color: CanvasText;
        }
        .background.threshold-reached {
            border-color: Highlight;
            color: Highlight;
        }
    }

    @media (prefers-contrast: more) {
        .background {
            border: 2px solid CanvasText;
        }
    }

    @media (prefers-contrast: less) {
        .background.active {
            opacity: 0.85;
        }
    }
`

export const SwipeToDismissStyles = [
    StylePart,
    css`
        @layer mdc.swipe-to-dismiss.variable {
            :host {
                ${BaseTokens};
            }
        }
    `,
]
