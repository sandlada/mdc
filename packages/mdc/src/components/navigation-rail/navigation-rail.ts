/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Material Design 3 Navigation Rail container.
 *
 * The rail exposes a single `variant` property that describes its four
 * possible visual states:
 * - **`collapsed`** (default): docked, narrow rail with icon-above-label destinations.
 * - **`expanded-docked`**: docked, wide rail with icon-next-to-label destinations.
 * - **`expanded-floating`**: floating overlay above the content with a scrim backdrop.
 * - **`xr`**: docked XR rail with XR destinations.
 *
 * Destinations can be aligned to top, center, or bottom via the `alignment` property.
 *
 * The destinations are grouped in `<mdc-navigation-rail-section>`. A section
 * labels its group with an `<mdc-navigation-rail-section-header>` assigned to
 * the `header` slot of the section:
 *
 * ```plaintext
 * |-------------------------
 * | <mdc-navigation-rail>
 * |  |--------------------|
 * |  | Section Header     |
 * |  |--------------------|
 * |  | Destination 1      |
 * |  | Destination 2      |
 * |  |--------------------|
 * |  | Section Header     |
 * |  |--------------------|
 * |  | Destination 3      |
 * |  |--------------------|
 * |-------------------------
 * ```
 *
 * The section header is an expanded-rail affordance — a collapsed or XR rail
 * groups its destinations in sections without a header.
 *
 * @example
 * ```html
 * <!-- Collapsed rail -->
 * <mdc-navigation-rail navigation-scope="main-nav">
 *   <mdc-icon-button slot="menu"><mdc-icon>menu</mdc-icon></mdc-icon-button>
 *   <mdc-fab slot="fab" icon="edit" variant="primary"></mdc-fab>
 *   <mdc-navigation-rail-section>
 *     <mdc-navigation-tab name="rail-tabs" value="/home" label="Home" checked>
 *       <mdc-icon slot="inactive-icon">home</mdc-icon>
 *       <mdc-icon slot="active-icon" filled>home</mdc-icon>
 *     </mdc-navigation-tab>
 *     <mdc-navigation-tab name="rail-tabs" value="/search" label="Search">
 *       <mdc-icon slot="inactive-icon">search</mdc-icon>
 *       <mdc-icon slot="active-icon" filled>search</mdc-icon>
 *     </mdc-navigation-tab>
 *   </mdc-navigation-rail-section>
 * </mdc-navigation-rail>
 *
 * <!-- Expanded, docked rail -->
 * <mdc-navigation-rail variant="expanded-docked" navigation-scope="main-nav-2">
 *   <mdc-icon-button slot="menu"><mdc-icon>menu_open</mdc-icon></mdc-icon-button>
 *   <mdc-navigation-rail-section>
 *     <mdc-navigation-rail-section-header slot="header">Main</mdc-navigation-rail-section-header>
 *     <mdc-navigation-tab name="rail-tabs" value="/home" label="Home" checked>
 *       <mdc-icon slot="inactive-icon">home</mdc-icon>
 *       <mdc-icon slot="active-icon" filled>home</mdc-icon>
 *     </mdc-navigation-tab>
 *   </mdc-navigation-rail-section>
 * </mdc-navigation-rail>
 *
 * <!-- Floating rail -->
 * <mdc-navigation-rail variant="expanded-floating" open navigation-scope="modal-nav">
 *   <mdc-navigation-rail-section>
 *     <mdc-navigation-tab name="modal-tabs" value="/settings" label="Settings">
 *       <mdc-icon slot="inactive-icon">settings</mdc-icon>
 *     </mdc-navigation-tab>
 *   </mdc-navigation-rail-section>
 * </mdc-navigation-rail>
 * ```
 *
 * @version
 * Material Design 3 - Expressive
 *
 * @link
 * https://m3.material.io/components/navigation-rail/overview
 * https://m3.material.io/components/navigation-rail/specs
 * https://m3.material.io/components/navigation-rail/guidelines
 */
import { customElement } from 'lit/decorators.js'
import { BaseNavigationRail } from './internal/base-navigation-rail'
import { NavigationRailStyles } from './navigation-rail.style'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-navigation-rail': NavigationRail
    }
}

/**
 * Material Design 3 Navigation Rail.
 *
 * @emits expand — Cancelable. Fires before the rail expands.
 * @emits expanded — Expansion complete.
 * @emits collapse — Cancelable. Fires before the rail collapses.
 * @emits collapsed — Collapse complete.
 * @emits open — Cancelable. Fires before the floating rail opens.
 * @emits opened — Floating rail opened.
 * @emits close — Cancelable. Fires before the floating rail closes.
 * @emits closed — Floating rail closed.
 * @emits cancel — Cancelable. Fires on backdrop click or Escape key (floating variant).
 */
@customElement('mdc-navigation-rail')
export class NavigationRail extends BaseNavigationRail {
    public static override styles = NavigationRailStyles
}
