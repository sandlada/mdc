/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css } from 'lit'
import { stringifyTokens } from '../../utils/style'
import { SpatialPanelDefinition } from './spatial-panel.definition'

const TS = stringifyTokens('--mdc-spatial-panel')(SpatialPanelDefinition)

export const SpatialPanelStyles = css`
    :host {
        ${TS};
        position: relative;
        display: inline-flex;
        flex-direction: column;
        box-sizing: border-box;
        color: var(--_content-color);
        min-width: var(--_container-min-width);
        min-height: var(--_container-min-height);
        --mdc-elevation-level: 2;
        --_resolved-container-color: var(--_container-color);
    }

    :host([xr-active]) {
        --mdc-elevation-level: 3;
        --_resolved-container-color: var(--_xr-container-color);
    }

    :host([tone="surface"]) {
        --_resolved-container-color: var(--md-sys-color-surface);
    }

    :host([tone="surface-dim"]) {
        --_resolved-container-color: var(--md-sys-color-surface-dim);
    }

    :host([tone="surface-bright"]) {
        --_resolved-container-color: var(--md-sys-color-surface-bright);
    }

    :host([tone="surface-container-lowest"]) {
        --_resolved-container-color: var(--md-sys-color-surface-container-lowest);
    }

    :host([tone="surface-container-low"]) {
        --_resolved-container-color: var(--md-sys-color-surface-container-low);
    }

    :host([tone="surface-container"]) {
        --_resolved-container-color: var(--md-sys-color-surface-container);
    }

    :host([tone="surface-container-high"]) {
        --_resolved-container-color: var(--md-sys-color-surface-container-high);
    }

    :host([tone="surface-container-highest"]) {
        --_resolved-container-color: var(--md-sys-color-surface-container-highest);
    }

    :host([shape="medium"]) .panel {
        border-start-start-radius: var(--_medium-container-shape-start-start);
        border-start-end-radius: var(--_medium-container-shape-start-end);
        border-end-start-radius: var(--_medium-container-shape-end-start);
        border-end-end-radius: var(--_medium-container-shape-end-end);
    }

    :host([shape="large"]) .panel {
        border-start-start-radius: var(--_large-container-shape-start-start);
        border-start-end-radius: var(--_large-container-shape-start-end);
        border-end-start-radius: var(--_large-container-shape-end-start);
        border-end-end-radius: var(--_large-container-shape-end-end);
    }

    :host([shape="extra-large"]) .panel,
    :host(:not([shape])) .panel {
        border-start-start-radius: var(--_extra-large-container-shape-start-start);
        border-start-end-radius: var(--_extra-large-container-shape-start-end);
        border-end-start-radius: var(--_extra-large-container-shape-end-start);
        border-end-end-radius: var(--_extra-large-container-shape-end-end);
    }

    :host([shape="full"]) .panel {
        border-start-start-radius: var(--_full-container-shape-start-start);
        border-start-end-radius: var(--_full-container-shape-start-end);
        border-end-start-radius: var(--_full-container-shape-end-start);
        border-end-end-radius: var(--_full-container-shape-end-end);
    }

    .panel {
        position: relative;
        display: flex;
        flex-direction: column;
        width: 100%;
        height: 100%;
        box-sizing: border-box;
        isolation: isolate;
        transition: box-shadow 200ms cubic-bezier(0.2, 0, 0, 1);
    }

    .background {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        background-color: var(--_resolved-container-color);
        border: var(--_outline-width) solid var(--_outline-color);
        z-index: -1;
        pointer-events: none;
        transition: background-color 200ms cubic-bezier(0.2, 0, 0, 1);
    }

    .body {
        position: relative;
        flex: 1 1 auto;
        min-width: 0;
        min-height: 0;
        overflow: auto;
        border-radius: inherit;
        padding-inline-start: var(--_container-padding-inline-start);
        padding-inline-end: var(--_container-padding-inline-end);
        padding-block-start: var(--_container-padding-block-start);
        padding-block-end: var(--_container-padding-block-end);
        z-index: 0;
    }

    /* ---- Orbiter Anchoring Slots ----------------------------------------- */

    .orbiter {
        position: absolute;
        z-index: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: auto;
    }

    .orbiter[hidden] {
        display: none;
    }

    .orbiter-top {
        bottom: calc(100% + var(--_orbiter-offset));
        left: 50%;
        transform: translateX(-50%);
    }

    .orbiter-bottom {
        top: calc(100% + var(--_orbiter-offset));
        left: 50%;
        transform: translateX(-50%);
    }

    .orbiter-start {
        right: calc(100% + var(--_orbiter-offset));
        top: 50%;
        transform: translateY(-50%);
    }

    .orbiter-end {
        left: calc(100% + var(--_orbiter-offset));
        top: 50%;
        transform: translateY(-50%);
    }

    /* ---- Movable Drag Pill ----------------------------------------------- */

    .drag-handle {
        position: absolute;
        bottom: 6px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: calc(var(--_handle-width) + 24px);
        height: 20px;
        padding: 0;
        border: none;
        background: transparent;
        cursor: grab;
        touch-action: none;
        outline: none;
    }

    .drag-handle:active {
        cursor: grabbing;
    }

    .drag-pill {
        width: var(--_handle-width);
        height: var(--_handle-height);
        border-radius: 9999px;
        background-color: var(--_handle-color);
        opacity: 0.45;
        transition: opacity 150ms ease, background-color 150ms ease, transform 150ms ease;
    }

    .drag-handle:hover .drag-pill,
    .drag-handle:focus-visible .drag-pill,
    :host([dragging]) .drag-pill {
        opacity: 1;
        background-color: var(--_handle-active-color);
        transform: scaleX(1.08);
    }

    .drag-handle:focus-visible {
        outline: 2px solid var(--_handle-active-color);
        outline-offset: 2px;
        border-radius: 9999px;
    }

    /* ---- Resizable Corner Handles ---------------------------------------- */

    .resize-handle {
        position: absolute;
        z-index: 1;
        width: 18px;
        height: 18px;
        padding: 0;
        border: none;
        background: transparent;
        touch-action: none;
        opacity: 0;
        transition: opacity 150ms ease;
    }

    .panel:hover .resize-handle,
    .panel:focus-within .resize-handle,
    :host([resizing]) .resize-handle {
        opacity: 0.75;
    }

    .resize-handle:hover,
    .resize-handle:focus-visible {
        opacity: 1;
    }

    .resize-handle::after {
        content: '';
        position: absolute;
        inset: 4px;
        border-radius: 3px;
        border: 2px solid var(--_handle-active-color);
    }

    .resize-se {
        right: 4px;
        bottom: 4px;
        cursor: nwse-resize;
    }

    .resize-se::after {
        border-top: none;
        border-left: none;
    }

    .resize-sw {
        left: 4px;
        bottom: 4px;
        cursor: nesw-resize;
    }

    .resize-sw::after {
        border-top: none;
        border-right: none;
    }

    .resize-ne {
        right: 4px;
        top: 4px;
        cursor: nesw-resize;
    }

    .resize-ne::after {
        border-bottom: none;
        border-left: none;
    }

    .resize-nw {
        left: 4px;
        top: 4px;
        cursor: nwse-resize;
    }

    .resize-nw::after {
        border-bottom: none;
        border-right: none;
    }

    @media (prefers-reduced-motion: reduce) {
        .panel,
        .background,
        .drag-pill,
        .resize-handle {
            transition: none;
        }
    }

    @media (forced-colors: active) {
        .background {
            background-color: Canvas;
            border: 1px solid CanvasText;
        }

        .drag-pill {
            background-color: CanvasText;
            opacity: 1;
        }

        .resize-handle::after {
            border-color: Highlight;
        }
    }

    @media (prefers-contrast: more) {
        .background {
            border: 2px solid CanvasText;
        }

        .drag-pill {
            opacity: 0.9;
        }
    }

    @media (prefers-contrast: less) {
        .background {
            border: 1px solid GrayText;
        }
    }
`
