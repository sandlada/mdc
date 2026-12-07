/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { customElement } from 'lit/decorators.js'
import '../elevation'
import '../focus-ring'
import '../ripple'
import { BaseSurface } from './internal/base-surface'

export * from './surface.interface'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-surface': MDCSurface
    }
}

/**
 * @element mdc-surface
 *
 * Material Design 3 Surface primitive.
 *
 * Unifies semantic MD3 color roles (`tone`), automatic paired content color (`on-*` + `--mdc-surface-content-color`),
 * tonal elevation (`tonal-elevation` 0–5 via `color-mix()`), shadow elevation (`shadow-elevation` 0–5 via `<mdc-elevation>`),
 * shape scales (`shape`) with optional content clipping (`clip`), outline borders (`outlined`),
 * and optional interactive states (`interactive`, `href`, `selected`, `<mdc-ripple>`, `<mdc-focus-ring>`).
 *
 * @slot - Default slot for surface content.
 *
 * @csspart container - Root interactive (`<a>` / `<button>`) or static (`<div>`) surface container.
 * @csspart background - Background fill layer with tonal elevation tint.
 * @csspart outline - Border outline layer rendered when `outlined` is set.
 * @csspart body - Slotted content wrapper inside optional clipping boundary.
 * @csspart elevation - Internal `<mdc-elevation>` element.
 * @csspart elevation-surface - Exported surface part of `<mdc-elevation>`.
 * @csspart ripple - Internal `<mdc-ripple>` element (when interactive).
 * @csspart ripple-surface - Exported surface part of `<mdc-ripple>`.
 * @csspart hover-state-layer - Exported hover state layer of `<mdc-ripple>`.
 * @csspart focus-state-layer - Exported focus state layer of `<mdc-ripple>`.
 * @csspart press-state-layer - Exported press state layer of `<mdc-ripple>`.
 * @csspart focus-ring - Internal `<mdc-focus-ring>` element (when interactive).
 *
 * @cssproperty --mdc-surface-content-color - Exposes the resolved content (`on-*`) color for nested components.
 * @cssproperty --mdc-surface-enabled-container-color - Container background color.
 * @cssproperty --mdc-surface-enabled-content-color - Foreground text/icon color.
 * @cssproperty --mdc-surface-surface-tint-color - Surface tint color mixed for tonal elevation.
 * @cssproperty --mdc-surface-outline-width - Outline border width.
 * @cssproperty --mdc-surface-enabled-outline-color - Outline border color.
 * @cssproperty --mdc-surface-container-padding-inline-start - Inline-start padding.
 * @cssproperty --mdc-surface-container-padding-inline-end - Inline-end padding.
 * @cssproperty --mdc-surface-container-padding-block-start - Block-start padding.
 * @cssproperty --mdc-surface-container-padding-block-end - Block-end padding.
 *
 * @version
 * Material Design 3
 */
@customElement('mdc-surface')
export class MDCSurface extends BaseSurface {}
