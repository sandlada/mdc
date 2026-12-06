/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Material Design 3 tree item.
 *
 * @version
 * Material Design 3
 */
import { customElement } from 'lit/decorators.js'
import { BaseTreeItem } from './internal/base-tree-item'
import { TreeItemStyles } from './tree-item.style'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-tree-item': MDCTreeItem
    }
}

@customElement('mdc-tree-item')
export class MDCTreeItem extends BaseTreeItem {
    public static override styles = TreeItemStyles
}
