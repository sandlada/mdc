/**
 * @license
 * Copyright 2025 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { overrideTokens, stringifyTokens } from '../../../utils/style'
import { css, unsafeCSS } from 'lit'
import { PrimaryExtendedFabDefinition, SecondaryExtendedFabDefinition, TertiaryExtendedFabDefinition, TonalPrimaryExtendedFabDefinition, TonalSecondaryExtendedFabDefinition, TonalTertiaryExtendedFabDefinition } from '../fab.definition'
import type { IconDefinition } from '../../icon/icon.definition'
import type { RippleDefinition } from '../../ripple/ripple.definition'
import type { ElevationDefinition } from '../../elevation/elevation.definition'
import { FocusRingDefinition } from '../../focus-ring/focus-ring.definition'

const Tpes = stringifyTokens('--mdc-fab')(TonalPrimaryExtendedFabDefinition)
const Tses = stringifyTokens('--mdc-fab')(TonalSecondaryExtendedFabDefinition)
const Ttes = stringifyTokens('--mdc-fab')(TonalTertiaryExtendedFabDefinition)
const Pes = stringifyTokens('--mdc-fab')(PrimaryExtendedFabDefinition)
const Ses = stringifyTokens('--mdc-fab')(SecondaryExtendedFabDefinition)
const Tes = stringifyTokens('--mdc-fab')(TertiaryExtendedFabDefinition)

const getElevationStyles = () => {
    const getSingleStateLevelStyles = (state: 'enabled-' | 'hovered-' | 'pressed-' | 'focused-') => overrideTokens<typeof ElevationDefinition>('--mdc-elevation')({
        'level': `var(--_${state}container-elevation)`,
    })()
    const getShadowColorStyles = () => overrideTokens<typeof ElevationDefinition>('--mdc-elevation')({
        'shadow-color': `var(--_enabled-container-shadow-color)`,
    })()
    return css`
        mdc-elevation {
            ${getShadowColorStyles()};
            ${getSingleStateLevelStyles('enabled-')};
        }
        button:hover mdc-elevation {${getSingleStateLevelStyles('hovered-')};}
        button:focus-within mdc-elevation {${getSingleStateLevelStyles('focused-')};}
        button:active mdc-elevation {${getSingleStateLevelStyles('pressed-')};}
    `
}
const getFocusRingStyles = () => {
    const getShapes = (size: 'small' | 'medium' | 'large') => overrideTokens<typeof FocusRingDefinition>('--mdc-focus-ring')({
        "shape-end-end": `var(--_${size}-container-shape-end-end)`,
        "shape-end-start": `var(--_${size}-container-shape-end-start)`,
        "shape-start-end": `var(--_${size}-container-shape-start-end)`,
        "shape-start-start": `var(--_${size}-container-shape-start-start)`,
    })()
    return css`
        .button.small mdc-focus-ring {${getShapes('small')};}
        .button.medium mdc-focus-ring {${getShapes('medium')};}
        .button.large mdc-focus-ring {${getShapes('large')};}
    `
}
const getRippleStyles = () => {
    const styles = overrideTokens<typeof RippleDefinition>('--mdc-ripple')({
        "enabled-hovered-color": `var(--_hovered-state-layer-color)`,
        "enabled-hovered-opacity": `var(--_hovered-state-layer-opacity)`,
        "enabled-pressed-color": `var(--_pressed-state-layer-color)`,
        "enabled-pressed-opacity": `var(--_pressed-state-layer-opacity)`,
    })()
    return css`
        button mdc-ripple {${styles};}
    `
}
const getIconStyles = () => {
    const getSize = (size: 'small' | 'medium' | 'large') => unsafeCSS(`
        inline-size: var(--_${size}-icon-size);
        block-size: var(--_${size}-icon-size);
        font-size: var(--_${size}-icon-size);
    `)
    return css`
        .icon,
        ::slotted([name="icon"]) {
            display: grid;
            place-content: center;
            position: relative;
            writing-mode: horizontal-tb;
            fill: currentColor;
            flex-shrink: 0;
        }
        button.small :is(.icon, ::slotted([name="icon"])) {${getSize('small')};}
        button.medium :is(.icon, ::slotted([name="icon"])) {${getSize('medium')};}
        button.large :is(.icon, ::slotted([name="icon"])) {${getSize('large')};}
        button.small .icon {${overrideTokens<typeof IconDefinition>('--mdc-icon')({ 'enabled-size': `var(--_small-icon-size)` })()};}
        button.medium .icon {${overrideTokens<typeof IconDefinition>('--mdc-icon')({ 'enabled-size': `var(--_medium-icon-size)` })()};}
        button.large .icon {${overrideTokens<typeof IconDefinition>('--mdc-icon')({ 'enabled-size': `var(--_large-icon-size)` })()};}

        button :is(.icon, ::slotted([name="icon"])) {
            color: var(--_enabled-icon-color);
        }
        button:hover :is(.icon, ::slotted([name="icon"])) {
            color: var(--_hovered-icon-color);
        }
        button:focus-within :is(.icon, ::slotted([name="icon"])) {
            color: var(--_focused-icon-color);
        }
        button:active :is(.icon, ::slotted([name="icon"])) {
            color: var(--_pressed-icon-color);
        }

        button:not(.has-icon) .icon {
            display: none;
        }
    `
}

const ShapeStyles = css`
    button.small {
        border-end-end-radius: min(var(--_small-container-shape-end-end), calc(var(--_small-container-height) / 2));
        border-end-start-radius: min(var(--_small-container-shape-end-start), calc(var(--_small-container-height) / 2));
        border-start-end-radius: min(var(--_small-container-shape-start-end), calc(var(--_small-container-height) / 2));
        border-start-start-radius: min(var(--_small-container-shape-start-start), calc(var(--_small-container-height) / 2));
    }
    button.medium {
        border-end-end-radius: min(var(--_medium-container-shape-end-end), calc(var(--_medium-container-height) / 2));
        border-end-start-radius: min(var(--_medium-container-shape-end-start), calc(var(--_medium-container-height) / 2));
        border-start-end-radius: min(var(--_medium-container-shape-start-end), calc(var(--_medium-container-height) / 2));
        border-start-start-radius: min(var(--_medium-container-shape-start-start), calc(var(--_medium-container-height) / 2));
    }
    button.large {
        border-end-end-radius: min(var(--_large-container-shape-end-end), calc(var(--_large-container-height) / 2));
        border-end-start-radius: min(var(--_large-container-shape-end-start), calc(var(--_large-container-height) / 2));
        border-start-end-radius: min(var(--_large-container-shape-start-end), calc(var(--_large-container-height) / 2));
        border-start-start-radius: min(var(--_large-container-shape-start-start), calc(var(--_large-container-height) / 2));
    }
`
const LabelStyles = css`
    button.small .label {
        font-family: var(--_small-label-font);
        line-height: var(--_small-label-line-height);
        font-size: var(--_small-label-size);
        letter-spacing: var(--_small-label-tracking);
        font-weight: var(--_small-label-weight);
    }
    button.medium .label {
        font-family: var(--_medium-label-font);
        line-height: var(--_medium-label-line-height);
        font-size: var(--_medium-label-size);
        letter-spacing: var(--_medium-label-tracking);
        font-weight: var(--_medium-label-weight);
    }
    button.large .label {
        font-family: var(--_large-label-font);
        line-height: var(--_large-label-line-height);
        font-size: var(--_large-label-size);
        letter-spacing: var(--_large-label-tracking);
        font-weight: var(--_large-label-weight);
    }
    button .label {
        color: var(--_enabled-label-color);
    }
    button:hover .label {
        color: var(--_hovered-label-color);
    }
    button:focus-within .label {
        color: var(--_focused-label-color);
    }
    button:active .label {
        color: var(--_pressed-label-color);
    }

    button .label {
        width: auto;
        display: inline-flex;
        overflow: hidden;
        box-sizing: border-box;
        will-change: width, opacity;
        text-overflow: inherit;
        text-wrap: nowrap;
    }

    button:not(.extended.has-label) .label {
        display: none;
        opacity: 0;
    }
`
const ColorVariants = css`
    :host([variant="primary"]) {${Pes};}
    :host([variant="secondary"]) {${Ses};}
    :host([variant="tertiary"]) {${Tes};}
    :host([variant="tonal-primary"]) {${Tpes};}
    :host([variant="tonal-secondary"]) {${Tses};}
    :host([variant="tonal-tertiary"]) {${Ttes};}
`
const ContainerStyles = css`
    button {
        all: unset;
        cursor: pointer;
        position: relative;
        align-items: center;
        background: var(--_enabled-container-color);
        transition-property: width, background, padding;
        transition-duration: 200ms;
    }
    button.extended {
        width: fit-content;
    }
    button:not(.extended) {
        place-content: center;
    }
    button:not(.extended).small {
        width: var(--_small-container-width);
    }
    button:not(.extended).medium {
        width: var(--_medium-container-width);
    }
    button:not(.extended).large {
        width: var(--_large-container-width);
    }
    button.small {
        gap: var(--_small-icon-label-space);
        height: var(--_small-container-height);
    }
    button.medium {
        gap: var(--_medium-icon-label-space);
        height: var(--_medium-container-height);
    }
    button.large {
        gap: var(--_large-icon-label-space);
        height: var(--_large-container-height);
    }

    button.extended.small {
        padding-inline-start: var(--_small-container-padding-inline-start);
        padding-inline-end: var(--_small-container-padding-inline-end);
        padding-block-start: var(--_small-container-padding-block-start);
        padding-block-end: var(--_small-container-padding-block-end);
    }
    button.extended.medium {
        padding-inline-start: var(--_medium-container-padding-inline-start);
        padding-inline-end: var(--_medium-container-padding-inline-end);
        padding-block-start: var(--_medium-container-padding-block-start);
        padding-block-end: var(--_medium-container-padding-block-end);
    }
    button.extended.large {
        padding-inline-start: var(--_large-container-padding-inline-start);
        padding-inline-end: var(--_large-container-padding-inline-end);
        padding-block-start: var(--_large-container-padding-block-start);
        padding-block-end: var(--_large-container-padding-block-end);
    }

    :host([show]) button {
        display: flex;
    }
    :host(:not([show])) button {
        display: none;
    }
`

export const FabStyles = [
    getElevationStyles(),
    getFocusRingStyles(),
    getRippleStyles(),
    getIconStyles(),
    ShapeStyles,
    LabelStyles,
    ColorVariants,
    ContainerStyles,
    css`
        @layer mdc.extended-fab.base {
            :host {
                border: none;
                outline: none;
                user-select: none;
                display: inline-flex;
                vertical-align: top;
                contain: layout;
                -webkit-tap-highlight-color: transparent;
            }
        }
    `,
    css`
        @media (forced-colors: active) {
            button {
                border: 1px solid ButtonText;
                background: ButtonFace;
                color: ButtonText;
            }
            button :is(.icon, ::slotted([name="icon"])),
            button .label {
                color: ButtonText;
            }
            mdc-ripple {
                display: none;
            }
        }

        @media (prefers-reduced-motion: reduce) {
            button,
            button *,
            mdc-focus-ring {
                transition: none;
                animation: none;
            }
        }

        @media (prefers-contrast: more) {
            button {
                outline: 2px solid CanvasText;
            }
        }

        @media (prefers-contrast: less) {
            button {
                outline: 1px solid GrayText;
            }
        }
    `,
]
