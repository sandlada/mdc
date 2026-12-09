/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, isServer, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { styleMap } from 'lit/directives/style-map.js'
import { announce, mixinDelegatesAria } from '../../../utils/aria'
import { mixinElementInternals } from '../../../utils/behaviors'
import { composeMixin } from '../../../utils/compose-mixin'
import { LocaleController } from '../../../utils/i18n'
import '../../checkbox/checkbox'
import type { MDCCheckbox } from '../../checkbox/checkbox'
import '../../elevation/elevation'
import '../../icon/icon'
import '../../icon-button/icon-button'
import '../../menu/menu'
import '../../menu/menu-item'
import '../../pagination/pagination'
import type {
    IMDCPaginationPageChangeDetail,
    IMDCPaginationPageSizeChangeDetail,
} from '../../pagination/pagination.interface'
import '../../progress-indicator/progress-indicator'
import {
    DataTableCellChangeEvent,
    DataTableColumnResizeEvent,
    DataTableColumnsChangeEvent,
    DataTableColumnVisibilityChangeEvent,
    DataTableExpandChangeEvent,
    DataTableMutationOperation,
    DataTableRowClickEvent,
    DataTableRowsChangeEvent,
    DataTableSelectionChangeEvent,
    DataTableSelectionMode,
    DataTableSortChangeEvent,
    DataTableSortDirection,
    type DataTableColumnTarget,
    type DataTablePosition,
    type DataTableRowRecord,
    type DataTableRowTarget,
    type DataTableSize,
    type DataTableVariant,
    type IDataTableColumn,
    type IDataTableColumnResizeDetail,
    type IDataTableColumnVisibilityChangeDetail,
    type IDataTableSortState,
    type IMDCDataTable,
    type IMDCDataTableCellChangeDetail,
    type IMDCDataTableColumnsChangeDetail,
    type IMDCDataTableExpandChangeDetail,
    type IMDCDataTableRowClickDetail,
    type IMDCDataTableRowsChangeDetail,
    type IMDCDataTableSelectionChangeDetail,
    type IMDCDataTableSortChangeDetail,
} from '../data-table.interface'
import { DataTableStyles } from '../data-table.style'
import {
    findColumnIndex,
    findRowIndex,
    insertColumnAt,
    insertRowsAt,
    moveColumnByTarget,
    moveRowByTarget,
    pruneColumnSortState,
    pruneColumnWidth,
    pruneKeys,
    removeColumnByTarget,
    removeRowsByTargets,
    replaceKey,
    updateCellByTarget,
    updateColumnByTarget,
    updateRowByTarget,
} from './data-table-mutations'
import {
    calculateVirtualRange,
    clampColumnWidth,
    computeSelectAllState,
    filterRows,
    nextSortDirection,
    paginateRows,
    resolveColumnAlign,
    resolveRowKey,
    sortRowsByState,
    toggleExpandedKey,
    toggleHiddenColumnKey,
    toggleMultiSortState,
    toggleRowSelection,
    toggleSelectAll,
} from './data-table-utils'

const DefaultPageSizeOptions = [10, 25, 50, 100]
const DefaultVirtualViewportHeight = 320
const DefaultVirtualOverscan = 4
const ColumnResizeStep = 16

