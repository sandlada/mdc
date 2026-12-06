/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * WAI-ARIA tree view container managing visibility, metadata, selection, and
 * keyboard navigation across nested `<mdc-tree-item>` elements.
 */
import { html, isServer, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, state } from 'lit/decorators.js'
import { composeMixin } from '../../../utils/compose-mixin'
import { mixinContextDefaults } from '../../../utils/context-provider'
import { MDCTreeItem } from '../tree-item'
import {
    TreeExpandChangeEvent,
    TreeSelectionChangeEvent,
    TreeSelectionMode,
    type IMDCTreeView,
    type ITreeExpandChangeDetail,
    type ITreeSelectionChangeDetail,
} from '../tree-view.interface'
import {
    filterTreeKeys,
    findVisibleTreeIndex,
    getVisibleTreeRecords,
    toggleTreeSelection,
    type ITreeRecord,
} from './tree-view-utils'

const ValidSelectionModes = new Set<string>(Object.values(TreeSelectionMode))
const TypeaheadTimeoutMs = 500

export abstract class BaseTreeView extends composeMixin(
    mixinContextDefaults,
)(LitElement) implements IMDCTreeView {

    @property({
        type: String,
        attribute: 'selection-mode',
        reflect: true,
    })
    public selectionMode: TreeSelectionMode = TreeSelectionMode.None

    @property({
        type: Boolean,
        attribute: 'selection-required',
        reflect: true,
    })
    public selectionRequired: boolean = false

    @property({ attribute: false })
    public selectedKeys: string[] = []

    @property({
        type: String,
        attribute: 'filter-text',
        reflect: true,
    })
    public filterText: string = ''

    @property({ attribute: false })
    public filterFn: ((label: string, key: string) => boolean) | null = null

    @property({ type: Boolean, reflect: true })
    public disabled: boolean = false

    @state()
    protected treeItems: MDCTreeItem[] = []

    @state()
    protected activeItem: MDCTreeItem | null = null

    private typeaheadQuery: string = ''
    private typeaheadTimer: number | null = null

    public get itemCount(): number {
        return this.treeItems.length
    }

    public getSelectedItems(): string[] {
        const selectedSet = new Set(this.selectedKeys)
        return this.treeItems
            .filter((item) => selectedSet.has(this.resolveItemKey(item)))
            .map((item) => item.label || item.value)
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        this.addEventListener('tree-item-select', this.handleItemSelect)
        this.addEventListener('tree-item-expanded', this.handleItemExpanded)
        this.addEventListener('tree-item-focus', this.handleItemFocus)
        this.addEventListener('tree-item-slotchange', this.handleItemSlotChange)
        this.addEventListener('keydown', this.handleKeyDown)
        if (!isServer) {
            this.syncTreeItems()
        }
    }

    public override disconnectedCallback(): void {
        this.removeEventListener('tree-item-select', this.handleItemSelect)
        this.removeEventListener('tree-item-expanded', this.handleItemExpanded)
        this.removeEventListener('tree-item-focus', this.handleItemFocus)
        this.removeEventListener('tree-item-slotchange', this.handleItemSlotChange)
        this.removeEventListener('keydown', this.handleKeyDown)
        this.clearTypeaheadTimer()
        super.disconnectedCallback()
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        if (!ValidSelectionModes.has(this.selectionMode)) {
            throw new Error(`Unsupported tree selection mode "${String(this.selectionMode)}".`)
        }
        if (isServer) return

        this.syncTreeItems()
        const records = this.getTreeRecords()

        if (this.filterText.trim() || this.filterFn) {
            const query = this.filterText.trim().toLowerCase()
            const visibleKeys = filterTreeKeys(records)((record) => this.filterFn
                ? this.filterFn(this.findItemByKey(record.key)?.label ?? record.key, record.key)
                : record.key.toLowerCase().includes(query) ||
                    (this.findItemByKey(record.key)?.label ?? '').toLowerCase().includes(query),
            )
            for (const item of this.treeItems) {
                item.hidden = !visibleKeys.has(this.resolveItemKey(item))
            }
        } else {
            for (const item of this.treeItems) {
                item.hidden = false
            }
        }

        const visibleRecords = getVisibleTreeRecords(this.getFilteredRecords(records))
        const visibleItems = visibleRecords
            .map((record) => this.findItemByKey(record.key))
            .filter((item): item is MDCTreeItem => item !== null)
        const nextActiveItem = visibleItems.includes(this.activeItem as MDCTreeItem)
            ? this.activeItem as MDCTreeItem
            : visibleItems[0] ?? null

        const selectedSet = new Set(this.selectedKeys)
        const selectable = this.selectionMode !== TreeSelectionMode.None
        for (const item of this.treeItems) {
            const key = this.resolveItemKey(item)
            item.selectable = selectable
            item.selected = selectable && selectedSet.has(key)
            item.active = item === nextActiveItem
        }
        this.activeItem = nextActiveItem
    }

    protected override render(): TemplateResult {
        return html`
            <div
                class="tree"
                part="tree"
                role="tree"
                aria-multiselectable=${this.selectionMode === TreeSelectionMode.Multiple ? 'true' : nothing}
            >
                <slot @slotchange=${this.handleSlotChange}></slot>
            </div>
        `
    }

    private syncTreeItems(): void {
        if (isServer) return
        const nextItems = Array.from(this.querySelectorAll<MDCTreeItem>('mdc-tree-item'))
            .filter((item) => item.closest('mdc-tree-view') === this)
        nextItems.forEach((item, index) => {
            if (!item.value) item.value = String(index)
        })

        const keys = new Set<string>()
        for (const item of nextItems) {
            const key = this.resolveItemKey(item)
            if (keys.has(key)) {
                throw new Error(`Duplicate tree item value "${key}". Values must be unique.`)
            }
            keys.add(key)
        }

        const same = nextItems.length === this.treeItems.length &&
            nextItems.every((item, index) => item === this.treeItems[index])
        if (!same) {
            this.treeItems = nextItems
        }
    }

    private readonly handleSlotChange = (): void => {
        this.syncTreeItems()
    }

    private readonly handleItemSlotChange = (): void => {
        this.syncTreeItems()
        this.requestUpdate()
    }

    private resolveItemKey(item: MDCTreeItem): string {
        return item.value || String(this.treeItems.indexOf(item))
    }

    private getTreeRecords(): ITreeRecord[] {
        return this.treeItems.map((item) => {
            const parentItem = item.parentElement?.closest<MDCTreeItem>('mdc-tree-item') ?? null
            const siblings = this.treeItems.filter((candidate) =>
                (candidate.parentElement?.closest<MDCTreeItem>('mdc-tree-item') ?? null) === parentItem,
            )
            const siblingIndex = siblings.indexOf(item)
            let level = 1
            let parent = parentItem
            while (parent) {
                level += 1
                parent = parent.parentElement?.closest<MDCTreeItem>('mdc-tree-item') ?? null
            }

            item.level = level
            item.posInSet = siblingIndex + 1
            item.setSize = siblings.length

            return {
                key: this.resolveItemKey(item),
                parentKey: parentItem ? this.resolveItemKey(parentItem) : null,
                level,
                hasChildren: item.hasChildren,
                expanded: item.expanded,
            }
        })
    }

    private getFilteredRecords(records: readonly ITreeRecord[]): ITreeRecord[] {
        return records.filter((record) => {
            const item = this.findItemByKey(record.key)
            return item ? !item.hidden : true
        })
    }

    private findItemByKey(key: string): MDCTreeItem | null {
        return this.treeItems.find((item) => this.resolveItemKey(item) === key) ?? null
    }

    private readonly handleItemSelect = (event: Event): void => {
        if (this.disabled) return
        const selectDetail = (event as CustomEvent<{ key: string }>).detail
        const item = this.findItemByKey(selectDetail.key)
        if (!item || item.disabled || item.hidden) return

        const nextKeys = toggleTreeSelection({
            selectionMode: this.selectionMode,
            selectionRequired: this.selectionRequired,
        })(selectDetail.key, this.selectedKeys)

        const selectionDetail: ITreeSelectionChangeDetail = {
            selectedKeys: nextKeys,
            selectedItems: this.getSelectedLabels(nextKeys),
        }
        const selectionEvent = new CustomEvent<ITreeSelectionChangeDetail>(TreeSelectionChangeEvent, {
            bubbles: true,
            composed: true,
            cancelable: true,
            detail: selectionDetail,
        })
        if (!this.dispatchEvent(selectionEvent)) return
        this.selectedKeys = nextKeys
    }

    private readonly handleItemExpanded = (event: Event): void => {
        const eventDetail = (event as CustomEvent<{ key: string; expanded: boolean }>).detail
        const detail: ITreeExpandChangeDetail = {
            key: eventDetail.key,
            expanded: eventDetail.expanded,
        }
        this.dispatchEvent(new CustomEvent<ITreeExpandChangeDetail>(TreeExpandChangeEvent, {
            bubbles: true,
            composed: true,
            detail,
        }))
        this.requestUpdate()
    }

    private readonly handleItemFocus = (event: Event): void => {
        const detail = (event as CustomEvent<{ key: string }>).detail
        const item = this.findItemByKey(detail.key)
        if (item) this.activeItem = item
    }

    private getSelectedLabels(keys: readonly string[]): string[] {
        const keySet = new Set(keys)
        return this.treeItems
            .filter((item) => keySet.has(this.resolveItemKey(item)))
            .map((item) => item.label || item.value)
    }

    private getEventItem(event: Event): MDCTreeItem | null {
        const path = typeof event.composedPath === 'function' ? event.composedPath() : []
        for (const node of path) {
            if (node instanceof MDCTreeItem) return node
        }
        return event.target instanceof MDCTreeItem ? event.target : null
    }

    private readonly handleKeyDown = (event: KeyboardEvent): void => {
        const item = this.getEventItem(event)
        if (!item || this.disabled || item.disabled || item.hidden || event.defaultPrevented) return

        const isRtl = typeof getComputedStyle === 'function' && getComputedStyle(this).direction === 'rtl'
        const expandKey = isRtl ? 'ArrowLeft' : 'ArrowRight'
        const collapseKey = isRtl ? 'ArrowRight' : 'ArrowLeft'

        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            this.handleItemSelect(new CustomEvent<{ key: string }>('tree-item-select', {
                detail: { key: this.resolveItemKey(item) },
            }))
            return
        }
        if (event.key === 'ArrowDown') {
            event.preventDefault()
            this.moveVisibleFocus(item, 1)
            return
        }
        if (event.key === 'ArrowUp') {
            event.preventDefault()
            this.moveVisibleFocus(item, -1)
            return
        }
        if (event.key === expandKey) {
            event.preventDefault()
            if (item.hasChildren && !item.expanded) {
                item.toggleExpansion()
            } else if (item.hasChildren && item.expanded) {
                this.focusFirstChild(item)
            }
            return
        }
        if (event.key === collapseKey) {
            event.preventDefault()
            if (item.hasChildren && item.expanded) {
                item.toggleExpansion()
                return
            }
            this.focusParent(item)
            return
        }
        if (event.key === 'Home') {
            event.preventDefault()
            this.focusFirstVisible()
            return
        }
        if (event.key === 'End') {
            event.preventDefault()
            this.focusLastVisible()
            return
        }
        if (event.key === '*') {
            event.preventDefault()
            this.expandAllSiblings(item)
            return
        }
        if (
            event.key.length === 1 &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey
        ) {
            event.preventDefault()
            this.focusByTypeahead(item, event.key)
        }
    }

    private expandAllSiblings(item: MDCTreeItem): void {
        const parentItem = item.parentElement?.closest<MDCTreeItem>('mdc-tree-item') ?? null
        for (const candidate of this.treeItems) {
            const candidateParent = candidate.parentElement?.closest<MDCTreeItem>('mdc-tree-item') ?? null
            if (candidateParent !== parentItem) continue
            if (candidate.hasChildren && !candidate.expanded && !candidate.disabled && !candidate.hidden) {
                candidate.toggleExpansion()
            }
        }
    }

    private focusByTypeahead(fromItem: MDCTreeItem, char: string): void {
        const nextChar = char.toLowerCase()
        this.clearTypeaheadTimer()
        this.typeaheadTimer = window.setTimeout(() => {
            this.typeaheadQuery = ''
            this.typeaheadTimer = null
        }, TypeaheadTimeoutMs)

        const prevQuery = this.typeaheadQuery
        const combined = prevQuery + nextChar
        const repeatedSingleChar = prevQuery.length === 1 && prevQuery === nextChar
        const query = repeatedSingleChar ? nextChar : combined
        this.typeaheadQuery = query

        const visibleRecords = getVisibleTreeRecords(this.getFilteredRecords(this.getTreeRecords()))
        const visibleItems = visibleRecords
            .map((record) => this.findItemByKey(record.key))
            .filter((candidate): candidate is MDCTreeItem =>
                candidate !== null && !candidate.disabled && !candidate.hidden,
            )
        if (visibleItems.length === 0) return

        const currentIndex = visibleItems.indexOf(fromItem)
        const startOffset = query.length === 1 ? currentIndex + 1 : Math.max(0, currentIndex)
        for (let offset = 0; offset < visibleItems.length; offset++) {
            const candidate = visibleItems[(startOffset + offset) % visibleItems.length]
            const text = (candidate.label || candidate.value).trim().toLowerCase()
            if (text.startsWith(query)) {
                this.focusItem(candidate)
                return
            }
        }
    }

    private clearTypeaheadTimer(): void {
        if (this.typeaheadTimer !== null) {
            clearTimeout(this.typeaheadTimer)
            this.typeaheadTimer = null
        }
    }

    private moveVisibleFocus(fromItem: MDCTreeItem, direction: 1 | -1): void {
        const records = this.getFilteredRecords(this.getTreeRecords())
        const visibleRecords = getVisibleTreeRecords(records)
        if (visibleRecords.length === 0) return
        const currentIndex = visibleRecords.findIndex((record) =>
            record.key === this.resolveItemKey(fromItem),
        )
        const nextIndex = findVisibleTreeIndex(visibleRecords)(currentIndex, direction)
        const nextRecord = visibleRecords[nextIndex]
        const nextItem = nextRecord ? this.findItemByKey(nextRecord.key) : null
        if (nextItem) this.focusItem(nextItem)
    }

    private focusFirstChild(item: MDCTreeItem): void {
        const itemKey = this.resolveItemKey(item)
        const records = getVisibleTreeRecords(this.getFilteredRecords(this.getTreeRecords()))
        const childRecord = records.find((record) => record.parentKey === itemKey)
        const childItem = childRecord ? this.findItemByKey(childRecord.key) : null
        if (childItem) this.focusItem(childItem)
    }

    private focusParent(item: MDCTreeItem): void {
        const parentItem = item.parentElement?.closest<MDCTreeItem>('mdc-tree-item') ?? null
        if (parentItem) this.focusItem(parentItem)
    }

    private focusFirstVisible(): void {
        const records = getVisibleTreeRecords(this.getFilteredRecords(this.getTreeRecords()))
        const first = records[0] ? this.findItemByKey(records[0].key) : null
        if (first) this.focusItem(first)
    }

    private focusLastVisible(): void {
        const records = getVisibleTreeRecords(this.getFilteredRecords(this.getTreeRecords()))
        const last = records.at(-1) ? this.findItemByKey(records.at(-1)!.key) : null
        if (last) this.focusItem(last)
    }

    private focusItem(item: MDCTreeItem): void {
        this.activeItem = item
        item.focus()
    }
}
