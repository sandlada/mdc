/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Easing, State } from '@sandlada/mdk'
import { css, unsafeCSS } from 'lit'
import { DisabledCursorStyles } from '../../utils/behaviors'
import type { ElevationDefinition } from '../elevation/elevation.definition'
import type { FocusRingDefinition } from '../focus-ring/focus-ring.definition'
import type { IconDefinition } from '../icon/icon.definition'
import type { RippleDefinition } from '../ripple/ripple.definition'
import { LegacyMenuSubmenuDefinition } from './legacy-menu-submenu.definition'
import { overrideTokens, stringifyTokens } from '../../utils/style'

const legacyMenuSubmenuTokens = stringifyTokens('--mdc-legacy-menu-submenu')(LegacyMenuSubmenuDefinition)

const emphasizedEasing = unsafeCSS(Easing.Emphasized.ToCSSValue())

const rippleStyles = overrideTokens<typeof RippleDefinition>('--mdc-ripple')({
    'enabled-hovered-color': `var(--_enabled-trigger-label-color)`,
    'enabled-focused-color': `var(--_enabled-trigger-label-color)`,
    'enabled-pressed-color': `var(--_enabled-trigger-label-color)`,
    'enabled-hovered-opacity': State.HoveredStateLayerOpacity,
    'enabled-focused-opacity': State.FocusedStateLayerOpacity,
    'enabled-pressed-opacity': State.PressedStateLayerOpacity,
})()

const focusRingStyles = overrideTokens<typeof FocusRingDefinition>('--mdc-focus-ring')({
    'shape-start-start': `var(--_enabled-container-shape-start-start)`,
    'shape-start-end': `var(--_enabled-container-shape-start-end)`,
    'shape-end-start': `var(--_enabled-container-shape-end-start)`,
    'shape-end-end': `var(--_enabled-container-shape-end-end)`,
})()

const elevationStyles = overrideTokens<typeof ElevationDefinition>('--mdc-elevation')({
    'level': `var(--_enabled-container-elevation)`,
})()

const leadingIconStyles = overrideTokens<typeof IconDefinition>('--mdc-icon')({
    'enabled-size': `var(--_enabled-trigger-leading-icon-size)`,
})()

