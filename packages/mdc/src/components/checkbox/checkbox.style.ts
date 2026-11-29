/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Easing } from '@sandlada/mdk'
import { css, unsafeCSS } from 'lit'
import type { FocusRingDefinition } from '../focus-ring/focus-ring.definition'
import type { RippleDefinition } from '../ripple/ripple.definition'
import { CheckboxDefinition } from './checkbox.definition'
import { stringifyTokens } from '../../utils/style'
import { overrideTokens } from '../../utils/style'

const TokenString = stringifyTokens('--mdc-checkbox')(CheckboxDefinition)

const EmphasizedDecelerate = unsafeCSS(Easing.EmphasizedDecelerate.ToCSSValue())
const Standard = unsafeCSS(Easing.Standard.ToCSSValue())
const StandardDecelerate = unsafeCSS(Easing.StandardDecelerate.ToCSSValue())

const rippleStyles = (state: 'selected' | 'unselected') => overrideTokens<typeof RippleDefinition>('--mdc-ripple')({
    'enabled-hovered-color': `var(--_hovered-state-layer-color-${state})`,
    'enabled-hovered-opacity': `var(--_hovered-state-layer-opacity-${state})`,
    'enabled-focused-color': `var(--_focused-state-layer-color-${state})`,
    'enabled-focused-opacity': `var(--_focused-state-layer-opacity-${state})`,
    'enabled-pressed-color': `var(--_pressed-state-layer-color-${state})`,
    'enabled-pressed-opacity': `var(--_pressed-state-layer-opacity-${state})`,
})()
const errorRippleStyles = () => overrideTokens<typeof RippleDefinition>('--mdc-ripple')({
    'enabled-hovered-color': `var(--_hovered-error-state-layer-color)`,
    'enabled-hovered-opacity': `var(--_hovered-error-state-layer-opacity)`,
    'enabled-focused-color': `var(--_focused-error-state-layer-color)`,
    'enabled-focused-opacity': `var(--_focused-error-state-layer-opacity)`,
    'enabled-pressed-color': `var(--_pressed-error-state-layer-color)`,
    'enabled-pressed-opacity': `var(--_pressed-error-state-layer-opacity)`,
})()

// The focus indicator is a 44px circle around the 18px box. The ring
// sizes itself through its own `outward-offset` mechanism, so it stays correct
// even when `enabled-container-size` is overridden.
const FocusRingTokens = overrideTokens<typeof FocusRingDefinition>('--mdc-focus-ring')({
    'enabled-color': `var(--_focused-indicator-color)`,
    'outward-offset': `calc((44px - var(--_enabled-container-size)) / 2)`,
    "shape-end-end": 'var(--_focus-ring-shape-end-end)',
    "shape-end-start": 'var(--_focus-ring-shape-end-start)',
    "shape-start-end": 'var(--_focus-ring-shape-start-end)',
    "shape-start-start": 'var(--_focus-ring-shape-start-start)',
})()

