/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { stringifyTokens, overrideTokens } from '../../utils/style'
import { css, unsafeCSS } from 'lit'
import { Easing } from '@sandlada/mdk'
import { ElevationDefinition } from '../elevation/elevation.definition'
import {
    ModalNavigationDrawerDefinition,
    PermanentNavigationDrawerDefinition,
    StandardNavigationDrawerDefinition,
} from './navigation-drawer.definition'
import { NavigationDrawerTabDefinition } from '../navigation-tab/navigation-tab.definition'
import type { TypographyDefinition } from '../typography/typography.definition'

const ModalString = stringifyTokens('--mdc-navigation-drawer')(ModalNavigationDrawerDefinition)

const StandardString = stringifyTokens('--mdc-navigation-drawer')(StandardNavigationDrawerDefinition)

const PermanentString = stringifyTokens('--mdc-navigation-drawer')(PermanentNavigationDrawerDefinition)

const EmphasizedEasing = unsafeCSS(Easing.Emphasized.ToCSSValue())
const EmphasizedAccelerateEasing = unsafeCSS(Easing.EmphasizedAccelerate.ToCSSValue())

const OverrideTab = overrideTokens<typeof NavigationDrawerTabDefinition>(
    '--mdc-navigation-tab'
)({
    'enabled-container-width': 'calc(var(--_enabled-container-width) - var(--_content-container-padding-inline-start) - var(--_content-container-padding-inline-end))',
})()

const OverrideElevation = overrideTokens<typeof ElevationDefinition>(
    '--mdc-elevation'
)({
    'enabled-level': 'var(--_enabled-container-elevation)',
    'enabled-shadow-color': 'var(--_container-shadow-color)',
})()

const OverrideTypography = overrideTokens<typeof TypographyDefinition>(
    '--mdc-typography'
)({
    'title-small-regular-font': 'var(--_enabled-headline-font)',
    'title-small-regular-size': 'var(--_enabled-headline-size)',
    'title-small-regular-leading': 'var(--_enabled-headline-leading)',
    'title-small-regular-weight': 'var(--_enabled-headline-weight)',
    'title-small-regular-tracking': 'var(--_enabled-headline-tracking)',
})()

