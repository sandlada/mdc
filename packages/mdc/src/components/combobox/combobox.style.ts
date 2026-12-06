/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Easing } from '@sandlada/mdk'
import { css, unsafeCSS } from 'lit'
import { DensityStyles, denseBlockSize, overrideTokens, stringifyTokens } from '../../utils/style'
import type { ElevationDefinition } from '../elevation/elevation.definition'
import { StandardComboboxDefinition, VibrantComboboxDefinition } from './combobox.definition'

const StandardEasing = unsafeCSS(Easing.Standard.ToCSSValue())
const EmphasizedDecelerateEasing = unsafeCSS(Easing.EmphasizedDecelerate.ToCSSValue())
const EmphasizedAccelerateEasing = unsafeCSS(Easing.EmphasizedAccelerate.ToCSSValue())

const Stringify = stringifyTokens('--mdc-combobox')
const StandardTokens = Stringify(StandardComboboxDefinition)
const VibrantTokens = Stringify(VibrantComboboxDefinition)

const ElevationBridge = overrideTokens<typeof ElevationDefinition>('--mdc-elevation')({
    'level': `var(--_menu-container-elevation)`,
})()

const VariablePart = css`
    @layer mdc.combobox.variable {
        :host([menu-color-style='standard']),
        :host(:not([menu-color-style])) {
            ${StandardTokens};
        }
        :host([menu-color-style='vibrant']) {
            ${VibrantTokens};
        }
    }
`

