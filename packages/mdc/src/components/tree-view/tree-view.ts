/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Material Design 3 WAI-ARIA tree view container.
 *
 * @version
 * Material Design 3
 */
import { customElement } from 'lit/decorators.js'
import { BaseTreeView } from './internal/base-tree-view'
import { TreeViewStyles } from './tree-view.style'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-tree-view': MDCTreeView
    }
}

@customElement('mdc-tree-view')
export class MDCTreeView extends BaseTreeView {
    public static override styles = TreeViewStyles
}
