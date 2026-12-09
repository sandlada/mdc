/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { customElement } from 'lit/decorators.js'
import '../elevation'
import { BaseSpatialPanel } from './internal/base-spatial-panel'

export * from './spatial-panel.interface'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-spatial-panel': MDCSpatialPanel
    }
}

/**
 * @element mdc-spatial-panel
 *
 * Material Design 3 for XR Spatial Panel container.
 *
 * Binds to a live WebXR `XRSession` (via `session` / `attachSession()`) to react to
 * `domOverlayState` and active XR sessions, while providing optional `movable` and `resizable`
 * spatial affordances and `orbiter-*` anchoring slots for floating navigation bars and toolbars.
 *
 * @slot - Default slot for primary spatial panel content.
 * @slot orbiter-top - Floating orbiter anchored above the panel.
 * @slot orbiter-bottom - Floating orbiter anchored below the panel (e.g. `<mdc-navigation-bar variant="vertical-xr">`).
 * @slot orbiter-start - Floating orbiter anchored to the inline-start edge.
 * @slot orbiter-end - Floating orbiter anchored to the inline-end edge.
 *
 * @csspart panel - Root panel region wrapper.
 * @csspart background - Background surface layer.
 * @csspart body - Scrollable content container.
 * @csspart elevation - Internal `<mdc-elevation>` element.
 * @csspart elevation-surface - Exported surface part of `<mdc-elevation>`.
 * @csspart drag-handle - Bottom drag pill button when `movable` is enabled.
 * @csspart resize-handle - Corner resize handle buttons when `resizable` is enabled.
 * @csspart orbiter-top - Top orbiter slot wrapper.
 * @csspart orbiter-bottom - Bottom orbiter slot wrapper.
 * @csspart orbiter-start - Inline-start orbiter slot wrapper.
 * @csspart orbiter-end - Inline-end orbiter slot wrapper.
 *
 * @fires spatial-panel-move - Fired when the panel is moved via drag or keyboard.
 * @fires spatial-panel-resize - Fired when the panel is resized via corner handles.
 * @fires spatial-panel-xr-change - Fired when the bound WebXR session starts or ends.
 *
 * @version
 * Material Design 3 XR
 */
@customElement('mdc-spatial-panel')
export class MDCSpatialPanel extends BaseSpatialPanel {}