const ComponentPart = css`
    @layer mdc.combobox.component {
        :host {
            position: relative;
            display: inline-flex;
            flex-direction: column;
            vertical-align: top;
            outline: none;
            box-sizing: border-box;
            min-width: 240px;
            -webkit-tap-highlight-color: transparent;
        }

        :host([open]) {
            z-index: 1;
        }

        .field {
            width: 100%;
        }

        .combobox-control {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: var(--_chips-gap);
            width: 100%;
            min-height: ${denseBlockSize('24px', '20px')};
        }

        .chips {
            display: contents;
        }

        .input {
            flex: 1 1 80px;
            min-width: 60px;
            width: 100%;
            background: transparent;
            border: none;
            outline: none;
            padding: 0;
            margin: 0;
            box-sizing: border-box;
            font-family: var(--_input-text-font);
            font-size: var(--_input-text-size);
            font-weight: var(--_input-text-weight);
            line-height: var(--_input-text-leading);
            letter-spacing: var(--_input-text-tracking);
            color: var(--_enabled-input-text-color);
            caret-color: var(--_caret-color);
        }

        .input::placeholder {
            color: var(--_enabled-placeholder-color);
            opacity: 1;
            transition: opacity 150ms ${StandardEasing};
        }

        .input.hide-placeholder::placeholder {
            opacity: 0;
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

        :host([disabled-cursor]) .input,
        :host([disabled-cursor]) .clear-button,
        :host([disabled-cursor]) .toggle-button {
            cursor: not-allowed;
        }

        :host([align-end]) .input {
            text-align: end;
        }

        .trailing-control-wrapper {
            display: inline-flex;
            align-items: center;
            justify-content: center;
        }

        .clear-button,
        .toggle-button {
            --mdc-icon-button-standard-enabled-icon-color: var(--_enabled-dropdown-icon-color);
        }

        :host([open]) .toggle-button {
            --mdc-icon-button-standard-enabled-icon-color: var(--_focused-dropdown-icon-color);
        }

        :host([error]) .toggle-button,
        .field[invalid] .toggle-button {
            --mdc-icon-button-standard-enabled-icon-color: var(--_invalid-dropdown-icon-color);
        }

        .toggle-icon {
            transition: transform 200ms ${EmphasizedDecelerateEasing};
        }

        :host([open]) .toggle-icon {
            transform: rotate(180deg);
        }

        .loading-spinner {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: var(--_loading-indicator-size);
            height: var(--_loading-indicator-size);
            box-sizing: border-box;
            border: 2px solid color-mix(in srgb, var(--_loading-indicator-color) 24%, transparent);
            border-block-start-color: var(--_loading-indicator-color);
            border-radius: 50%;
            animation: mdc-combobox-spin 800ms linear infinite;
        }

        @keyframes mdc-combobox-spin {
            to {
                transform: rotate(360deg);
            }
        }

        .menu {
            position: fixed;
            inset: auto;
            top: 0;
            left: 0;
            margin: 0;
            border: none;
            z-index: 1;
            display: none;
            flex-direction: column;
            box-sizing: border-box;
            min-width: var(--_menu-container-min-width);
            max-height: var(--_menu-container-max-height);
            padding-block: var(--_menu-container-padding-block-start) var(--_menu-container-padding-block-end);
            padding-inline: var(--_menu-container-padding-inline-start) var(--_menu-container-padding-inline-end);
            background-color: var(--_menu-container-color);
            color: inherit;
            border-start-start-radius: var(--_menu-container-shape-start-start);
            border-start-end-radius: var(--_menu-container-shape-start-end);
            border-end-start-radius: var(--_menu-container-shape-end-start);
            border-end-end-radius: var(--_menu-container-shape-end-end);
            opacity: 0;
            transform: scaleY(0.88);
            transform-origin: top center;
            transition:
                opacity 150ms ${EmphasizedAccelerateEasing},
                transform 150ms ${EmphasizedAccelerateEasing},
                overlay 150ms allow-discrete,
                display 150ms allow-discrete;
            ${ElevationBridge};
        }

        .menu.open,
        .menu:popover-open {
            display: flex;
            opacity: 1;
            transform: scaleY(1);
            transition:
                opacity 200ms ${EmphasizedDecelerateEasing},
                transform 200ms ${EmphasizedDecelerateEasing},
                overlay 200ms allow-discrete,
                display 200ms allow-discrete;
        }

        @starting-style {
            .menu.open,
            .menu:popover-open {
                opacity: 0;
                transform: scaleY(0.88);
            }
        }

        .menu[data-placement^='top'] {
            transform-origin: bottom center;
        }

        .menu.quick {
            transition: none;
        }

        .menu-items {
            position: relative;
            z-index: 1;
            display: flex;
            flex-direction: column;
            overflow-y: auto;
            overscroll-behavior: contain;
            max-height: inherit;
        }

        .empty-state {
            display: flex;
            align-items: center;
            gap: 8px;
            padding-block-start: var(--_empty-padding-block-start);
            padding-block-end: var(--_empty-padding-block-end);
            padding-inline-start: var(--_empty-padding-inline-start);
            padding-inline-end: var(--_empty-padding-inline-end);
            font-family: var(--_empty-text-font);
            font-size: var(--_empty-text-size);
            font-weight: var(--_empty-text-weight);
            line-height: var(--_empty-text-leading);
            letter-spacing: var(--_empty-text-tracking);
            color: var(--_empty-text-color);
        }
    }
`

const A11yPart = css`
    @layer mdc.combobox.a11y {
        @media (prefers-reduced-motion: reduce) {
            .input::placeholder,
            .toggle-icon,
            .menu,
            .menu.open,
            .menu:popover-open {
                transition: none;
            }
            .loading-spinner {
                animation: none;
            }
        }

        @media (prefers-reduced-transparency: reduce) {
            .menu {
                backdrop-filter: none;
            }
        }

        @media (prefers-contrast: more) {
            .menu {
                outline: 2px solid currentColor;
            }
        }

        @media (prefers-contrast: less) {
            .menu {
                transition-duration: 200ms;
            }
        }

        @media (forced-colors: active) {
            .input {
                color: CanvasText;
            }
            :host(:is([disabled], [soft-disabled])) .input {
                color: GrayText;
                opacity: 1;
            }
            .loading-spinner {
                border-color: CanvasText;
                border-block-start-color: Highlight;
            }
            .menu {
                background-color: Canvas;
                color: CanvasText;
                outline: 1px solid CanvasText;
                forced-color-adjust: none;
            }
            .empty-state {
                color: CanvasText;
            }
        }
    }
`

export const ComboboxStyles = [DensityStyles, VariablePart, ComponentPart, A11yPart]
