/**
 * @version 2026.11.21
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { customElement } from 'lit/decorators.js'
import { BasePaneScaffold } from './internal/base-pane-scaffold'
import { PaneScaffoldStyles } from './pane-scaffold.style'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-pane-scaffold': MDCPaneScaffold
    }
}

/** Responsive list-detail and supporting-pane layouts with independent pane history. */
@customElement('mdc-pane-scaffold')
export class MDCPaneScaffold extends BasePaneScaffold {
    public static override styles = PaneScaffoldStyles
}
