/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { LitElement, TemplateResult } from 'lit'

/** Tree item selection mode. */
export const TreeSelectionMode = {
    None: 'none',
    Single: 'single',
    Multiple: 'multiple',
} as const
export type TreeSelectionMode = (typeof TreeSelectionMode)[keyof typeof TreeSelectionMode]

export const TreeSelectionChangeEvent = 'selection-change'
export const TreeExpandChangeEvent = 'expand-change'

/** Detail of `selection-change`. */
export interface ITreeSelectionChangeDetail {
    selectedKeys: string[]
    selectedItems: string[]
}

/** Detail of `expand-change`. */
export interface ITreeExpandChangeDetail {
    key: string
    expanded: boolean
}

/** Input attributes for `mdc-tree-view`. */
export interface IMDCTreeViewAttributes {
    /** Selection mode (`none` | `single` | `multiple`). */
    selectionMode: TreeSelectionMode
    /** Prevents clearing the final selected key. */
    selectionRequired: boolean
    /** Keys of currently selected items. */
    selectedKeys: string[]
    /** Case-insensitive filter text. */
    filterText: string
    /** Optional custom item filter. */
    filterFn: ((label: string, key: string) => boolean) | null
    /** Disables every item in the tree. */
    disabled: boolean
}

/** Events dispatched by `mdc-tree-view`. */
export interface IMDCTreeViewEvents {
    [TreeSelectionChangeEvent]: CustomEvent<ITreeSelectionChangeDetail>
    [TreeExpandChangeEvent]: CustomEvent<ITreeExpandChangeDetail>
}

/** Tree view component contract. */
export interface IMDCTreeView extends LitElement, IMDCTreeViewAttributes {
    /** Number of `mdc-tree-item` descendants. */
    readonly itemCount: number

    /** Returns labels for currently selected keys in document order. */
    getSelectedItems(): string[]
}

/** Input attributes for `mdc-tree-item`. */
export interface IMDCTreeItemAttributes {
    /** Unique item key. Defaults to the document-order index. */
    value: string
    /** Accessible item label. */
    label: string
    /** Whether nested children are visible. */
    expanded: boolean
    /** Whether selection is enabled on the owning tree. */
    selectable: boolean
    /** Whether this item is selected. */
    selected: boolean
    /** Whether this item is disabled. */
    disabled: boolean
    /** Shows a loading indicator while lazy children load. */
    loading: boolean
    /** Roving-focus state managed by the tree view. */
    active: boolean
    /** Computed ARIA tree depth. */
    level: number
    /** Computed one-based ARIA position within sibling items. */
    posInSet: number
    /** Computed sibling count for ARIA `setsize`. */
    setSize: number
}

/** Internal cancelable request emitted before an item expands or collapses. */
export interface IMDCTreeItemInternalEvents {
    'tree-item-select': CustomEvent<{ key: string }>
    'tree-item-expand': CustomEvent<{ key: string; expanded: boolean }>
    'tree-item-expanded': CustomEvent<{ key: string; expanded: boolean }>
    'tree-item-focus': CustomEvent<{ key: string }>
}

/** Tree item component contract. */
export interface IMDCTreeItem
    extends LitElement,
        IMDCTreeItemAttributes {
    /** Whether this item contains nested `mdc-tree-item` children. */
    readonly hasChildren: boolean

    /** Focuses the treeitem row. */
    focus(options?: FocusOptions): void

    /** Toggles nested children after a cancelable `tree-item-expand` request. */
    toggleExpansion(): void
}

export type TreeItemContent = TemplateResult | string
