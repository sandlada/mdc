/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css, unsafeCSS } from 'lit'
import type { ElevationDefinition } from '../elevation/elevation.definition'
import type { FocusRingDefinition } from '../focus-ring/focus-ring.definition'
import type { RippleDefinition } from '../ripple/ripple.definition'
import { overrideTokens, stringifyTokens } from '../../utils/style'
import { SurfaceDefinition, SurfaceToneDefinitions, resolveTonalElevationPercent } from './surface.definition'
import { SurfaceElevationLevels, SurfaceTone } from './surface.interface'

const Stringify = stringifyTokens('--mdc-surface')
const BaseTokens = Stringify(SurfaceDefinition)

const ToneVariableRules = Object.values(SurfaceTone)
    .map((tone) => `:host([tone="${tone}"]) { ${Stringify(SurfaceToneDefinitions[tone]).cssText} }`)
    .join('\n')

const TonalElevationRules = SurfaceElevationLevels
    .map((level) => `:host([tonal-elevation="${level}"]) { --_tonal-tint-percent: ${resolveTonalElevationPercent(level)}%; }`)
    .join('\n')

const ShadowElevationRules = SurfaceElevationLevels
    .map((level) => `:host([shadow-elevation="${level}"]) { --_shadow-elevation-level: ${level}; }`)
    .join('\n')

const RippleStyles = overrideTokens<typeof RippleDefinition>('--mdc-ripple')({
    'hovered-color': `var(--_hovered-state-layer-color)`,
    'focused-color': `var(--_focused-state-layer-color)`,
    'pressed-color': `var(--_pressed-state-layer-color)`,
    'hovered-opacity': `var(--_hovered-state-layer-opacity)`,
    'focused-opacity': `var(--_focused-state-layer-opacity)`,
    'pressed-opacity': `var(--_pressed-state-layer-opacity)`,
})()

const ElevationStyles = overrideTokens<typeof ElevationDefinition>('--mdc-elevation')({
    'level': `var(--_shadow-elevation-level)`,
    'shadow-color': `var(--_enabled-container-shadow-color)`,
})()

const FocusRingStyles = overrideTokens<typeof FocusRingDefinition>('--mdc-focus-ring')({
    'color': `var(--_focused-indicator-color)`,
    'outward-offset': `var(--_focused-indicator-offset)`,
    'width': `var(--_focused-indicator-thickness)`,
})()