export const CheckboxStyles = css`
    @layer mdc.checkbox {
        @layer variable {
            :host {
                ${TokenString}
            }
        }

        @layer base {
            :host {
                display: inline-flex;
                vertical-align: top;
                cursor: pointer;
                box-sizing: border-box;
                -webkit-tap-highlight-color: transparent;
                outline: none;
                position: relative;
                height: var(--_enabled-container-size);
                width: var(--_enabled-container-size);
                border-start-start-radius: var(--_container-shape-start-start);
                border-start-end-radius: var(--_container-shape-start-end);
                border-end-end-radius: var(--_container-shape-end-end);
                border-end-start-radius: var(--_container-shape-end-start);
                /* Reserve space for the 48px touch target around the 18px box. */
                margin: max(0px, ((48px - var(--_enabled-container-size)) / 2));
            }
            :host(:is([disabled], [soft-disabled])) {
                cursor: default;
            }
            :host([touch-target='none']) {
                margin: 0px;
            }

            .container {
                --_unselected-outline-width: var(--_enabled-outline-width-unselected);
                display: flex;
                height: 100%;
                place-content: center;
                place-items: center;
                position: relative;
                width: 100%;
                z-index: 0;
                /* The host carries the container-shape-* corner tokens; the
                   outline / background / focus ring all derive their radius
                   from this node. */
                border-radius: inherit;
            }
            .container.disabled {
                pointer-events: none;
            }
            .container.soft-disabled {
                pointer-events: auto;
            }

            .outline,
            .background,
            .icon {
                inset: 0;
                position: absolute;
            }

            .outline,
            .background {
                border-radius: inherit;
            }

            .outline {
                border-color: var(--_enabled-outline-color-unselected);
                border-style: solid;
                border-width: var(--_unselected-outline-width);
                box-sizing: border-box;
            }
            .selected .outline {
                border-color: transparent;
                border-width: var(--_enabled-outline-width-selected);
            }

            .background {
                background-color: var(--_enabled-container-color-selected);
                /* Subtract the content box. Padding keeps the opening closed
                   until deselection, without resizing the outer box. */
                padding: 50%;
                mask-image: linear-gradient(white 0 0), linear-gradient(white 0 0);
                mask-clip: no-clip, content-box;
                mask-composite: exclude;
            }

            /* 48px touch target. Covers the box plus its margin so hover,
               pointer and keyboard activation work over the whole target. */
            .touch {
                appearance: none;
                height: 48px;
                margin: 0;
                opacity: 0;
                outline: none;
                position: absolute;
                width: 48px;
                z-index: 1;
                cursor: inherit;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
            }
            :host([touch-target='none']) .touch {
                height: 100%;
                width: 100%;
            }

            /* Fade the fill and icon between selected and unselected states. */
            .background,
            .icon {
                opacity: 0; /* Fade out */
                transition-delay: 0ms, 100ms;
                transition-duration: 150ms, 50ms; /* Exit duration for scale and opacity. */
                transition-property: transform, opacity;
                /* Exit easing for scale, linear for opacity. */
                transition-timing-function: ${StandardDecelerate}, linear;
                transform: scale(0.6); /* Scale from 100% to 60%. */
            }
            .selected :is(.background, .icon) {
                opacity: 1;
                transition-delay: 0ms;
                transition-duration: 350ms, 50ms; /* Enter duration for scale and opacity. */
                transition-timing-function: ${EmphasizedDecelerate}, linear;
                transform: scale(1);
            }
            :where(.prev-checked, .prev-indeterminate).unselected {
                :is(.background, .icon) {
                    transform: scale(1);
                }
                .background {
                    padding: var(--_unselected-outline-width);
                    transition:
                        transform 150ms ${StandardDecelerate},
                        opacity 75ms linear 75ms,
                        padding 130ms ${Standard} 20ms;
                }
                .mark.long {
                    width: 0;
                }
            }

            .icon {
                fill: var(--_enabled-icon-color-selected);
                height: var(--_enabled-icon-size);
                width: var(--_enabled-icon-size);
            }

            /* The checkmark is two <rect> marks: a short 2×2 leading segment
               and a long 10×2 trailing segment (the indeterminate dash). */
            .mark.short {
                height: 2px;
                transition-property: transform, height;
                width: 2px;
            }
            .mark.long {
                height: 2px;
                transition-property: transform, width;
                width: 10px;
            }
            .mark {
                animation-duration: 150ms;
                animation-timing-function: ${StandardDecelerate};
                transition-duration: 150ms;
                transition-timing-function: ${StandardDecelerate};
            }
            .selected .mark {
                animation-duration: 350ms;
                animation-timing-function: ${EmphasizedDecelerate};
                transition-duration: 350ms;
                transition-timing-function: ${EmphasizedDecelerate};
            }

            /* Creates the checkmark icon. The rects' bottom-left corner becomes
               the bottom-most point of the checkmark (scaleY(-1) flips them
               around the top-left origin, a Safari-compatible workaround). */
            .checked .mark,
            .prev-checked.unselected .mark {
                transform: scaleY(-1) translate(7px, -14px) rotate(45deg);
            }
            .checked .mark.short,
            .prev-checked.unselected .mark.short {
                /* Right triangle with X,Y legs of 4dp: √(4² + 4²) */
                height: 5.656854249492381px;
            }
            .checked .mark.long {
                /* Right triangle with X,Y legs of 8dp: √(8² + 8²) */
                width: 11.313708498984761px;
            }

            /* Creates the indeterminate icon (a horizontal dash). */
            .indeterminate .mark,
            .prev-indeterminate.unselected .mark {
                transform: scaleY(-1) translate(4px, -10px) rotate(0deg);
            }

            /* When selecting an unselected box, fade the icon in from its final
               position rather than animating the mark shape. */
            .prev-unselected .mark {
                transition-property: none;
            }
            .prev-unselected.checked .mark.long {
                /* Grow the long end of the checkmark from zero width. */
                animation-name: prev-unselected-to-checked;
            }
            @keyframes prev-unselected-to-checked {
                from {
                    width: 0;
                }
            }

            /* Share the active outline width with the opening in the fill. */
            :host(:hover) .unselected {
                --_unselected-outline-width: var(--_hovered-outline-width-unselected);
            }
            :host(:focus-within) .unselected {
                --_unselected-outline-width: var(--_focused-outline-width-unselected);
            }
            :host(:active) .unselected {
                --_unselected-outline-width: var(--_pressed-outline-width-unselected);
            }

            /* Unselected outline colors across interaction states. */
            :host(:hover) .unselected .outline {
                border-color: var(--_hovered-outline-color-unselected);
            }
            :host(:focus-within) .unselected .outline {
                border-color: var(--_focused-outline-color-unselected);
            }
            :host(:active) .unselected .outline {
                border-color: var(--_pressed-outline-color-unselected);
            }

            /* Container and icon colors across interaction states. */
            :host(:hover) .background {
                background: var(--_hovered-container-color-selected);
            }
            :host(:focus-within) .background {
                background: var(--_focused-container-color-selected);
            }
            :host(:active) .background {
                background: var(--_pressed-container-color-selected);
            }
            :host(:hover) .icon {
                fill: var(--_hovered-icon-color-selected);
            }
            :host(:focus-within) .icon {
                fill: var(--_focused-icon-color-selected);
            }
            :host(:active) .icon {
                fill: var(--_pressed-icon-color-selected);
            }

            /* Error states — mixinDelegatesAria shifts the host's
               aria-invalid to data-aria-invalid, which is what these
               selectors match. */
            :host([data-aria-invalid='true']) .outline {
                border-color: var(--_enabled-error-outline-color-unselected);
            }
            :host([data-aria-invalid='true']:hover) .outline {
                border-color: var(--_hovered-error-outline-color-unselected);
            }
            :host([data-aria-invalid='true']:focus-within) .outline {
                border-color: var(--_focused-error-outline-color-unselected);
            }
            :host([data-aria-invalid='true']:active) .outline {
                border-color: var(--_pressed-error-outline-color-unselected);
            }
            :host([data-aria-invalid='true']) .background {
                background: var(--_enabled-error-container-color-selected);
            }
            :host([data-aria-invalid='true']:hover) .background {
                background: var(--_hovered-error-container-color-selected);
            }
            :host([data-aria-invalid='true']:active) .background {
                background: var(--_pressed-error-container-color-unselected);
            }
            :host([data-aria-invalid='true']) .icon {
                fill: var(--_enabled-error-icon-color-selected);
            }
            :host([data-aria-invalid='true']:hover) .icon {
                fill: var(--_hovered-error-icon-color-selected);
            }
            :host([data-aria-invalid='true']:focus-within) .icon {
                fill: var(--_focused-error-icon-color-selected);
            }
            :host([data-aria-invalid='true']:active) .icon {
                fill: var(--_pressed-error-icon-color-selected);
            }

            /* Disabled: don't animate to/from disabled states because the
               outline is hidden when selected — otherwise there'd be a flash
               when the state changes programmatically while disabled. */
            :is(.disabled, .soft-disabled) :is(.background, .icon, .mark),
            .prev-disabled :is(.background, .icon, .mark) {
                animation-duration: 0s;
                transition-delay: 0s;
                transition-duration: 0s;
            }
            :is(.disabled, .soft-disabled) {
                --_unselected-outline-width: var(--_disabled-outline-width-unselected);
            }
            :is(.disabled, .soft-disabled) .outline {
                border-color: var(--_disabled-outline-color-unselected);
                opacity: var(--_disabled-container-opacity-unselected);
            }
            .selected:is(.disabled, .soft-disabled) .outline {
                border-color: transparent;
            }
            .selected:is(.disabled, .soft-disabled) .background {
                background: var(--_disabled-container-color-selected);
                opacity: var(--_disabled-container-opacity-selected);
            }
            :is(.disabled, .soft-disabled) .icon {
                fill: var(--_disabled-icon-color-selected);
            }

            @media (prefers-reduced-motion: reduce) {
                .container :is(.background, .icon, .mark) {
                    animation-duration: 0s;
                    transition-delay: 0s;
                    transition-duration: 0s;
                }
            }
        }

        @layer composite.ripple {
            .container mdc-ripple {
                border-end-end-radius: var(--_state-layer-shape-end-end);
                border-end-start-radius: var(--_state-layer-shape-end-start);
                border-start-end-radius: var(--_state-layer-shape-start-end);
                border-start-start-radius: var(--_state-layer-shape-start-start);
                height: var(--_state-layer-size);
                inset: unset;
                width: var(--_state-layer-size);
            }
            .container.selected mdc-ripple {
                ${rippleStyles('selected')}
            }
            .container:not(.selected) mdc-ripple {
                ${rippleStyles('unselected')}
            }
            :host([data-aria-invalid='true']) .container mdc-ripple {
                ${errorRippleStyles()}
            }
        }

        @layer composite.focus-ring {
            .container {
                ${FocusRingTokens};
            }
        }

        @layer hcm {
            @media (forced-colors: active) {
                .background {
                    background-color: CanvasText;
                }
                .selected:is(.disabled, .soft-disabled) .background {
                    background-color: GrayText;
                    opacity: 1;
                }
                .outline {
                    border-color: CanvasText;
                }
                :is(.disabled, .soft-disabled) .outline {
                    border-color: GrayText;
                    opacity: 1;
                }
                .icon {
                    fill: Canvas;
                }
            }
        }
    }
`
