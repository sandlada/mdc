/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css } from 'lit'
import {
    CardDefinitionVariants,
    ElevatedCardDefinition,
    FilledCardDefinition,
    OutlinedCardDefinition
} from './card.definition'
import type { ElevationDefinition } from '../elevation/elevation.definition'
import type { RippleDefinition } from '../ripple/ripple.definition'
import { overrideTokens, stringifyTokens } from '../../utils/style'

const Stringify = stringifyTokens('--mdc-card')
const Filled = Stringify(FilledCardDefinition)
const Outlined = Stringify(OutlinedCardDefinition)
const Elevated = Stringify(ElevatedCardDefinition)

const StylePart = css`
    @layer mdc.card.component {
        :host {
            display: inline-flex;
            box-sizing: border-box;
            vertical-align: top;
            outline: none;
            -webkit-tap-highlight-color: transparent;
            margin-inline-start: var(--_container-margin-inline-start);
            margin-inline-end: var(--_container-margin-inline-end);
            margin-block-start: var(--_container-margin-block-start);
            margin-block-end: var(--_container-margin-block-end);
        }

        .container {
            all: unset;
            position: relative;
            display: flex;
            box-sizing: border-box;
            width: 100%;
            height: 100%;
            outline: none;
            border: none;
            transition: background-color 200ms ease, border-color 200ms ease, opacity 200ms ease;
        }
        .container {
            padding-inline-start: var(--_container-padding-inline-start);
            padding-inline-end: var(--_container-padding-inline-end);
            padding-block-start: var(--_container-padding-block-start);
            padding-block-end: var(--_container-padding-block-end);
        }
        .container.round {
            border-start-start-radius: var(--_round-container-shape-start-start);
            border-start-end-radius: var(--_round-container-shape-start-end);
            border-end-end-radius: var(--_round-container-shape-end-end);
            border-end-start-radius: var(--_round-container-shape-end-start);
        }
        .container.square {
            border-start-start-radius: var(--_square-container-shape-start-start);
            border-start-end-radius: var(--_square-container-shape-start-end);
            border-end-end-radius: var(--_square-container-shape-end-end);
            border-end-start-radius: var(--_square-container-shape-end-start);
        }

        .container.stacked {
            flex-direction: column;
        }

        .container.horizontal {
            flex-direction: row;
        }

        .container.interactive {
            cursor: pointer;
            user-select: none;
        }

        .container.disabled {
            pointer-events: none;
            cursor: not-allowed;
        }

        .container.soft-disabled {
            pointer-events: auto;
        }

        .container:is(.disabled, .soft-disabled) {
            user-select: none;
            opacity: var(--_disabled-container-opacity);
        }

        :host([disabled-cursor]) .container,
        :host([disabled-cursor]) .container.interactive {
            cursor: not-allowed;
        }

        .container > .background {
            position: absolute;
            inset: 0;
            box-sizing: border-box;
            border-radius: inherit;
            background-color: var(--_enabled-container-color);
            z-index: 0;
            pointer-events: none;
        }

        .container:is(.disabled, .soft-disabled) > .background {
            background-color: var(--_disabled-container-color);
        }

        .container > .outline {
            position: absolute;
            inset: 0;
            box-sizing: border-box;
            border-radius: inherit;
            border-style: solid;
            border-width: var(--_outline-width);
            border-color: var(--_enabled-outline-color);
            pointer-events: none;
            z-index: 1;
            transition: border-color 200ms ease;
        }

        .container.interactive:not(.disabled, .soft-disabled):hover > .outline {
            border-color: var(--_hovered-outline-color);
        }

        .container.interactive:not(.disabled, .soft-disabled):focus-visible > .outline {
            border-color: var(--_focused-outline-color);
        }

        .container.interactive:not(.disabled, .soft-disabled):active > .outline {
            border-color: var(--_pressed-outline-color);
        }

        .container:is(.disabled, .soft-disabled) > .outline {
            border-color: var(--_disabled-outline-color);
            opacity: var(--_disabled-outline-opacity);
        }

        .content {
            display: flex;
            flex-direction: inherit;
            box-sizing: border-box;
            position: relative;
            z-index: 1;
            width: 100%;
            height: 100%;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .container,
        .container * {
            transition: none;
            animation: none;
        }
        .container mdc-elevation {
            transition: none;
        }
    }

    @media (forced-colors: active) {
        .container {
            border: 1px solid CanvasText;
        }
        .container:is(.disabled, .soft-disabled) {
            border-color: GrayText;
        }
        .container > .outline {
            border-color: CanvasText;
        }
    }

    @media (prefers-contrast: more) {
        .container > .outline {
            border-color: CanvasText;
            border-width: 2px;
        }
        .content {
            color: CanvasText;
        }
        .background {
            background: Canvas;
        }
    }
    @media (prefers-contrast: less) {
        .container > .outline {
            border-color: GrayText;
            opacity: 0.2;
        }
        .content {
            color: ButtonText;
        }
        .background {
            background: ButtonFace;
        }
    }
`