export abstract class BaseDataTable<T extends DataTableRowRecord = DataTableRowRecord>
    extends composeMixin(mixinDelegatesAria, mixinElementInternals)(LitElement)
    implements IMDCDataTable<T> {

    public static override styles = DataTableStyles

    @property({ type: String, reflect: true })
    public variant: DataTableVariant = 'outlined'

    @property({ type: String, reflect: true })
    public size: DataTableSize = 'medium'

    @property({ attribute: false })
    public columns: IDataTableColumn<T>[] = []

    @property({ attribute: false })
    public rows: T[] = []

    @property({ attribute: false })
    public rowKey: string | ((row: T, index: number) => string) = 'id'

    @property({ attribute: false })
    public isRowDisabled: ((row: T, index: number) => boolean) | null = null

    @property({ type: String, attribute: 'selection-mode', reflect: true })
    public selectionMode: DataTableSelectionMode = 'none'

    @property({ attribute: false })
    public selectedKeys: string[] = []

    @property({ type: Boolean, attribute: 'row-selectable', reflect: true })
    public rowSelectable: boolean = false

    @property({ type: String, attribute: 'sort-by', reflect: true })
    public sortBy: string = ''

    @property({ type: String, attribute: 'sort-direction', reflect: true })
    public sortDirection: DataTableSortDirection = 'none'

    @property({ type: Boolean, attribute: 'manual-sort', reflect: true })
    public manualSort: boolean = false

    @property({ type: Boolean, attribute: 'multi-sort', reflect: true })
    public multiSort: boolean = false

    @property({ attribute: false })
    public sortState: IDataTableSortState[] = []

    @property({ type: Boolean, attribute: 'column-menu', reflect: true })
    public columnMenu: boolean = false

    @property({ attribute: false })
    public hiddenColumnKeys: string[] = []

    @property({ type: Boolean, attribute: 'resizable-columns', reflect: true })
    public resizableColumns: boolean = false

    @property({ attribute: false })
    public columnWidths: Record<string, number> = {}

    @property({ type: Boolean, reflect: true })
    public virtualized: boolean = false

    @property({ type: Number, attribute: 'estimated-row-height', reflect: true })
    public estimatedRowHeight: number = 48

    @property({ type: Number, attribute: 'virtual-overscan', reflect: true })
    public virtualOverscan: number = DefaultVirtualOverscan

    @property({ type: Boolean, reflect: true })
    public paginated: boolean = false

    @property({ type: Number, reflect: true })
    public page: number = 1

    @property({ type: Number, attribute: 'page-size', reflect: true })
    public pageSize: number = 10

    @property({
        type: Array,
        attribute: 'page-size-options',
        converter: {
            fromAttribute: (value: string | null): number[] => {
                if (!value) return DefaultPageSizeOptions
                return value
                    .split(',')
                    .map((v) => Number(v.trim()))
                    .filter((n) => Number.isFinite(n) && n > 0)
            },
        },
    })
    public pageSizeOptions: number[] = DefaultPageSizeOptions

    @property({ type: Number, attribute: 'total-items', reflect: true })
    public totalItems: number | null = null

    @property({ type: Boolean, attribute: 'manual-pagination', reflect: true })
    public manualPagination: boolean = false

    @property({ type: Boolean, reflect: true })
    public loading: boolean = false

    @property({ type: Boolean, attribute: 'sticky-header', reflect: true })
    public stickyHeader: boolean = false

    @property({ type: Boolean, reflect: true })
    public hoverable: boolean = true

    @property({ type: Boolean, reflect: true })
    public striped: boolean = false

    protected readonly localeController = new LocaleController(this, {
        getExplicitLocale: () => this.locale,
    })

    private _emptyText?: string
    private _selectAllLabel?: string
    private _clearSelectionLabel?: string

    @property({ type: String })
    public locale: string = ''

    @property({ type: String, reflect: true })
    public override title: string = ''

    @property({
        type: String,
        attribute: 'empty-text',
        converter: { fromAttribute: (v: string | null) => (v === null ? undefined : v) },
    })
    public get emptyText(): string {
        return this._emptyText ?? this.localeController.message('dataTable', 'emptyText')
    }
    public set emptyText(value: string | undefined) {
        const old = this._emptyText
        this._emptyText = value
        this.requestUpdate('emptyText', old)
    }

    @property({ type: String })
    public label: string = ''

    @property({
        type: String,
        attribute: 'select-all-label',
        converter: { fromAttribute: (v: string | null) => (v === null ? undefined : v) },
    })
    public get selectAllLabel(): string {
        return this._selectAllLabel ?? this.localeController.message('dataTable', 'selectAll')
    }
    public set selectAllLabel(value: string | undefined) {
        const old = this._selectAllLabel
        this._selectAllLabel = value
        this.requestUpdate('selectAllLabel', old)
    }

    @property({
        type: String,
        attribute: 'clear-selection-label',
        converter: { fromAttribute: (v: string | null) => (v === null ? undefined : v) },
    })
    public get clearSelectionLabel(): string {
        return this._clearSelectionLabel ?? this.localeController.message('dataTable', 'clearSelection')
    }
    public set clearSelectionLabel(value: string | undefined) {
        const old = this._clearSelectionLabel
        this._clearSelectionLabel = value
        this.requestUpdate('clearSelectionLabel', old)
    }

    @property({ attribute: false })
    public selectedCountFormatter: ((count: number) => string) | null = null

    @property({ type: Boolean, reflect: true })
    public expandable: boolean = false

    @property({ attribute: false })
    public expandedKeys: string[] = []

    @property({ attribute: false })
    public renderExpandedRow: ((row: T, index: number) => TemplateResult | string | typeof nothing) | null = null

    @property({ type: String, attribute: 'filter-text', reflect: true })
    public filterText: string = ''

    @property({ attribute: false })
    public filterFn: ((row: T, filterText: string, columns: readonly IDataTableColumn<T>[]) => boolean) | null = null

    @property({ type: Boolean, attribute: 'manual-filter', reflect: true })
    public manualFilter: boolean = false

    @property({ type: String, attribute: 'max-height', reflect: true })
    public maxHeight: string = ''

    @state()
    private hasHeaderSlot: boolean = false

    @state()
    private hasHeaderActionsSlot: boolean = false

    @state()
    private hasFooterSlot: boolean = false

    @state()
    private virtualScrollTop: number = 0

    @state()
    private virtualViewportHeight: number = DefaultVirtualViewportHeight

    @query('.scroll-area')
    private declare readonly scrollAreaElement: HTMLElement | null

    private virtualResizeObserver: ResizeObserver | null = null
    private activeResizeColumn: IDataTableColumn<T> | null = null
    private activeResizeStartX: number = 0
    private activeResizeStartWidth: number = 0
    private isApplyingSortClick: boolean = false
    private hasCompletedFirstUpdate: boolean = false
    private lastAnnouncedSortSignature: string = ''
    private lastAnnouncedFilterText: string = ''
    private lastAnnouncedPage: number = 1

    public override connectedCallback(): void {
        super.connectedCallback()
        if (!isServer) {
            this.updateVirtualViewport()
        }
    }

    public override disconnectedCallback(): void {
        this.virtualResizeObserver?.disconnect()
        this.virtualResizeObserver = null
        super.disconnectedCallback()
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        if (!Number.isFinite(this.estimatedRowHeight) || this.estimatedRowHeight <= 0) {
            throw new Error('estimatedRowHeight must be a positive finite number')
        }
        if (!Number.isInteger(this.virtualOverscan) || this.virtualOverscan < 0) {
            throw new Error('virtualOverscan must be a non-negative integer')
        }
        if (this.virtualized && this.expandable) {
            throw new Error('virtualized data tables do not support expandable detail rows')
        }

        if (changedProperties.has('sortState')) {
            if (this.isApplyingSortClick) {
                this.isApplyingSortClick = false
            } else {
                const primarySort = this.sortState[0]
                this.sortBy = primarySort?.key ?? ''
                this.sortDirection = primarySort?.direction ?? DataTableSortDirection.None
            }
        } else if (
            !this.isApplyingSortClick &&
            (changedProperties.has('sortBy') || changedProperties.has('sortDirection'))
        ) {
            this.sortState = this.sortBy && this.sortDirection !== DataTableSortDirection.None
                ? [{ key: this.sortBy, direction: this.sortDirection }]
                : []
        }
    }

    protected override firstUpdated(changedProperties: PropertyValues<this>): void {
        super.firstUpdated(changedProperties)
        this.hasCompletedFirstUpdate = true
        this.lastAnnouncedSortSignature = JSON.stringify(this.getEffectiveSortState())
        this.lastAnnouncedFilterText = this.filterText
        this.lastAnnouncedPage = this.page
    }

    protected override updated(changedProperties: PropertyValues<this>): void {
        super.updated(changedProperties)
        if (!isServer && this.virtualized) {
            this.updateVirtualViewport()
            this.connectVirtualResizeObserver()
        }
        if (!this.hasCompletedFirstUpdate) {
            return
        }

        const sortState = this.getEffectiveSortState()
        const sortSignature = JSON.stringify(sortState)
        if (sortSignature !== this.lastAnnouncedSortSignature) {
            this.lastAnnouncedSortSignature = sortSignature
            const primarySort = sortState[0]
            const column = primarySort ? this.columns.find((col) => col.key === primarySort.key) : undefined
            this.announceSortChange(column, sortState)
        }

        const filterChanged = changedProperties.has('filterText') && this.filterText !== this.lastAnnouncedFilterText
        const filteredRowsChanged = changedProperties.has('rows') && this.filterText.trim().length > 0
        if (filterChanged || filteredRowsChanged) {
            this.lastAnnouncedFilterText = this.filterText
            const { filteredCount } = this.getProcessedRows()
            this.announceFilterCount(filteredCount)
        }

        if (this.paginated && changedProperties.has('page') && this.page !== this.lastAnnouncedPage) {
            this.lastAnnouncedPage = this.page
            const { filteredCount } = this.getProcessedRows()
            this.announcePageChange(filteredCount)
        }
    }

    /**
     * Clears all selected row keys and dispatches a `selection-change` event.
     */
    public clearSelection(): void {
        if (this.selectedKeys.length === 0) return
        this.commitSelection([])
    }

    /**
     * Selects all non-disabled rows in the current dataset.
     */
    public selectAll(): void {
        if (this.selectionMode !== DataTableSelectionMode.Multiple) return
        const keys: string[] = []
        this.rows.forEach((row, index) => {
            if (this.isRowDisabled?.(row, index)) return
            keys.push(resolveRowKey(this.rowKey, index)(row))
        })
        this.commitSelection(keys)
    }

    /**
     * Returns the currently selected row objects.
     */
    public getSelectedRows(): T[] {
        const keySet = new Set(this.selectedKeys)
        return this.rows.filter((row, index) =>
            keySet.has(resolveRowKey(this.rowKey, index)(row)),
        )
    }

    /**
     * Expands the detail row for `key`.
     */
    public expandRow(key: string): void {
        this.commitExpansion(key, true)
    }

    /**
     * Collapses the detail row for `key`.
     */
    public collapseRow(key: string): void {
        this.commitExpansion(key, false)
    }

    /**
     * Toggles the detail row expansion state for `key`.
     */
    public toggleRowExpansion(key: string): void {
        this.commitExpansion(key)
    }

    /**
     * Returns the row matching `target` (resolved key or 0-based index), or `undefined` if not found.
     */
    public getRow(target: DataTableRowTarget): T | undefined {
        const index = this.getRowIndex(target)
        return index >= 0 ? this.rows[index] : undefined
    }

    /**
     * Returns the 0-based index in `rows` for `target`, or `-1` if not found.
     */
    public getRowIndex(target: DataTableRowTarget): number {
        return findRowIndex<T>(target, this.rowKey)(this.rows)
    }

    /**
     * Inserts a single row at `position` (defaults to the end of `rows`).
     */
    public insertRow(row: T, position?: DataTablePosition): boolean {
        return this.insertRows([row], position)
    }

    /**
     * Inserts multiple rows at `position` (defaults to the end of `rows`).
     */
    public insertRows(rows: readonly T[], position?: DataTablePosition): boolean {
        const result = insertRowsAt<T>(rows, position, this.rowKey)(this.rows)
        if (result.affectedKeys.length === 0) return false
        return this.commitRowsMutation({
            operation: DataTableMutationOperation.Insert,
            rows: result.rows,
            oldRows: this.rows,
            affectedKeys: result.affectedKeys,
            toIndex: result.toIndex,
        })
    }

    /**
     * Removes the row matching `target` and cleans up selection/expansion state.
     */
    public removeRow(target: DataTableRowTarget): boolean {
        return this.removeRows([target])
    }

    /**
     * Removes all rows matching `targets` and cleans up selection/expansion state.
     */
    public removeRows(targets: readonly DataTableRowTarget[]): boolean {
        const result = removeRowsByTargets<T>(targets, this.rowKey)(this.rows)
        if (result.affectedKeys.length === 0) return false
        return this.commitRowsMutation(
            {
                operation: DataTableMutationOperation.Remove,
                rows: result.rows,
                oldRows: this.rows,
                affectedKeys: result.affectedKeys,
                fromIndex: result.fromIndex,
            },
            () => {
                const nextSelected = pruneKeys(result.affectedKeys)(this.selectedKeys)
                if (nextSelected.length !== this.selectedKeys.length) {
                    this.selectedKeys = nextSelected
                }
                const nextExpanded = pruneKeys(result.affectedKeys)(this.expandedKeys)
                if (nextExpanded.length !== this.expandedKeys.length) {
                    this.expandedKeys = nextExpanded
                }
            },
        )
    }

    /**
     * Immutably updates the row matching `target` via a partial patch or updater function.
     */
    public updateRow(
        target: DataTableRowTarget,
        patch: Partial<T> | ((row: T, index: number) => T),
    ): boolean {
        const result = updateRowByTarget<T>(target, patch, this.rowKey)(this.rows)
        return this.commitRowsMutation(
            {
                operation: DataTableMutationOperation.Update,
                rows: result.rows,
                oldRows: this.rows,
                affectedKeys: [result.newKey],
                fromIndex: result.index,
                toIndex: result.index,
            },
            () => {
                if (result.oldKey !== result.newKey) {
                    this.selectedKeys = replaceKey(result.oldKey, result.newKey)(this.selectedKeys)
                    this.expandedKeys = replaceKey(result.oldKey, result.newKey)(this.expandedKeys)
                }
            },
        )
    }

    /**
     * Moves a row from `from` to `to`.
     */
    public moveRow(from: DataTableRowTarget, to: DataTablePosition): boolean {
        const result = moveRowByTarget<T>(from, to, this.rowKey)(this.rows)
        if (!result.moved) return false
        return this.commitRowsMutation({
            operation: DataTableMutationOperation.Move,
            rows: result.rows,
            oldRows: this.rows,
            affectedKeys: [result.key],
            fromIndex: result.fromIndex,
            toIndex: result.toIndex,
        })
    }

    /**
     * Returns the column definition matching `target`, or `undefined` if not found.
     */
    public getColumn(target: DataTableColumnTarget): IDataTableColumn<T> | undefined {
        const index = this.getColumnIndex(target)
        return index >= 0 ? this.columns[index] : undefined
    }

    /**
     * Returns the 0-based index in `columns` for `target`, or `-1` if not found.
     */
    public getColumnIndex(target: DataTableColumnTarget): number {
        return findColumnIndex<T>(target)(this.columns)
    }

    /**
     * Inserts a column at `position` (defaults to the end of `columns`).
     */
    public insertColumn(column: IDataTableColumn<T>, position?: DataTablePosition): boolean {
        const result = insertColumnAt<T>(column, position)(this.columns)
        return this.commitColumnsMutation({
            operation: DataTableMutationOperation.Insert,
            columns: result.columns,
            oldColumns: this.columns,
            affectedKeys: result.affectedKeys,
            toIndex: result.toIndex,
        })
    }

    /**
     * Removes the column matching `target` and cleans up visibility, width, and sort state.
     */
    public removeColumn(target: DataTableColumnTarget): boolean {
        const result = removeColumnByTarget<T>(target)(this.columns)
        const removedKey = result.affectedKeys[0]
        return this.commitColumnsMutation(
            {
                operation: DataTableMutationOperation.Remove,
                columns: result.columns,
                oldColumns: this.columns,
                affectedKeys: result.affectedKeys,
                fromIndex: result.fromIndex,
            },
            () => {
                const nextHidden = pruneKeys([removedKey])(this.hiddenColumnKeys)
                if (nextHidden.length !== this.hiddenColumnKeys.length) {
                    this.hiddenColumnKeys = nextHidden
                }
                if (Object.hasOwn(this.columnWidths, removedKey)) {
                    this.columnWidths = pruneColumnWidth(removedKey)(this.columnWidths)
                }
                const nextSortState = pruneColumnSortState(removedKey)(this.sortState)
                if (nextSortState.length !== this.sortState.length) {
                    this.sortState = nextSortState
                    const primary = nextSortState[0]
                    this.sortBy = primary?.key ?? ''
                    this.sortDirection = primary?.direction ?? DataTableSortDirection.None
                } else if (this.sortBy === removedKey) {
                    this.sortBy = ''
                    this.sortDirection = DataTableSortDirection.None
                }
            },
        )
    }

    /**
     * Immutably updates the column matching `target` without changing `column.key`.
     */
    public updateColumn(
        target: DataTableColumnTarget,
        patch:
            | Partial<Omit<IDataTableColumn<T>, 'key'>>
            | ((column: IDataTableColumn<T>, index: number) => IDataTableColumn<T>),
    ): boolean {
        const result = updateColumnByTarget<T>(target, patch)(this.columns)
        return this.commitColumnsMutation({
            operation: DataTableMutationOperation.Update,
            columns: result.columns,
            oldColumns: this.columns,
            affectedKeys: [result.key],
            fromIndex: result.index,
            toIndex: result.index,
        })
    }

    /**
     * Moves a column from `from` to `to`.
     */
    public moveColumn(from: DataTableColumnTarget, to: DataTablePosition): boolean {
        const result = moveColumnByTarget<T>(from, to)(this.columns)
        if (!result.moved) return false
        return this.commitColumnsMutation({
            operation: DataTableMutationOperation.Move,
            columns: result.columns,
            oldColumns: this.columns,
            affectedKeys: [result.key],
            fromIndex: result.fromIndex,
            toIndex: result.toIndex,
        })
    }

    /**
     * Reads the value of the cell at `(rowTarget, columnTarget)`, or `undefined` if not found.
     */
    public getCell(rowTarget: DataTableRowTarget, columnTarget: DataTableColumnTarget): unknown {
        const rowIndex = this.getRowIndex(rowTarget)
        const columnIndex = this.getColumnIndex(columnTarget)
        if (rowIndex < 0 || columnIndex < 0) return undefined
        return this.rows[rowIndex][this.columns[columnIndex].key]
    }

    /**
     * Immutably updates a single cell value and dispatches a cancelable `cell-change` event.
     */
    public updateCell(
        rowTarget: DataTableRowTarget,
        columnTarget: DataTableColumnTarget,
        value: unknown,
    ): boolean {
        const result = updateCellByTarget<T>(
            rowTarget,
            columnTarget,
            value,
            this.columns,
            this.rowKey,
        )(this.rows)
        if (!result.changed) return false

        const detail: IMDCDataTableCellChangeDetail<T> = {
            rowKey: result.rowKey,
            rowIndex: result.rowIndex,
            columnKey: result.columnKey,
            oldValue: result.oldValue,
            value: result.value,
            oldRow: result.oldRow,
            row: result.row,
        }
        const event = new CustomEvent<IMDCDataTableCellChangeDetail<T>>(DataTableCellChangeEvent, {
            detail,
            bubbles: true,
            composed: true,
            cancelable: true,
        })
        if (!this.dispatchEvent(event)) return false

        this.rows = result.rows
        if (result.rowKey !== result.newRowKey) {
            this.selectedKeys = replaceKey(result.rowKey, result.newRowKey)(this.selectedKeys)
            this.expandedKeys = replaceKey(result.rowKey, result.newRowKey)(this.expandedKeys)
        }
        return true
    }

    protected override render(): TemplateResult {
        const visibleColumns = this.getVisibleColumns()
        const { displayRows, filteredCount } = this.getProcessedRows()
        const virtualRange = this.getVirtualRange(displayRows.length)
        const allResolvedRows = displayRows.map((row, index) => ({
            row,
            index,
            key: resolveRowKey(this.rowKey, index)(row),
            disabled: Boolean(this.isRowDisabled?.(row, index)),
        }))
        const resolvedRows = displayRows
            .slice(virtualRange.start, virtualRange.end)
            .map((row, index) => ({
                row,
                index: virtualRange.start + index,
                key: resolveRowKey(this.rowKey, virtualRange.start + index)(row),
                disabled: Boolean(this.isRowDisabled?.(row, virtualRange.start + index)),
            }))
        const selectableVisibleKeys = allResolvedRows
            .filter((item) => !item.disabled)
            .map((item) => item.key)
        const selectAllState = computeSelectAllState(selectableVisibleKeys, this.selectedKeys)
        const hasSelection = this.selectionMode !== DataTableSelectionMode.None && this.selectedKeys.length > 0
        const showToolbar = Boolean(this.title) ||
            this.hasHeaderSlot ||
            this.hasHeaderActionsSlot ||
            this.columnMenu ||
            hasSelection
        const totalColumns = this.getTotalColumnCount(visibleColumns.length)

        return html`
            <div class=${classMap({
                'container': true,
                'is-hoverable': this.hoverable,
            })} part="container">
                ${this.variant === 'elevated' ? html`<mdc-elevation part="elevation" exportparts="surface: elevation-surface"></mdc-elevation>` : nothing}
                ${showToolbar ? this.renderToolbar(hasSelection) : nothing}
                <div
                    class="scroll-area"
                    part="body"
                    @scroll=${this.handleVirtualScroll}
                    style=${styleMap({
                        maxHeight: this.maxHeight || '',
                    })}
                >
                    ${this.loading
                        ? html`<mdc-progress-indicator class="loading-bar" part="progress-indicator" exportparts="container: progress-container, track: progress-track, indicator: progress-indicator-bar" variant="linear" indeterminate></mdc-progress-indicator>`
                        : nothing}
                    <table
                        part="table"
                        class=${classMap({ 'is-resizable': this.resizableColumns })}
                        aria-label=${this.label || nothing}
                        aria-rowcount=${this.virtualized ? displayRows.length + 1 : nothing}
                    >
                        ${this.renderColGroup(visibleColumns)}
                        <thead part="table-head">
                            <tr>
                                ${this.expandable ? html`<th class="expand-cell"></th>` : nothing}
                                ${this.selectionMode === DataTableSelectionMode.Multiple
                                    ? html`
                                        <th class="checkbox-cell">
                                            <mdc-checkbox
                                                part="checkbox"
                                                exportparts="container: checkbox-container, input: checkbox-input, outline: checkbox-outline, background: checkbox-background, icon: checkbox-icon, ripple: checkbox-ripple, focus-ring: checkbox-focus-ring"
                                                aria-label=${this.selectAllLabel}
                                                .checked=${selectAllState.allSelected}
                                                .indeterminate=${selectAllState.indeterminate}
                                                ?disabled=${selectableVisibleKeys.length === 0}
                                                @change=${(e: Event) => this.handleSelectAllChange(e, selectableVisibleKeys, selectAllState.allSelected)}
                                            ></mdc-checkbox>
                                        </th>
                                    `
                                    : nothing}
                                ${visibleColumns.map((column) => this.renderHeaderCell(column))}
                            </tr>
                        </thead>
                        <tbody part="table-body">
                            ${resolvedRows.length === 0
                                ? this.renderEmptyRow(visibleColumns.length)
                                : html`
                                    ${this.renderVirtualSpacer(virtualRange.start * this.estimatedRowHeight, totalColumns)}
                                    ${resolvedRows.map((item) => this.renderBodyRowGroup(item.row, item.key, item.index, item.disabled, visibleColumns))}
                                    ${this.renderVirtualSpacer((displayRows.length - virtualRange.end) * this.estimatedRowHeight, totalColumns)}
                                `}
                        </tbody>
                    </table>
                </div>
                ${this.renderFooter(filteredCount)}
            </div>
        `
    }

    private getVisibleColumns(): IDataTableColumn<T>[] {
        const hiddenKeys = new Set(this.hiddenColumnKeys)
        return this.columns.filter((column) => !column.hidden && !hiddenKeys.has(column.key))
    }

    private getTotalColumnCount(visibleColumnCount: number): number {
        return visibleColumnCount +
            (this.selectionMode === DataTableSelectionMode.Multiple ? 1 : 0) +
            (this.expandable ? 1 : 0)
    }

    private getVirtualRange(rowCount: number): { start: number; end: number } {
        if (!this.virtualized) {
            return { start: 0, end: rowCount }
        }
        return calculateVirtualRange({
            scrollTop     : this.virtualScrollTop,
            viewportHeight: this.virtualViewportHeight,
            rowCount,
            rowHeight     : this.estimatedRowHeight,
            overscan      : this.virtualOverscan,
        })
    }

    private renderColGroup(visibleColumns: readonly IDataTableColumn<T>[]): TemplateResult {
        return html`
            <colgroup part="colgroup">
                ${this.expandable ? html`<col class="leading-col">` : nothing}
                ${this.selectionMode === DataTableSelectionMode.Multiple ? html`<col class="leading-col">` : nothing}
                ${visibleColumns.map((column) => html`
                    <col data-key=${column.key} style=${styleMap({ width: this.getColumnWidth(column) })}>
                `)}
            </colgroup>
        `
    }

    private renderVirtualSpacer(height: number, totalColumns: number): TemplateResult {
        if (height <= 0) {
            return html``
        }
        return html`
            <tr class="virtual-spacer" aria-hidden="true">
                <td colspan=${Math.max(1, totalColumns)} style=${styleMap({ height: `${height}px` })}></td>
            </tr>
        `
    }

    private updateVirtualViewport(): void {
        const height = this.scrollAreaElement?.clientHeight ?? 0
        if (height > 0 && height !== this.virtualViewportHeight) {
            this.virtualViewportHeight = height
        }
    }

    private connectVirtualResizeObserver(): void {
        if (this.virtualResizeObserver || typeof ResizeObserver === 'undefined' || !this.scrollAreaElement) {
            return
        }
        this.virtualResizeObserver = new ResizeObserver(() => this.updateVirtualViewport())
        this.virtualResizeObserver.observe(this.scrollAreaElement)
    }

    private handleVirtualScroll = (event: Event): void => {
        if (!this.virtualized) return
        const scrollArea = event.currentTarget as HTMLElement
        this.virtualScrollTop = scrollArea.scrollTop
        const height = scrollArea.clientHeight
        if (height > 0) {
            this.virtualViewportHeight = height
        }
    }

    private renderToolbar(hasSelection: boolean): TemplateResult {
        const selectedLabel = this.selectedCountFormatter
            ? this.selectedCountFormatter(this.selectedKeys.length)
            : this.localeController.format('dataTable', 'selectedCount', { count: this.selectedKeys.length })

        return html`
            <div class=${classMap({
                'toolbar': true,
                'is-selection-active': hasSelection,
            })} part="toolbar">
                <div class="toolbar-start" part="header">
                    ${hasSelection
                        ? html`<span class="selection-count" part="label">${selectedLabel}</span>`
                        : html`
                            ${this.title ? html`<h2 class="toolbar-title" part="headline">${this.title}</h2>` : nothing}
                            <slot name="header" @slotchange=${this.handleHeaderSlotChange}></slot>
                        `}
                </div>
                <div class="toolbar-end" part="actions">
                    ${hasSelection
                        ? html`
                            <slot name="selection-actions"></slot>
                            <mdc-icon-button
                                part="close-button"
                                exportparts="container: close-button-container"
                                aria-label=${this.clearSelectionLabel}
                                @click=${() => this.clearSelection()}
                            >
                                <mdc-icon name="close"></mdc-icon>
                            </mdc-icon-button>
                        `
                        : html`
                            <slot name="header-actions" @slotchange=${this.handleHeaderActionsSlotChange}></slot>
                            ${this.columnMenu ? this.renderColumnMenu() : nothing}
                        `}
                </div>
            </div>
        `
    }

    private renderColumnMenu(): TemplateResult {
        const hiddenKeys = new Set(this.hiddenColumnKeys)
        return html`
            <mdc-menu
                class="column-menu"
                part="column-menu"
                label=${this.localeController.message('dataTable', 'configureColumns')}
                placement="bottom-end"
                exportparts="trigger: column-menu-trigger, surface: column-menu-surface, list: column-menu-list"
            >
                <mdc-icon-button slot="trigger" part="column-menu-button" aria-label=${this.localeController.message('dataTable', 'configureColumns')}>
                    <mdc-icon name="view_column"></mdc-icon>
                </mdc-icon-button>
                ${this.columns.filter((column) => !column.hidden).map((column) => html`
                    <mdc-menu-item
                        type="button"
                        checkable
                        value=${column.key}
                        .selected=${!hiddenKeys.has(column.key)}
                        @item-activated=${() => this.handleColumnVisibilityToggle(column.key)}
                    >
                        ${column.label}
                    </mdc-menu-item>
                `)}
            </mdc-menu>
        `
    }

    private renderHeaderCell(column: IDataTableColumn<T>): TemplateResult {
        const align = resolveColumnAlign(column)
        const sortState = this.getEffectiveSortState()
        const sortIndex = sortState.findIndex((sort) => sort.key === column.key)
        const activeSort = sortIndex >= 0 ? sortState[sortIndex] : undefined
        const isSorted = Boolean(activeSort && activeSort.direction !== DataTableSortDirection.None)
        const ariaSort = column.sortable
            ? (sortIndex === 0 && activeSort ? activeSort.direction : DataTableSortDirection.None)
            : nothing
        const headerContent = column.renderHeader ? column.renderHeader(column) : column.label

        return html`
            <th
                scope="col"
                aria-sort=${ariaSort}
                class=${classMap({
                    [`align-${align}`]: true,
                    'is-numeric': Boolean(column.numeric),
                    'is-sorted': isSorted,
                    [`sort-${activeSort?.direction ?? DataTableSortDirection.None}`]: isSorted,
                    'sticky-start': column.sticky === 'start',
                    'sticky-end': column.sticky === 'end',
                })}
                style=${styleMap({
                    width: this.getColumnWidth(column),
                    minWidth: column.minWidth ?? '',
                    maxWidth: column.maxWidth ?? '',
                })}
            >
                ${column.sortable
                    ? html`
                        <button
                            type="button"
                            class="sort-button"
                            part="sort-button"
                            @click=${(event: MouseEvent) => this.handleSortClick(column, event)}
                        >
                            <span>${headerContent}</span>
                            <mdc-icon class="sort-icon" part="sort-icon" exportparts="container: sort-icon-container" name="arrow_upward" aria-hidden="true"></mdc-icon>
                            ${this.multiSort && isSorted
                                ? html`<span class="sort-priority" part="sort-priority">${sortIndex + 1}</span>`
                                : nothing}
                        </button>
                    `
                    : headerContent}
                ${this.resizableColumns ? this.renderResizeHandle(column) : nothing}
            </th>
        `
    }

    private renderResizeHandle(column: IDataTableColumn<T>): TemplateResult {
        const width = this.getColumnPixelWidth(column)
        const minWidth = this.parsePixelValue(column.minWidth, 80)
        const maxWidth = this.parsePixelValue(column.maxWidth, 480)

        return html`
            <span
                class="resize-handle"
                part="resize-handle"
                role="separator"
                aria-orientation="vertical"
                tabindex="0"
                aria-label=${this.localeController.format('dataTable', 'resizeColumn', { label: column.label })}
                aria-valuemin=${minWidth}
                aria-valuemax=${maxWidth}
                aria-valuenow=${width}
                @keydown=${(event: KeyboardEvent) => this.handleResizeKeyDown(event, column)}
                @pointerdown=${(event: PointerEvent) => this.handleResizePointerDown(event, column)}
                @pointermove=${(event: PointerEvent) => this.handleResizePointerMove(event, column)}
                @pointerup=${() => this.handleResizePointerEnd()}
                @pointercancel=${() => this.handleResizePointerEnd()}
            ></span>
        `
    }

    private renderBodyRowGroup(
        row: T,
        key: string,
        index: number,
        disabled: boolean,
        visibleColumns: readonly IDataTableColumn<T>[],
    ): TemplateResult {
        const selected = this.selectionMode !== DataTableSelectionMode.None && this.selectedKeys.includes(key)
        const canSelectByRow = this.selectionMode !== DataTableSelectionMode.None &&
            (this.rowSelectable || this.selectionMode === DataTableSelectionMode.Single) &&
            !disabled
        const expanded = this.expandable && this.expandedKeys.includes(key)
        const totalCols = visibleColumns.length +
            (this.selectionMode === DataTableSelectionMode.Multiple ? 1 : 0) +
            (this.expandable ? 1 : 0)

        return html`
            <tr
                class=${classMap({
                    'is-selected': selected,
                    'is-disabled': disabled,
                    'is-selectable': canSelectByRow,
                })}
                tabindex=${canSelectByRow ? '0' : nothing}
                aria-selected=${this.selectionMode !== DataTableSelectionMode.None ? String(selected) : nothing}
                aria-rowindex=${this.virtualized ? index + 2 : nothing}
                style=${styleMap(this.virtualized ? { height: `${this.estimatedRowHeight}px` } : {})}
                @click=${(e: MouseEvent) => this.handleRowClick(e, row, key, index, disabled)}
                @keydown=${(e: KeyboardEvent) => this.handleRowKeyDown(e, key, disabled, canSelectByRow)}
            >
                ${this.expandable
                    ? html`
                        <td class="expand-cell" @click=${(e: Event) => e.stopPropagation()}>
                            <mdc-icon-button
                                part="expand-button"
                                exportparts="container: expand-button-container"
                                class=${classMap({
                                    'expand-button': true,
                                    'is-expanded': expanded,
                                })}
                                aria-label=${this.localeController.format('dataTable', expanded ? 'collapseRow' : 'expandRow', { key })}
                                aria-expanded=${String(expanded)}
                                ?disabled=${disabled}
                                @click=${() => this.toggleRowExpansion(key)}
                            >
                                <mdc-icon class="expand-icon" name="keyboard_arrow_down"></mdc-icon>
                            </mdc-icon-button>
                        </td>
                    `
                    : nothing}
                ${this.selectionMode === DataTableSelectionMode.Multiple
                    ? html`
                        <td class="checkbox-cell" @click=${(e: Event) => e.stopPropagation()}>
                            <mdc-checkbox
                                part="checkbox"
                                exportparts="container: checkbox-container, input: checkbox-input, outline: checkbox-outline, background: checkbox-background, icon: checkbox-icon, ripple: checkbox-ripple, focus-ring: checkbox-focus-ring"
                                aria-label=${this.localeController.format('dataTable', 'selectRow', { key })}
                                .checked=${selected}
                                ?disabled=${disabled}
                                @change=${() => this.handleRowCheckboxChange(key, disabled)}
                            ></mdc-checkbox>
                        </td>
                    `
                    : nothing}
                ${visibleColumns.map((column) => this.renderBodyCell(column, row, index))}
            </tr>
            ${expanded
                ? html`
                    <tr class="expanded-row">
                        <td class="expanded-cell" colspan=${Math.max(1, totalCols)}>
                            ${this.renderExpandedRow ? this.renderExpandedRow(row, index) : nothing}
                        </td>
                    </tr>
                `
                : nothing}
        `
    }

    private renderBodyCell(column: IDataTableColumn<T>, row: T, index: number): TemplateResult {
        const align = resolveColumnAlign(column)
        const rawValue = row[column.key]
        const content = column.renderCell
            ? column.renderCell(rawValue, row, index)
            : column.format
                ? column.format(rawValue, row, index)
                : (rawValue ?? '')

        return html`
            <td
                class=${classMap({
                    [`align-${align}`]: true,
                    'is-numeric': Boolean(column.numeric),
                    'is-ellipsis': Boolean(column.ellipsis),
                    'sticky-start': column.sticky === 'start',
                    'sticky-end': column.sticky === 'end',
                })}
                style=${styleMap({
                    width: this.getColumnWidth(column),
                    minWidth: column.minWidth ?? '',
                    maxWidth: column.maxWidth ?? '',
                })}
            >
                ${content}
            </td>
        `
    }

    private renderEmptyRow(visibleColumnCount: number): TemplateResult {
        const colSpan = visibleColumnCount +
            (this.selectionMode === DataTableSelectionMode.Multiple ? 1 : 0) +
            (this.expandable ? 1 : 0)
        return html`
            <tr class="empty-row">
                <td class="empty-cell" colspan=${Math.max(1, colSpan)}>
                    <slot name="empty">${this.emptyText}</slot>
                </td>
            </tr>
        `
    }

    private renderFooter(filteredCount: number): TemplateResult {
        if (!this.paginated) {
            return html`<div class="footer" part="footer" ?hidden=${!this.hasFooterSlot}><slot name="footer" @slotchange=${this.handleFooterSlotChange}></slot></div>`
        }
        const total = this.totalItems !== null ? this.totalItems : filteredCount
        return html`
            <div class="footer" part="footer">
                <slot name="footer" @slotchange=${this.handleFooterSlotChange}></slot>
                <mdc-pagination
                    part="pagination"
                    exportparts="nav: pagination-nav, list: pagination-list, control-button: pagination-control-button, page-button: pagination-page-button, range: pagination-range, page-size: pagination-page-size, select: pagination-select"
                    variant="compact"
                    .locale=${this.locale}
                    .page=${this.page}
                    .pageSize=${this.pageSize}
                    .pageSizeOptions=${this.pageSizeOptions}
                    .totalItems=${total}
                    @page-change=${this.handlePaginationPageChange}
                    @page-size-change=${this.handlePaginationPageSizeChange}
                ></mdc-pagination>
            </div>
        `
    }

    private getProcessedRows(): { displayRows: T[]; filteredCount: number } {
        const visibleColumns = this.getVisibleColumns()
        const filtered = (!this.manualFilter && this.filterText.trim())
            ? filterRows(this.filterText, visibleColumns, this.filterFn)(this.rows)
            : this.rows

        const sortState = this.getEffectiveSortState()
        const sorted = !this.manualSort && sortState.length > 0
            ? sortRowsByState(sortState, this.columns)(filtered)
            : filtered

        if (!this.paginated || this.manualPagination) {
            return { displayRows: sorted, filteredCount: sorted.length }
        }
        const safePageSize = Math.max(1, Math.floor(this.pageSize) || 10)
        const maxPage = Math.max(1, Math.ceil(sorted.length / safePageSize))
        const clampedPage = Math.min(Math.max(1, Math.floor(this.page) || 1), maxPage)
        return {
            displayRows: paginateRows(clampedPage, safePageSize)(sorted),
            filteredCount: sorted.length,
        }
    }

    private handleRowKeyDown(
        e: KeyboardEvent,
        key: string,
        disabled: boolean,
        canSelectByRow: boolean,
    ): void {
        if (!canSelectByRow || disabled) return
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            const nextKeys = toggleRowSelection(this.selectionMode, key, disabled)(this.selectedKeys)
            this.commitSelection(nextKeys)
        }
    }

    private commitExpansion(key: string, forceExpanded?: boolean): void {
        const nextKeys = toggleExpandedKey(key, forceExpanded)(this.expandedKeys)
        if (nextKeys.length === this.expandedKeys.length &&
            nextKeys.every((k, i) => k === this.expandedKeys[i])) {
            return
        }
        const expanded = nextKeys.includes(key)
        const keySet = new Set(nextKeys)
        const expandedRows = this.rows.filter((row, index) =>
            keySet.has(resolveRowKey(this.rowKey, index)(row)),
        )
        const detail: IMDCDataTableExpandChangeDetail<T> = {
            expandedKeys: nextKeys,
            expandedRows,
            key,
            expanded,
        }
        const event = new CustomEvent<IMDCDataTableExpandChangeDetail<T>>(DataTableExpandChangeEvent, {
            detail,
            bubbles: true,
            composed: true,
            cancelable: true,
        })
        if (!this.dispatchEvent(event)) return
        this.expandedKeys = nextKeys
    }

    private handleHeaderSlotChange(e: Event): void {
        const slot = e.target as HTMLSlotElement
        this.hasHeaderSlot = slot.assignedNodes({ flatten: true }).length > 0
    }

    private handleHeaderActionsSlotChange(e: Event): void {
        const slot = e.target as HTMLSlotElement
        this.hasHeaderActionsSlot = slot.assignedNodes({ flatten: true }).length > 0
    }

    private handleFooterSlotChange(e: Event): void {
        const slot = e.target as HTMLSlotElement
        this.hasFooterSlot = slot.assignedNodes({ flatten: true }).length > 0
    }

    private getEffectiveSortState(): IDataTableSortState[] {
        if (this.sortState.length > 0) {
            return this.sortState
        }
        if (this.sortBy && this.sortDirection !== DataTableSortDirection.None) {
            return [{ key: this.sortBy, direction: this.sortDirection }]
        }
        return []
    }

    private handleSortClick(column: IDataTableColumn<T>, event?: MouseEvent): void {
        if (!column.sortable) return

        const oldSortState = this.getEffectiveSortState()
        const oldSortBy = this.sortBy
        const oldSortDirection = this.sortDirection
        let nextSortState: IDataTableSortState[]

        if (this.multiSort) {
            nextSortState = toggleMultiSortState(oldSortState, column.key, Boolean(event?.shiftKey))
        } else {
            const isSameColumn = this.sortBy === column.key
            const nextDirection = nextSortDirection(this.sortDirection, isSameColumn)
            nextSortState = nextDirection === DataTableSortDirection.None
                ? []
                : [{ key: column.key, direction: nextDirection }]
        }

        const primarySort = nextSortState[0]
        const nextSortBy = primarySort?.key ?? ''
        const primarySortDirection = primarySort?.direction ?? DataTableSortDirection.None

        const detail: IMDCDataTableSortChangeDetail = {
            sortBy: nextSortBy,
            sortDirection: primarySortDirection,
            oldSortBy,
            oldSortDirection,
            sortState: nextSortState,
            oldSortState,
        }
        const sortEvent = new CustomEvent<IMDCDataTableSortChangeDetail>(DataTableSortChangeEvent, {
            detail,
            bubbles: true,
            composed: true,
            cancelable: true,
        })
        if (!this.dispatchEvent(sortEvent)) return

        this.isApplyingSortClick = true
        this.sortBy = nextSortBy
        this.sortDirection = primarySortDirection
        this.sortState = nextSortState
        this.lastAnnouncedSortSignature = JSON.stringify(nextSortState)
        this.announceSortChange(column, nextSortState)
    }

    private announceSortChange(
        column: IDataTableColumn<T> | undefined,
        sortState: readonly IDataTableSortState[],
    ): void {
        const targetSort = column
            ? sortState.find((entry) => entry.key === column.key)
            : sortState[0]
        if (targetSort && column) {
            if (targetSort.direction === DataTableSortDirection.Ascending) {
                announce(this.localeController.format('dataTable', 'sortAscending', { label: column.label }))
                return
            }
            if (targetSort.direction === DataTableSortDirection.Descending) {
                announce(this.localeController.format('dataTable', 'sortDescending', { label: column.label }))
                return
            }
        }
        if (sortState.length === 0) {
            announce(this.localeController.message('dataTable', 'sortCleared'))
            return
        }
        const primary = sortState[0]
        const primaryColumn = primary ? this.columns.find((col) => col.key === primary.key) : undefined
        if (primary && primaryColumn) {
            const key = primary.direction === DataTableSortDirection.Descending ? 'sortDescending' : 'sortAscending'
            announce(this.localeController.format('dataTable', key, { label: primaryColumn.label }))
        } else {
            announce(this.localeController.message('dataTable', 'sortCleared'))
        }
    }

    private announceFilterCount(filteredCount: number): void {
        if (filteredCount === 0) {
            announce(this.localeController.message('dataTable', 'noResults'))
            return
        }
        announce(this.localeController.format('dataTable', 'filterResults', { count: filteredCount }))
    }

    private announcePageChange(filteredCount: number): void {
        const total = this.totalItems !== null ? this.totalItems : filteredCount
        const safePageSize = Math.max(1, Math.floor(this.pageSize) || 10)
        const totalPages = Math.max(1, Math.ceil(total / safePageSize))
        const clampedPage = Math.min(Math.max(1, Math.floor(this.page) || 1), totalPages)
        announce(this.localeController.format('dataTable', 'pageChanged', {
            page: clampedPage,
            total: totalPages,
        }))
    }

    private handleColumnVisibilityToggle(key: string): void {
        const nextHiddenKeys = toggleHiddenColumnKey(key)(this.hiddenColumnKeys)
        const hiddenSet = new Set(nextHiddenKeys)
        const visibleColumns = this.columns.filter((column) => !column.hidden && !hiddenSet.has(column.key))
        if (visibleColumns.length === 0) return

        const detail: IDataTableColumnVisibilityChangeDetail = {
            hiddenColumnKeys: nextHiddenKeys,
            visibleColumnKeys: visibleColumns.map((column) => column.key),
            key,
            visible: !nextHiddenKeys.includes(key),
        }
        const event = new CustomEvent<IDataTableColumnVisibilityChangeDetail>(DataTableColumnVisibilityChangeEvent, {
            detail,
            bubbles: true,
            composed: true,
            cancelable: true,
        })
        if (!this.dispatchEvent(event)) return
        this.hiddenColumnKeys = nextHiddenKeys
    }

    private parsePixelValue(value: string | undefined, fallback: number): number {
        if (!value?.endsWith('px')) {
            return fallback
        }
        const parsed = Number.parseFloat(value.slice(0, -2))
        return Number.isFinite(parsed) ? parsed : fallback
    }

    private getColumnWidth(column: IDataTableColumn<T>): string {
        const resizedWidth = this.columnWidths[column.key]
        if (Number.isFinite(resizedWidth)) {
            return `${resizedWidth}px`
        }
        return column.width ?? ''
    }

    private getColumnPixelWidth(column: IDataTableColumn<T>): number {
        const resizedWidth = this.columnWidths[column.key]
        if (Number.isFinite(resizedWidth)) {
            return resizedWidth
        }
        return this.parsePixelValue(column.width, 160)
    }

    private handleResizeKeyDown(event: KeyboardEvent, column: IDataTableColumn<T>): void {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        event.preventDefault()
        const direction = event.key === 'ArrowRight' ? 1 : -1
        const isRtl = typeof getComputedStyle === 'function' &&
            getComputedStyle(this).direction === 'rtl'
        const signedStep = isRtl ? -direction * ColumnResizeStep : direction * ColumnResizeStep
        this.commitColumnResize(column, this.getColumnPixelWidth(column) + signedStep)
    }

    private handleResizePointerDown(event: PointerEvent, column: IDataTableColumn<T>): void {
        event.preventDefault()
        const target = event.currentTarget as HTMLElement
        try {
            target.setPointerCapture?.(event.pointerId)
        } catch {
            // Synthetic PointerEvents without active pointerId can ignore capture.
        }
        this.activeResizeColumn = column
        this.activeResizeStartX = event.clientX
        const measured = target.closest('th')?.getBoundingClientRect().width ?? 0
        this.activeResizeStartWidth = Number.isFinite(this.columnWidths[column.key])
            ? this.columnWidths[column.key]
            : measured > 0
                ? Math.round(measured)
                : this.getColumnPixelWidth(column)
    }

    private handleResizePointerMove(event: PointerEvent, column: IDataTableColumn<T>): void {
        if (this.activeResizeColumn?.key !== column.key) return
        const isRtl = typeof getComputedStyle === 'function' &&
            getComputedStyle(this).direction === 'rtl'
        const delta = isRtl
            ? this.activeResizeStartX - event.clientX
            : event.clientX - this.activeResizeStartX
        this.commitColumnResize(column, this.activeResizeStartWidth + delta)
    }

    private handleResizePointerEnd(): void {
        this.activeResizeColumn = null
        this.activeResizeStartX = 0
        this.activeResizeStartWidth = 0
    }

    private commitColumnResize(column: IDataTableColumn<T>, nextWidth: number): void {
        const oldWidth = this.getColumnPixelWidth(column)
        const minWidth = this.parsePixelValue(column.minWidth, 80)
        const maxWidth = this.parsePixelValue(column.maxWidth, 480)
        const width = clampColumnWidth(nextWidth, minWidth, maxWidth)
        if (width === oldWidth) return

        const detail: IDataTableColumnResizeDetail = {
            key: column.key,
            oldWidth,
            width,
        }
        const event = new CustomEvent<IDataTableColumnResizeDetail>(DataTableColumnResizeEvent, {
            detail,
            bubbles: true,
            composed: true,
            cancelable: true,
        })
        if (!this.dispatchEvent(event)) return
        this.columnWidths = { ...this.columnWidths, [column.key]: width }
    }

    private handleSelectAllChange(
        e: Event,
        selectableVisibleKeys: readonly string[],
        currentlyAllSelected: boolean,
    ): void {
        const checkbox = e.target as MDCCheckbox
        const nextKeys = toggleSelectAll(selectableVisibleKeys, currentlyAllSelected)(this.selectedKeys)
        if (!this.commitSelection(nextKeys)) {
            checkbox.checked = currentlyAllSelected
        }
    }

    private handleRowCheckboxChange(key: string, disabled: boolean): void {
        const nextKeys = toggleRowSelection(this.selectionMode, key, disabled)(this.selectedKeys)
        this.commitSelection(nextKeys)
    }

    private handleRowClick(
        e: MouseEvent,
        row: T,
        key: string,
        index: number,
        disabled: boolean,
    ): void {
        const clickDetail: IMDCDataTableRowClickDetail<T> = {
            row,
            rowKey: key,
            index,
            originalEvent: e,
        }
        this.dispatchEvent(
            new CustomEvent<IMDCDataTableRowClickDetail<T>>(DataTableRowClickEvent, {
                detail: clickDetail,
                bubbles: true,
                composed: true,
            }),
        )

        if (disabled || this.selectionMode === DataTableSelectionMode.None) return
        if (!this.rowSelectable && this.selectionMode !== DataTableSelectionMode.Single) return

        const target = e.target as HTMLElement | null
        if (target?.closest('a, button, input, select, textarea, mdc-checkbox, mdc-button, mdc-icon-button')) {
            return
        }

        const nextKeys = toggleRowSelection(this.selectionMode, key, disabled)(this.selectedKeys)
        this.commitSelection(nextKeys)
    }

    private commitSelection(nextKeys: string[]): boolean {
        const keySet = new Set(nextKeys)
        const selectedRows = this.rows.filter((row, index) =>
            keySet.has(resolveRowKey(this.rowKey, index)(row)),
        )
        const detail: IMDCDataTableSelectionChangeDetail<T> = {
            selectedKeys: nextKeys,
            selectedRows,
        }
        const event = new CustomEvent<IMDCDataTableSelectionChangeDetail<T>>(DataTableSelectionChangeEvent, {
            detail,
            bubbles: true,
            composed: true,
            cancelable: true,
        })
        if (!this.dispatchEvent(event)) return false
        this.selectedKeys = nextKeys
        return true
    }

    private commitRowsMutation(
        detail: IMDCDataTableRowsChangeDetail<T>,
        syncState?: () => void,
    ): boolean {
        const event = new CustomEvent<IMDCDataTableRowsChangeDetail<T>>(DataTableRowsChangeEvent, {
            detail,
            bubbles: true,
            composed: true,
            cancelable: true,
        })
        if (!this.dispatchEvent(event)) return false
        this.rows = detail.rows
        syncState?.()
        return true
    }

    private commitColumnsMutation(
        detail: IMDCDataTableColumnsChangeDetail<T>,
        syncState?: () => void,
    ): boolean {
        const event = new CustomEvent<IMDCDataTableColumnsChangeDetail<T>>(DataTableColumnsChangeEvent, {
            detail,
            bubbles: true,
            composed: true,
            cancelable: true,
        })
        if (!this.dispatchEvent(event)) return false
        this.columns = detail.columns
        syncState?.()
        return true
    }

    private handlePaginationPageChange(e: CustomEvent<IMDCPaginationPageChangeDetail>): void {
        e.stopPropagation()
        const forwarded = new CustomEvent<IMDCPaginationPageChangeDetail>('page-change', {
            detail: e.detail,
            bubbles: true,
            composed: true,
            cancelable: true,
        })
        if (!this.dispatchEvent(forwarded)) {
            e.preventDefault()
            return
        }
        this.page = e.detail.page
    }

    private handlePaginationPageSizeChange(e: CustomEvent<IMDCPaginationPageSizeChangeDetail>): void {
        e.stopPropagation()
        const forwarded = new CustomEvent<IMDCPaginationPageSizeChangeDetail>('page-size-change', {
            detail: e.detail,
            bubbles: true,
            composed: true,
            cancelable: true,
        })
        if (!this.dispatchEvent(forwarded)) {
            e.preventDefault()
            return
        }
        this.pageSize = e.detail.pageSize
        this.page = e.detail.page
    }
}