export const NavigationDrawerStyles = [
    // Token injection
    css`
        :host {
            ${OverrideTab};
            ${OverrideElevation};
            ${OverrideTypography};
            ${ModalString};
        }
        :host([variant="modal"]) {
            ${ModalString};
        }
        :host([variant="standard"]) {
            ${StandardString};
        }
        :host([variant="permanent"]) {
            ${PermanentString};
        }
    `,
    // Base structural layout
    css`
        :host {
            display: inline-flex;
            position: relative;
            box-sizing: border-box;
            vertical-align: top;
            z-index: 0;
            -webkit-tap-highlight-color: transparent;
        }

        /* ── Modal Variant ────────────────────────────────────────── */
        :host([variant="modal"]),
        :host(:not([variant])) {
            position: fixed;
            inset: 0;
            z-index: 1;
            pointer-events: none;
            width: 100vw;
            height: 100vh;
            height: 100dvh;
        }
        :host([variant="modal"]) dialog:not([open]),
        :host(:not([variant])) dialog:not([open]) {
            display: none !important;
        }

        dialog {
            all: unset;
            color-scheme: inherit;
            display: flex;
            flex-direction: column;
            position: relative;
            box-sizing: border-box;
            margin: 0;
            padding: 0;
            border: none;
            outline: none;
            height: 100%;
            width: inherit;
            overflow: visible;
            z-index: 1;
            border-radius: 0;
        }
        dialog::backdrop,
        ::backdrop {
            background: none;
            display: none;
        }

        :host([variant="modal"]) dialog,
        :host(:not([variant])) dialog {
            position: fixed;
            inset: 0;
            height: 100vh;
            height: 100dvh;
            width: 100vw;
            max-width: 100vw;
            pointer-events: none;
            display: block;
            /* "clip", NOT "hidden": hidden makes the dialog a scroll
            container, and Chrome then stops repainting the container's
            entrance transform when its closed position sits on the
            scrollable-overflow side (edge-end under ltr, edge-start under
            rtl) — the slide is skipped. "clip" still clips the offscreen
            panel without creating scrollable overflow. */
            overflow: clip;
            background: transparent;
            border-radius: 0;
        }

        .scrim {
            position: absolute;
            inset: 0;
            background: var(--_scrim-color);
            opacity: 0;
            pointer-events: none;
            z-index: 0;
            -webkit-tap-highlight-color: transparent;
            border-radius: 0;
            transition: opacity 200ms linear;
        }
        dialog.modal.open .scrim {
            opacity: var(--_scrim-opacity);
            pointer-events: auto;
            transition: opacity 400ms linear;
        }
        dialog.standard .scrim,
        dialog.permanent .scrim,
        :host([variant="standard"]) .scrim,
        :host([variant="permanent"]) .scrim {
            display: none !important;
        }

        /* ── Standard Variant ─────────────────────────────────────── */
        :host([variant="standard"]) {
            display: flex;
            flex-direction: column;
            height: 100%;
            position: relative;
            width: var(--_enabled-container-width);
            transition: width 0.3s ease, margin 0.3s ease;
        }
        :host([variant="standard"]:not([open])) {
            width: 0;
            overflow: hidden;
        }

        /* ── Permanent Variant ────────────────────────────────────── */
        :host([variant="permanent"]) {
            display: flex;
            flex-direction: column;
            height: 100%;
            position: relative;
            width: var(--_enabled-container-width);
            border-inline-end: 1px solid var(--_enabled-divider-color);
        }

        /* ── Suppress Transitions ─────────────────────────────────── */
        :host([quick]) {
            transition: none !important;
        }

        /* ── Container Surface ────────────────────────────────────── */
        .container {
            display: flex;
            flex-direction: column;
            width: var(--_enabled-container-width);
            max-width: 100%;
            height: 100%;
            flex-grow: 1;
            box-sizing: border-box;
            position: relative;
            overflow: hidden;
            pointer-events: auto;
            touch-action: pan-y;
        }

        :host([variant="modal"]) .container,
        :host(:not([variant])) .container {
            position: absolute;
            top: 0;
            bottom: 0;
            height: 100%;
            z-index: 1;
            pointer-events: auto;
        }
        :host([variant="modal"][drawer-edge="start"]) .container,
        :host([variant="modal"]:not([drawer-edge])) .container,
        :host(:not([variant])[drawer-edge="start"]) .container,
        :host(:not([variant]):not([drawer-edge])) .container {
            inset-inline-start: 0;
            inset-inline-end: auto;
        }
        :host([variant="modal"][drawer-edge="end"]) .container,
        :host(:not([variant])[drawer-edge="end"]) .container {
            inset-inline-end: 0;
            inset-inline-start: auto;
        }

        :host([drawer-edge="start"]) .container,
        :host(:not([drawer-edge])) .container {
            border-start-start-radius: var(--_enabled-container-shape-start-start);
            border-start-end-radius: var(--_enabled-container-shape-start-end);
            border-end-end-radius: var(--_enabled-container-shape-end-end);
            border-end-start-radius: var(--_enabled-container-shape-end-start);
        }
        :host([drawer-edge="end"]) .container {
            border-start-start-radius: var(--_enabled-container-shape-start-end);
            border-start-end-radius: var(--_enabled-container-shape-start-start);
            border-end-end-radius: var(--_enabled-container-shape-end-start);
            border-end-start-radius: var(--_enabled-container-shape-end-end);
        }
        :host([dragged]) .container {
            border-start-start-radius: var(--_dragged-container-shape-start-start);
            border-start-end-radius: var(--_dragged-container-shape-start-end);
            border-end-end-radius: var(--_dragged-container-shape-end-end);
            border-end-start-radius: var(--_dragged-container-shape-end-start);
        }

        /* ── Modal Open/Close Motion (CSS + @starting-style) ──────── */
        /*
         * The closed state rests one container width off the docked edge;
         * the .open class transitions the container in and the scrim fades.
         * The off-dock direction is PHYSICAL (sign * width): start is left
         * under ltr and right under rtl, end the other way around.
         * Pixel offsets are mandatory — Chrome resolves a starting-style
         * percentage transform to the destination frame and never paints
         * the slide.
         *
         * TIMING: the .open class must land BEFORE the native dialog is
         * first shown (see BaseNavigationDrawer.show()); if the dialog is
         * displayed first and the class flips afterwards, Chrome computes
         * the transition but never paints it. The dialog's overflow: clip
         * (see above) is the second half of the same requirement.
         */
        dialog.modal .container {
            --_drawer-off-dock-sign: -1;
            transform: translateX(calc(var(--_drawer-off-dock-sign) * var(--_enabled-container-width)));
            transition: transform 200ms ${EmphasizedAccelerateEasing};
        }
        dialog.modal.edge-end .container {
            --_drawer-off-dock-sign: 1;
        }
        :host(:dir(rtl)) dialog.modal.edge-start .container {
            --_drawer-off-dock-sign: 1;
        }
        :host(:dir(rtl)) dialog.modal.edge-end .container {
            --_drawer-off-dock-sign: -1;
        }
        dialog.open.modal .container {
            transform: translateX(0);
            transition: transform 400ms ${EmphasizedEasing};
        }

        /* "quick" skips all transitions. Must stay after the open-state
        blocks to win the specificity tie. */
        :host([quick]) dialog.modal .container,
        :host([quick]) dialog.modal .scrim {
            transition: none;
        }

        /* The drag paints inline transforms / scrim opacity per pointer
        move; the CSS transitions must not smooth behind them. Kept through
        the settle animations, which carry the dragged state themselves. */
        :host([dragged]) dialog.modal .container,
        :host([dragged]) dialog.modal .scrim {
            transition: none;
        }

        /* Starting styles for the open transition. Declared after the main
        rules: starting-style declarations take part in the normal cascade,
        so a block placed earlier would lose to the matching open-state
        rules and the before-change value would equal the open value,
        killing the transition. */
        @starting-style {
            dialog.open.modal .container {
                transform: translateX(calc(var(--_drawer-off-dock-sign) * var(--_enabled-container-width)));
            }
            dialog.open.modal .scrim {
                opacity: 0;
            }
        }

        @media (prefers-reduced-motion: reduce) {
            dialog.modal .container,
            dialog.modal.open .container,
            dialog.modal .scrim,
            dialog.modal.open .scrim {
                transition: none;
            }
        }

        /* ── Modal Drag Handle ────────────────────────────────────── */
        .handle {
            display: none;
            justify-content: center;
            flex-shrink: 0;
            box-sizing: border-box;
            padding-block-start: var(--_handle-container-padding-block-start);
            padding-block-end: var(--_handle-container-padding-block-end);
            cursor: grab;
            user-select: none;
            touch-action: pan-y;
        }
        :host([variant="modal"]) .handle,
        :host(:not([variant])) .handle {
            display: flex;
        }
        dialog:not(.draggable) .handle,
        :host([quick]) .handle {
            cursor: default;
        }
        :host([dragged]) .handle {
            cursor: grabbing;
        }
        .handle-grip {
            display: block;
            width: var(--_enabled-handle-width);
            height: var(--_enabled-handle-height);
            background: var(--_enabled-handle-color);
            border-start-start-radius: var(--_enabled-handle-shape-start-start);
            border-start-end-radius: var(--_enabled-handle-shape-start-end);
            border-end-start-radius: var(--_enabled-handle-shape-end-start);
            border-end-end-radius: var(--_enabled-handle-shape-end-end);
        }

        .background {
            position: absolute;
            inset: 0;
            z-index: -1;
            background: var(--_enabled-container-color);
            border-radius: inherit;
            pointer-events: none;
        }

        /* ── Header Section ───────────────────────────────────────── */
        .header {
            display: none;
            padding-inline-start: var(--_header-container-padding-inline-start);
            padding-inline-end: var(--_header-container-padding-inline-end);
            padding-block-start: var(--_header-container-padding-block-start);
            padding-block-end: var(--_header-container-padding-block-end);
            flex-shrink: 0;
            box-sizing: border-box;
        }
        dialog.has-header .header {
            display: flex;
            flex-direction: column;
        }

        /* ── Headline Section ─────────────────────────────────────── */
        .headline-section {
            display: none;
            padding-inline-start: var(--_headline-container-padding-inline-start);
            padding-inline-end: var(--_headline-container-padding-inline-end);
            padding-block-start: var(--_headline-container-padding-block-start);
            padding-block-end: var(--_headline-container-padding-block-end);
            flex-shrink: 0;
            box-sizing: border-box;
            color: var(--_enabled-headline-color);
            font-family: var(--_enabled-headline-font);
            font-size: var(--_enabled-headline-size);
            font-weight: var(--_enabled-headline-weight);
            line-height: var(--_enabled-headline-leading);
            letter-spacing: var(--_enabled-headline-tracking);
        }
        dialog.has-headline .headline-section {
            display: flex;
            align-items: center;
        }
        .headline-text {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        /* ── Scroller & Destinations ──────────────────────────────── */
        .scroller-section {
            position: relative;
            flex: 1;
            min-height: 0;
            overflow: hidden;
            display: flex;
            flex-direction: column;
        }
        .scroller {
            flex: 1;
            overflow-y: auto;
            overflow-x: hidden;
            height: 100%;
            display: flex;
            flex-direction: column;
            overscroll-behavior: contain;
        }
        .destination {
            display: flex;
            flex-direction: column;
            gap: var(--_content-item-gap);
            padding-inline-start: var(--_content-container-padding-inline-start);
            padding-inline-end: var(--_content-container-padding-inline-end);
            padding-block-start: var(--_content-container-padding-block-start);
            padding-block-end: var(--_content-container-padding-block-end);
            position: relative;
            min-height: min-content;
            box-sizing: border-box;
        }

        ::slotted(mdc-divider),
        ::slotted(hr) {
            margin-block-start: 16px;
            margin-block-end: 16px;
            margin-inline-start: 16px;
            margin-inline-end: 16px;
            display: block;
        }

        ::slotted([role="heading"]),
        ::slotted(h1),
        ::slotted(h2),
        ::slotted(h3),
        ::slotted(h4),
        ::slotted(h5),
        ::slotted(h6),
        ::slotted(.section-title),
        ::slotted(.section-header),
        ::slotted(.subheader) {
            padding-inline-start: 16px;
            padding-inline-end: 16px;
            margin-block-start: 16px;
            margin-block-end: 12px;
            font-family: var(--_enabled-headline-font);
            font-size: var(--_enabled-headline-size);
            font-weight: var(--_enabled-headline-weight);
            line-height: var(--_enabled-headline-leading);
            letter-spacing: var(--_enabled-headline-tracking);
            color: var(--_enabled-headline-color);
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            box-sizing: border-box;
        }

        /* ── Footer Section ───────────────────────────────────────── */
        .footer {
            display: none;
            padding-inline-start: var(--_footer-container-padding-inline-start);
            padding-inline-end: var(--_footer-container-padding-inline-end);
            padding-block-start: var(--_footer-container-padding-block-start);
            padding-block-end: var(--_footer-container-padding-block-end);
            flex-shrink: 0;
            box-sizing: border-box;
        }
        dialog.has-footer .footer {
            display: flex;
            flex-direction: column;
        }

        /* ── Dividers & Anchors ───────────────────────────────────── */
        mdc-divider {
            position: absolute;
            inset-inline-start: 0;
            inset-inline-end: 0;
            height: 1px;
            opacity: 0;
            transition-property: opacity, background;
            transition-duration: 150ms;
            z-index: 1;
        }
        mdc-divider.top {
            top: 0;
        }
        mdc-divider.bottom {
            bottom: 0;
        }
        .show-top-divider mdc-divider.top,
        .show-bottom-divider mdc-divider.bottom {
            opacity: 1;
        }

        .anchor {
            position: absolute;
            width: 1px;
            height: 1px;
            pointer-events: none;
            opacity: 0;
        }
        .top.anchor {
            top: 0;
        }
        .bottom.anchor {
            bottom: 0;
        }
    `,
    // Accessibility
    css`
        @media (prefers-reduced-motion: reduce) {
            :host,
            :host([variant]),
            dialog,
            dialog *,
            .container,
            .container *,
            .scrim,
            .handle {
                transition: none;
                animation: none;
            }
        }

        @media (forced-colors: active) {
            .container {
                border: 1px solid CanvasText;
            }

            .container .background {
                background: Canvas;
            }

            .scrim {
                background: CanvasText;
            }

            :host([variant="permanent"]) {
                border-inline-end-color: CanvasText;
            }

            mdc-divider {
                --mdc-divider-color: CanvasText;
            }

            mdc-elevation {
                display: none;
            }
        }

        @media (prefers-contrast: more) {
            .container {
                border: 1px solid CanvasText;
            }

            :host([variant="permanent"]) {
                border-inline-end-color: CanvasText;
            }

            mdc-divider {
                --mdc-divider-color: CanvasText;
            }
        }

        @media (prefers-contrast: less) {
            .container {
                border: 1px solid GrayText;
            }

            :host([variant="permanent"]) {
                border-inline-end-color: GrayText;
            }

            mdc-divider {
                --mdc-divider-color: GrayText;
            }
        }

        @media (prefers-reduced-transparency: reduce) {
            .scrim {
                background: CanvasText;
            }
        }
    `,
]