const StylePart = css`
    @layer mdc.surface.component {
        :host {
            display: block;
            box-sizing: border-box;
            outline: none;
            -webkit-tap-highlight-color: transparent;
            color: var(--_enabled-content-color);
            --mdc-surface-content-color: var(--_enabled-content-color);
            --_tonal-tint-percent: 0%;
            --_shadow-elevation-level: 0;
            margin-inline-start: var(--_container-margin-inline-start);
            margin-inline-end: var(--_container-margin-inline-end);
            margin-block-start: var(--_container-margin-block-start);
            margin-block-end: var(--_container-margin-block-end);
        }

        .container {
            all: unset;
            position: relative;
            isolation: isolate;
            display: flex;
            flex-direction: column;
            box-sizing: border-box;
            width: 100%;
            height: 100%;
            color: inherit;
            outline: none;
            border: none;
            transition: background-color 200ms ease, color 200ms ease, border-color 200ms ease, opacity 200ms ease;
        }

        .container.shape-none {
            border-start-start-radius: var(--_none-container-shape-start-start);
            border-start-end-radius: var(--_none-container-shape-start-end);
            border-end-end-radius: var(--_none-container-shape-end-end);
            border-end-start-radius: var(--_none-container-shape-end-start);
        }
        .container.shape-extra-small {
            border-start-start-radius: var(--_extra-small-container-shape-start-start);
            border-start-end-radius: var(--_extra-small-container-shape-start-end);
            border-end-end-radius: var(--_extra-small-container-shape-end-end);
            border-end-start-radius: var(--_extra-small-container-shape-end-start);
        }
        .container.shape-small {
            border-start-start-radius: var(--_small-container-shape-start-start);
            border-start-end-radius: var(--_small-container-shape-start-end);
            border-end-end-radius: var(--_small-container-shape-end-end);
            border-end-start-radius: var(--_small-container-shape-end-start);
        }
        .container.shape-medium {
            border-start-start-radius: var(--_medium-container-shape-start-start);
            border-start-end-radius: var(--_medium-container-shape-start-end);
            border-end-end-radius: var(--_medium-container-shape-end-end);
            border-end-start-radius: var(--_medium-container-shape-end-start);
        }
        .container.shape-large {
            border-start-start-radius: var(--_large-container-shape-start-start);
            border-start-end-radius: var(--_large-container-shape-start-end);
            border-end-end-radius: var(--_large-container-shape-end-end);
            border-end-start-radius: var(--_large-container-shape-end-start);
        }
        .container.shape-extra-large {
            border-start-start-radius: var(--_extra-large-container-shape-start-start);
            border-start-end-radius: var(--_extra-large-container-shape-start-end);
            border-end-end-radius: var(--_extra-large-container-shape-end-end);
            border-end-start-radius: var(--_extra-large-container-shape-end-start);
        }
        .container.shape-full {
            border-start-start-radius: var(--_full-container-shape-start-start);
            border-start-end-radius: var(--_full-container-shape-start-end);
            border-end-end-radius: var(--_full-container-shape-end-end);
            border-end-start-radius: var(--_full-container-shape-end-start);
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
            color: var(--_disabled-content-color);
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
            transition: background-color 200ms ease;
        }

        :host([tonal-elevation="1"]) .container:not(.disabled, .soft-disabled) > .background,
        :host([tonal-elevation="2"]) .container:not(.disabled, .soft-disabled) > .background,
        :host([tonal-elevation="3"]) .container:not(.disabled, .soft-disabled) > .background,
        :host([tonal-elevation="4"]) .container:not(.disabled, .soft-disabled) > .background,
        :host([tonal-elevation="5"]) .container:not(.disabled, .soft-disabled) > .background {
            background-color: color-mix(
                in srgb,
                var(--_surface-tint-color) var(--_tonal-tint-percent),
                var(--_enabled-container-color)
            );
        }

        .container.selected:not(.disabled, .soft-disabled) > .background::after {
            content: '';
            position: absolute;
            inset: 0;
            border-radius: inherit;
            background-color: var(--_selected-state-layer-color);
            opacity: var(--_selected-state-layer-opacity);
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

        .container.selected:not(.disabled, .soft-disabled) > .outline {
            border-color: var(--_selected-outline-color);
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

        .content-clip {
            position: relative;
            z-index: 1;
            display: flex;
            flex-direction: inherit;
            box-sizing: border-box;
            width: 100%;
            height: 100%;
            border-radius: inherit;
        }

        .content-clip.clipped {
            overflow: hidden;
        }

        .content {
            display: flex;
            flex-direction: inherit;
            box-sizing: border-box;
            position: relative;
            width: 100%;
            height: 100%;
            color: inherit;
            padding-inline-start: var(--_container-padding-inline-start);
            padding-inline-end: var(--_container-padding-inline-end);
            padding-block-start: var(--_container-padding-block-start);
            padding-block-end: var(--_container-padding-block-end);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .container,
        .container > .background,
        .container > .outline,
        .container mdc-elevation {
            transition: none;
            animation: none;
        }
    }

    @media (forced-colors: active) {
        .container {
            border: 1px solid CanvasText;
        }
        .container.selected:not(.disabled, .soft-disabled) {
            border-color: Highlight;
        }
        .container:is(.disabled, .soft-disabled) {
            border-color: GrayText;
            color: GrayText;
        }
        .container > .outline {
            border-color: CanvasText;
        }
        .container.selected:not(.disabled, .soft-disabled) > .outline {
            border-color: Highlight;
        }
    }

    @media (prefers-contrast: more) {
        .container > .background {
            background: Canvas;
        }
        .container > .outline {
            border-color: CanvasText;
            border-width: 2px;
        }
        .content {
            color: CanvasText;
        }
    }

    @media (prefers-contrast: less) {
        .container > .outline {
            border-color: GrayText;
            opacity: 0.4;
        }
    }

    @media (prefers-reduced-transparency: reduce) {
        .container > .background,
        .container > .background::after {
            backdrop-filter: none;
        }
    }
`

export const SurfaceStyles = [
    StylePart,
    css`
        @layer mdc.surface.variable {
            :host {
                ${BaseTokens};
            }
            ${unsafeCSS(ToneVariableRules)}
            ${unsafeCSS(TonalElevationRules)}
            ${unsafeCSS(ShadowElevationRules)}
        }

        @layer mdc.surface.composite.ripple {
            .container mdc-ripple {
                border-radius: inherit;
                z-index: 0;
                ${RippleStyles};
            }
        }

        @layer mdc.surface.composite.focus-ring {
            .container mdc-focus-ring {
                border-radius: inherit;
                z-index: 1;
                ${FocusRingStyles};
            }
        }

        @layer mdc.surface.composite.elevation {
            .container mdc-elevation {
                border-radius: inherit;
                z-index: -1;
                transition-duration: 200ms;
                ${ElevationStyles};
            }
        }
    `,
]