const RippleStyles = overrideTokens<typeof RippleDefinition>('--mdc-ripple')({
    'hovered-color': `var(--_hovered-state-layer-color)`,
    'focused-color': `var(--_focused-state-layer-color)`,
    'pressed-color': `var(--_pressed-state-layer-color)`,
    'hovered-opacity': `var(--_hovered-state-layer-opacity)`,
    'focused-opacity': `var(--_focused-state-layer-opacity)`,
    'pressed-opacity': `var(--_pressed-state-layer-opacity)`,
})()

const ElevationStyles = overrideTokens<typeof ElevationDefinition>('--mdc-elevation')({
    'level': `var(--_enabled-container-elevation)`,
    'shadow-color': `var(--_enabled-container-shadow-color)`,
})()

const HoveredElevationStyles = overrideTokens<typeof ElevationDefinition>('--mdc-elevation')({
    'level': `var(--_hovered-container-elevation)`,
})()

const FocusedElevationStyles = overrideTokens<typeof ElevationDefinition>('--mdc-elevation')({
    'level': `var(--_focused-container-elevation)`,
})()

const PressedElevationStyles = overrideTokens<typeof ElevationDefinition>('--mdc-elevation')({
    'level': `var(--_pressed-container-elevation)`,
})()

const DisabledElevationStyles = overrideTokens<typeof ElevationDefinition>('--mdc-elevation')({
    'level': `var(--_disabled-container-elevation)`,
})()

export const CardStyles = [
    StylePart,
    css`
    @layer mdc.card.variable {
        :host([variant="filled"]){${Filled};}
        :host([variant="outlined"]){${Outlined};}
        :host([variant="elevated"]){${Elevated};}
    }

    @layer mdc.card.composite.ripple {
        .container mdc-ripple {
            border-radius: inherit;
            z-index: 0;
            ${RippleStyles};
        }
    }

    @layer mdc.card.composite.focus-ring {
        .container mdc-focus-ring {
            border-radius: inherit;
            z-index: 1;
        }
    }

    @layer mdc.card.composite.elevation {
        .container mdc-elevation {
            border-radius: inherit;
            z-index: -1;
            transition-duration: 200ms;
            ${ElevationStyles};
        }
        .container.interactive:not(.disabled, .soft-disabled):hover mdc-elevation {
            ${HoveredElevationStyles};
        }
        .container.interactive:not(.disabled, .soft-disabled):focus-visible mdc-elevation {
            ${FocusedElevationStyles};
        }
        .container.interactive:not(.disabled, .soft-disabled):active mdc-elevation {
            ${PressedElevationStyles};
        }
        .container:is(.disabled, .soft-disabled) mdc-elevation {
            ${DisabledElevationStyles};
        }
    }
`
]
