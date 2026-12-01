/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css } from 'lit'
import type { ElevationDefinition } from '../elevation/elevation.definition'
import { LegacyMenuDefinition } from './legacy-menu.definition'
import { overrideTokens, stringifyTokens } from '../../utils/style'

const legacyMenuTokens = stringifyTokens('--mdc-legacy-menu')(LegacyMenuDefinition)

const elevationStyles = overrideTokens<typeof ElevationDefinition>('--mdc-elevation')({
    'level': `var(--_enabled-container-elevation)`,
})()

export const LegacyMenuStyles = css`
    @layer mdc.legacy-menu.variable {
        :host { ${legacyMenuTokens}; }
    }

    @layer mdc.legacy-menu.base {
        :host {
            display: inline-block;
            max-width: 100%;
            outline: none;
            -webkit-tap-highlight-color: transparent;
        }

        .anchor {
            display: contents;
        }

        .layer {
            position: fixed;
            z-index: 1;
            inset: auto;
            width: max-content;
            max-width: none;
            margin: 0;
            padding: 0;
            border: 0;
            overflow: visible;
            background: transparent;
            color: inherit;
        }

        .layer:not(.is-mounted) {
            display: none;
        }

        .layer.is-unplaced {
            opacity: 0;
        }

        .surface {
            position: relative;
            box-sizing: border-box;
            display: grid;
            grid-template-rows: 1fr;
            min-width: var(--_enabled-container-min-width);
            max-width: var(--_enabled-container-max-width);
            max-height: var(--_enabled-container-max-height);
            overflow: visible;
            border-start-start-radius: var(--_enabled-container-shape-start-start);
            border-start-end-radius: var(--_enabled-container-shape-start-end);
            border-end-start-radius: var(--_enabled-container-shape-end-start);
            border-end-end-radius: var(--_enabled-container-shape-end-end);
            background-color: var(--_enabled-container-color);
            outline: none;
        }

        .clip {
            position: relative;
            z-index: 1;
            display: flex;
            flex-direction: column;
            min-height: 0;
            max-height: inherit;
            overflow: hidden;
            border-radius: inherit;
        }

        .items {
            display: flex;
            flex: 1 1 auto;
            flex-direction: column;
            box-sizing: border-box;
            min-height: 0;
            max-height: inherit;
            overflow-y: auto;
            overscroll-behavior: contain;
        }

        :host([has-overflow]) .surface .items,
        .surface.has-overflow .items {
            overflow: visible;
        }

        .surface.is-entering .items,
        .surface.is-closing .items {
            overflow: hidden;
        }

        .item-padding {
            display: flex;
            flex: 0 0 auto;
            flex-direction: column;
            box-sizing: border-box;
            padding-block-start: var(--_enabled-container-padding-block-start);
            padding-block-end: var(--_enabled-container-padding-block-end);
            padding-inline-start: var(--_enabled-container-padding-inline-start);
            padding-inline-end: var(--_enabled-container-padding-inline-end);
        }
    }

    @layer mdc.legacy-menu.layout {
        ::slotted(mdc-divider) {
            display: block;
            flex-shrink: 0;
            margin-block: 8px;
            background-color: var(--_enabled-divider-color);
            height: var(--_enabled-divider-thickness);
        }

        slot[name='section-label']::slotted(*) {
            display: flex;
            align-items: center;
            flex-shrink: 0;
            box-sizing: border-box;
            min-height: var(--_enabled-group-label-container-height);
            padding-inline: 16px;
        }
    }

    @layer mdc.legacy-menu.label {
        slot[name='section-label']::slotted(*) {
            font-family: var(--_enabled-group-label-font);
            font-size: var(--_enabled-group-label-size);
            font-weight: var(--_enabled-group-label-weight);
            letter-spacing: var(--_enabled-group-label-tracking);
            line-height: var(--_enabled-group-label-leading);
            color: var(--_enabled-group-label-color);
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
    }

    @layer mdc.legacy-menu.composite.elevation {
        .surface mdc-elevation {
            border-radius: inherit;
            position: absolute;
            inset: 0;
            z-index: 0;
            pointer-events: none;
            ${elevationStyles};
        }
    }

    @layer mdc.legacy-menu.motion {
        .surface.is-entering {
            animation: mdc-legacy-menu-enter 500ms cubic-bezier(0.3, 0, 0, 1);
        }

        .surface.is-closing {
            animation:
                mdc-legacy-menu-exit 250ms cubic-bezier(0.3, 0, 0.8, 0.15) forwards,
                mdc-legacy-menu-fade-exit 50ms linear 200ms forwards;
            pointer-events: none;
        }

        .surface.is-entering ::slotted(mdc-legacy-menu-item),
        .surface.is-entering ::slotted(mdc-legacy-menu-submenu) {
            animation: mdc-legacy-menu-row-enter 250ms cubic-bezier(0.2, 0, 0, 1) both;
            animation-delay: var(--_menu-item-open-delay, 0ms);
        }

        .surface.is-closing ::slotted(mdc-legacy-menu-item),
        .surface.is-closing ::slotted(mdc-legacy-menu-submenu) {
            animation: mdc-legacy-menu-row-exit 120ms linear both;
            animation-delay: var(--_menu-item-close-delay, 0ms);
        }

        .surface.is-above ::slotted(mdc-legacy-menu-item),
        .surface.is-above ::slotted(mdc-legacy-menu-submenu) {
            --_menu-item-rise: 4px;
        }

        .surface.quick,
        .surface.quick.is-entering,
        .surface.quick.is-closing {
            animation: none;
        }

        .surface.quick ::slotted(mdc-legacy-menu-item),
        .surface.quick ::slotted(mdc-legacy-menu-submenu) {
            animation: none;
        }

        @keyframes mdc-legacy-menu-enter {
            from {
                grid-template-rows: 0fr;
                opacity: 0;
            }
            10% {
                opacity: 1;
            }
            to {
                grid-template-rows: 1fr;
                opacity: 1;
            }
        }

        @keyframes mdc-legacy-menu-exit {
            from {
                grid-template-rows: 1fr;
            }
            to {
                grid-template-rows: 0fr;
            }
        }

        @keyframes mdc-legacy-menu-fade-exit {
            from {
                opacity: 1;
            }
            to {
                opacity: 0;
            }
        }

        @keyframes mdc-legacy-menu-row-enter {
            from {
                opacity: 0;
                transform: translateY(var(--_menu-item-rise, -4px));
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }

        @keyframes mdc-legacy-menu-row-exit {
            from {
                opacity: 1;
            }
            to {
                opacity: 0;
            }
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .surface,
        .surface.is-entering,
        .surface.is-closing {
            scroll-behavior: auto;
            animation: none;
        }
        .surface ::slotted(mdc-legacy-menu-item),
        .surface ::slotted(mdc-legacy-menu-submenu) {
            animation: none;
        }
    }

    @media (forced-colors: active) {
        .surface {
            border: 1px solid CanvasText;
        }
        ::slotted(mdc-divider) {
            background-color: CanvasText;
        }
        slot[name='section-label']::slotted(*) {
            color: CanvasText;
        }
    }

    @media (prefers-contrast: more) {
        .surface {
            border: 2px solid CanvasText;
        }
        ::slotted(mdc-divider) {
            background-color: CanvasText;
        }
        slot[name='section-label']::slotted(*) {
            color: CanvasText;
        }
    }

    @media (prefers-contrast: less) {
        .surface {
            border: 1px solid GrayText;
        }
        ::slotted(mdc-divider) {
            background-color: GrayText;
        }
        slot[name='section-label']::slotted(*) {
            color: GrayText;
        }
    }

    @media (prefers-reduced-transparency: reduce) {
        .surface {
            backdrop-filter: none;
            opacity: 1;
        }
    }
`