export const LegacyMenuSubmenuStyles = [
    css`
    @layer mdc.legacy-menu-submenu.variable {
        :host { ${legacyMenuSubmenuTokens}; }
    }

    @layer mdc.legacy-menu-submenu.base {
        :host {
            display: block;
            outline: none;
            -webkit-tap-highlight-color: transparent;
        }

        .host {
            position: relative;
            display: block;
        }

        .trigger {
            all: unset;
            position: relative;
            box-sizing: border-box;
            display: flex;
            align-items: center;
            gap: var(--_enabled-trigger-leading-icon-label-space);
            width: 100%;
            min-height: var(--_enabled-trigger-container-height);
            padding-inline: 12px;
            background-color: var(--_enabled-trigger-container-color);
            color: var(--_enabled-trigger-label-color);
            text-align: start;
            cursor: pointer;
            outline: none;
            -webkit-tap-highlight-color: transparent;
            transition: background-color 200ms ${emphasizedEasing};
        }

        :host([open]) .trigger {
            background-color: var(--_enabled-trigger-container-color-open);
            color: var(--_enabled-trigger-label-color-open);
        }

        .trigger:is(.disabled, .soft-disabled) {
            cursor: default;
        }

        .trigger.disabled {
            pointer-events: none;
        }

        .trigger:is(.disabled, .soft-disabled) .trigger-label {
            color: var(--_disabled-trigger-label-color);
            opacity: var(--_disabled-trigger-label-opacity);
        }

        .trigger:is(.disabled, .soft-disabled) .trigger-leading {
            color: var(--_disabled-trigger-leading-icon-color);
            opacity: var(--_disabled-trigger-leading-icon-opacity);
        }

        .trigger:is(.disabled, .soft-disabled) .trigger-icon {
            color: var(--_disabled-trigger-icon-color);
            opacity: var(--_disabled-trigger-icon-opacity);
        }

        :host([disabled-cursor]) .trigger {
            pointer-events: auto;
            cursor: not-allowed;
        }

        .nested-layer {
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

        .nested-layer:not(.is-mounted) {
            display: none;
        }

        .nested-layer.is-unplaced {
            opacity: 0;
        }

        .nested-surface {
            position: relative;
            box-sizing: border-box;
            display: grid;
            grid-template-rows: 1fr;
            min-inline-size: var(--_enabled-container-min-width);
            max-inline-size: var(--_enabled-container-max-width);
            max-block-size: var(--_enabled-container-max-height);
            overflow: visible;
            border-start-start-radius: var(--_enabled-container-shape-start-start);
            border-start-end-radius: var(--_enabled-container-shape-start-end);
            border-end-start-radius: var(--_enabled-container-shape-end-start);
            border-end-end-radius: var(--_enabled-container-shape-end-end);
            background-color: var(--_enabled-container-color);
            outline: none;
        }

        .nested-clip {
            position: relative;
            z-index: 1;
            display: flex;
            flex-direction: column;
            min-height: 0;
            max-block-size: inherit;
            overflow: hidden;
            border-radius: inherit;
        }

        .nested-items {
            display: flex;
            flex: 1 1 auto;
            flex-direction: column;
            box-sizing: border-box;
            min-inline-size: 0;
            min-block-size: 0;
            max-inline-size: inherit;
            max-block-size: inherit;
            overflow-y: auto;
            overscroll-behavior: contain;
        }

        .nested-surface.is-entering .nested-items,
        .nested-surface.is-closing .nested-items {
            overflow: hidden;
        }

        .nested-padding {
            display: flex;
            flex: 0 0 auto;
            flex-direction: column;
            box-sizing: border-box;
            min-inline-size: var(--_enabled-container-min-width);
            padding-block-start: var(--_enabled-container-padding-block-start);
            padding-block-end: var(--_enabled-container-padding-block-end);
            padding-inline-start: var(--_enabled-container-padding-inline-start);
            padding-inline-end: var(--_enabled-container-padding-inline-end);
        }
    }

    @layer mdc.legacy-menu-submenu.layout {
        slot[name='trigger'] {
            display: contents;
        }

        .trigger-leading {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            color: var(--_enabled-trigger-leading-icon-color);
            ${leadingIconStyles};
        }

        .trigger-leading[hidden] {
            display: none;
        }

        :host([open]) .trigger-leading {
            color: var(--_enabled-trigger-leading-icon-color-open);
        }

        ::slotted([slot='leading']) {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            inline-size: var(--_enabled-trigger-leading-icon-size);
            block-size: var(--_enabled-trigger-leading-icon-size);
            font-size: var(--_enabled-trigger-leading-icon-size);
        }

        .trigger-label {
            flex: 1;
            min-width: 0;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .trigger-icon {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            width: var(--_enabled-trigger-icon-size);
            height: var(--_enabled-trigger-icon-size);
            color: var(--_enabled-trigger-icon-color);
        }

        :host([open]) .trigger-icon {
            color: var(--_enabled-trigger-icon-color-open);
        }

        .trigger-icon svg {
            width: var(--_enabled-trigger-icon-size);
            height: var(--_enabled-trigger-icon-size);
            fill: currentColor;
        }

        :dir(rtl) .trigger-icon svg {
            transform: scaleX(-1);
        }
    }

    @layer mdc.legacy-menu-submenu.label {
        .trigger-label {
            font-family: var(--_enabled-trigger-label-font);
            font-size: var(--_enabled-trigger-label-size);
            font-weight: var(--_enabled-trigger-label-weight);
            letter-spacing: var(--_enabled-trigger-label-tracking);
            line-height: var(--_enabled-trigger-label-leading);
            color: var(--_enabled-trigger-label-color);
        }

        :host([open]) .trigger-label {
            color: var(--_enabled-trigger-label-color-open);
        }
    }

    @layer mdc.legacy-menu-submenu.composite.ripple {
        .trigger mdc-ripple {
            border-radius: inherit;
            z-index: 0;
            ${rippleStyles};
        }
    }

    @layer mdc.legacy-menu-submenu.composite.focus-ring {
        .trigger mdc-focus-ring {
            border-radius: inherit;
            z-index: 1;
            ${focusRingStyles};
        }
    }

    @layer mdc.legacy-menu-submenu.composite.elevation {
        .nested-surface mdc-elevation {
            border-radius: inherit;
            position: absolute;
            inset: 0;
            z-index: 0;
            pointer-events: none;
            ${elevationStyles};
        }
    }

    @layer mdc.legacy-menu-submenu.motion {
        .nested-surface.is-entering {
            animation: mdc-legacy-submenu-enter 500ms cubic-bezier(0.3, 0, 0, 1);
        }

        .nested-surface.is-closing {
            animation:
                mdc-legacy-submenu-exit 250ms cubic-bezier(0.3, 0, 0.8, 0.15) forwards,
                mdc-legacy-submenu-fade-exit 50ms linear 200ms forwards;
            pointer-events: none;
        }

        .nested-surface.is-entering ::slotted(mdc-legacy-menu-item),
        .nested-surface.is-entering ::slotted(mdc-legacy-menu-submenu) {
            animation: mdc-legacy-submenu-row-enter 250ms cubic-bezier(0.2, 0, 0, 1) both;
            animation-delay: var(--_menu-item-open-delay, 0ms);
        }

        .nested-surface.is-closing ::slotted(mdc-legacy-menu-item),
        .nested-surface.is-closing ::slotted(mdc-legacy-menu-submenu) {
            animation: mdc-legacy-submenu-row-exit 120ms linear both;
            animation-delay: var(--_menu-item-close-delay, 0ms);
        }

        .nested-surface.is-above ::slotted(mdc-legacy-menu-item),
        .nested-surface.is-above ::slotted(mdc-legacy-menu-submenu) {
            --_menu-item-rise: 4px;
        }

        .nested-surface.quick,
        .nested-surface.quick.is-entering,
        .nested-surface.quick.is-closing {
            animation: none;
        }

        .nested-surface.quick ::slotted(mdc-legacy-menu-item),
        .nested-surface.quick ::slotted(mdc-legacy-menu-submenu) {
            animation: none;
        }

        @keyframes mdc-legacy-submenu-enter {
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

        @keyframes mdc-legacy-submenu-exit {
            from {
                grid-template-rows: 1fr;
            }
            to {
                grid-template-rows: 0fr;
            }
        }

        @keyframes mdc-legacy-submenu-fade-exit {
            from {
                opacity: 1;
            }
            to {
                opacity: 0;
            }
        }

        @keyframes mdc-legacy-submenu-row-enter {
            from {
                opacity: 0;
                transform: translateY(var(--_menu-item-rise, -4px));
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }

        @keyframes mdc-legacy-submenu-row-exit {
            from {
                opacity: 1;
            }
            to {
                opacity: 0;
            }
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .trigger,
        .nested-surface,
        .nested-surface.is-entering,
        .nested-surface.is-closing {
            scroll-behavior: auto;
            transition: none;
            animation: none;
        }
        .nested-surface ::slotted(mdc-legacy-menu-item),
        .nested-surface ::slotted(mdc-legacy-menu-submenu) {
            animation: none;
        }
    }

    @media (forced-colors: active) {
        .nested-surface {
            border: 1px solid CanvasText;
        }
        .trigger:is(.disabled, .soft-disabled) {
            opacity: 1;
            color: GrayText;
        }
        .trigger-label {
            color: CanvasText;
        }
    }

    @media (prefers-contrast: more) {
        .nested-surface {
            border: 2px solid CanvasText;
        }
        .trigger-label {
            color: CanvasText;
        }
    }

    @media (prefers-contrast: less) {
        .nested-surface {
            border: 1px solid GrayText;
        }
        .trigger-label {
            color: GrayText;
        }
    }

    @media (prefers-reduced-transparency: reduce) {
        .nested-surface {
            backdrop-filter: none;
            opacity: 1;
        }
    }
`,
    DisabledCursorStyles,
]
