/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import {
    DataTableColumnAlign,
    DataTableSelectionMode,
    DataTableSortDirection,
    type IDataTableColumn,
    type IDataTableSortState,
    type DataTableRowRecord,
} from '../data-table.interface'

/**
 * Resolves a stable string key for a data row.
 */
export const resolveRowKey =
    <T extends DataTableRowRecord>(
        rowKey: string | ((row: T, index: number) => string),
        index: number,
    ) =>
    (row: T): string => {
        if (typeof rowKey === 'function') {
            const key = rowKey(row, index)
            if (typeof key !== 'string' || key.length === 0) {
                throw new Error(`Invalid rowKey returned at index ${index}: expected non-empty string`)
            }
            return key
        }
        const raw = row[rowKey]
        if (raw === undefined || raw === null || raw === '') {
            return String(index)
        }
        return String(raw)
    }

/**
 * Resolves effective horizontal alignment for a column.
 */
export const resolveColumnAlign = <T extends DataTableRowRecord>(
    column: IDataTableColumn<T>,
): DataTableColumnAlign => {
    if (column.align) return column.align
    return column.numeric ? DataTableColumnAlign.End : DataTableColumnAlign.Start
}

/**
 * Computes the next sort direction when a sortable column header is activated.
 * Cycles `none -> ascending -> descending -> none` on the active column,
 * or starts at `ascending` when switching to a different column.
 */
export const nextSortDirection = (
    currentDirection: DataTableSortDirection,
    isSameColumn: boolean,
): DataTableSortDirection => {
    if (!isSameColumn) {
        return DataTableSortDirection.Ascending
    }
    if (currentDirection === DataTableSortDirection.None) {
        return DataTableSortDirection.Ascending
    }
    if (currentDirection === DataTableSortDirection.Ascending) {
        return DataTableSortDirection.Descending
    }
    return DataTableSortDirection.None
}

const compareValues = (a: unknown, b: unknown): number => {
    if (a === b) return 0
    if (a === null || a === undefined) return 1
    if (b === null || b === undefined) return -1
    if (typeof a === 'number' && typeof b === 'number') {
        return a - b
    }
    if (a instanceof Date && b instanceof Date) {
        return a.getTime() - b.getTime()
    }
    if (typeof a === 'boolean' && typeof b === 'boolean') {
        return Number(a) - Number(b)
    }
    return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' })
}

/**
 * Returns a new sorted array of rows without mutating the input array.
 */
export const sortRows =
    <T extends DataTableRowRecord>(
        sortBy: string,
        sortDirection: DataTableSortDirection,
        columns: readonly IDataTableColumn<T>[],
    ) =>
    (rows: readonly T[]): T[] => {
        if (!sortBy || sortDirection === DataTableSortDirection.None) {
            return [...rows]
        }
        const column = columns.find((col) => col.key === sortBy)
        const factor = sortDirection === DataTableSortDirection.Descending ? -1 : 1
        return [...rows].sort((a, b) => {
            if (column?.sortFn) {
                return column.sortFn(a, b, sortDirection)
            }
            return compareValues(a[sortBy], b[sortBy]) * factor
        })
    }

/**
 * Computes the next priority-ordered multi-sort state.
 *
 * A plain activation resets to one ascending column. A Shift activation adds a
 * new column or cycles an existing column through ascending → descending → none.
 */
export const toggleMultiSortState = (
    currentState: readonly IDataTableSortState[],
    key: string,
    add: boolean,
): IDataTableSortState[] => {
    if (!add) {
        if (currentState.length === 1 && currentState[0].key === key) {
            const direction = nextSortDirection(currentState[0].direction, true)
            return direction === DataTableSortDirection.None ? [] : [{ key, direction }]
        }
        return [{ key, direction: DataTableSortDirection.Ascending }]
    }

    const existing = currentState.find((sort) => sort.key === key)
    if (!existing) {
        return [...currentState, { key, direction: DataTableSortDirection.Ascending }]
    }

    const direction = nextSortDirection(existing.direction, true)
    if (direction === DataTableSortDirection.None) {
        return currentState.filter((sort) => sort.key !== key)
    }
    return currentState.map((sort) =>
        sort.key === key ? { ...sort, direction } : sort,
    )
}

/**
 * Sorts rows by a priority-ordered list of column states without mutating input.
 */
export const sortRowsByState =
    <T extends DataTableRowRecord>(
        sortState: readonly IDataTableSortState[],
        columns: readonly IDataTableColumn<T>[],
    ) =>
    (rows: readonly T[]): T[] => {
        const activeSorts = sortState.filter((sort) =>
            sort.direction !== DataTableSortDirection.None && sort.key.length > 0,
        )
        if (activeSorts.length === 0) {
            return [...rows]
        }

        return [...rows].sort((a, b) => {
            for (const sort of activeSorts) {
                const column = columns.find((col) => col.key === sort.key)
                if (column?.sortFn) {
                    const result = column.sortFn(a, b, sort.direction)
                    if (result !== 0) return result
                    continue
                }
                const factor = sort.direction === DataTableSortDirection.Descending ? -1 : 1
                const result = compareValues(a[sort.key], b[sort.key]) * factor
                if (result !== 0) return result
            }
            return 0
        })
    }

/**
 * Slices rows for a 1-based page and positive pageSize.
 */
export const paginateRows =
    (page: number, pageSize: number) =>
    <T>(rows: readonly T[]): T[] => {
        if (!Number.isInteger(page) || page < 1) {
            throw new Error(`Invalid page "${page}": expected integer >= 1`)
        }
        if (!Number.isInteger(pageSize) || pageSize < 1) {
            throw new Error(`Invalid pageSize "${pageSize}": expected integer >= 1`)
        }
        const start = (page - 1) * pageSize
        return rows.slice(start, start + pageSize)
    }

export interface IDataTableVirtualGeometry {
    scrollTop: number
    viewportHeight: number
    rowCount: number
    rowHeight: number
    overscan: number
}

/**
 * Computes an exclusive-end virtual row window with symmetric overscan.
 */
export const calculateVirtualRange = ({
    scrollTop,
    viewportHeight,
    rowCount,
    rowHeight,
    overscan,
}: IDataTableVirtualGeometry): { start: number; end: number } => {
    const values = [scrollTop, viewportHeight, rowCount, overscan]
    if (!values.every((value) => Number.isFinite(value) && value >= 0)) {
        throw new Error('Virtual table geometry requires non-negative finite values')
    }
    if (!Number.isFinite(rowHeight) || rowHeight <= 0) {
        throw new Error('Virtual table row height must be a positive finite number')
    }

    if (rowCount === 0) {
        return { start: 0, end: 0 }
    }

    const firstRow = Math.min(Math.floor(scrollTop / rowHeight), rowCount - 1)
    const visibleRowCount = Math.ceil(viewportHeight / rowHeight)
    const start = Math.max(0, firstRow - Math.floor(overscan))
    const end = Math.min(rowCount, firstRow + visibleRowCount + Math.ceil(overscan))
    return {
        start,
        end: Math.max(start, end),
    }
}

/**
 * Parses a CSS pixel width and clamps it to the supplied bounds.
 */
export const clampColumnWidth = (
    width: number,
    minWidth = 80,
    maxWidth = 480,
): number => {
    if (!Number.isFinite(width)) {
        throw new Error('Column width must be a finite number')
    }
    if (!Number.isFinite(minWidth) || minWidth <= 0) {
        throw new Error('Column minimum width must be a positive finite number')
    }
    if (!Number.isFinite(maxWidth) || maxWidth < minWidth) {
        throw new Error('Column maximum width must be at least the minimum width')
    }
    return Math.min(maxWidth, Math.max(minWidth, Math.round(width)))
}

/**
 * Toggles a column key in the hidden-column state.
 */
export const toggleHiddenColumnKey =
    (key: string) =>
    (hiddenColumnKeys: readonly string[]): string[] => {
        return hiddenColumnKeys.includes(key)
            ? hiddenColumnKeys.filter((hiddenKey) => hiddenKey !== key)
            : [...hiddenColumnKeys, key]
    }

/**
 * Toggles selection for a single row key according to selectionMode.
 */
export const toggleRowSelection =
    (selectionMode: DataTableSelectionMode, key: string, disabled = false) =>
    (selectedKeys: readonly string[]): string[] => {
        if (disabled || selectionMode === DataTableSelectionMode.None) {
            return [...selectedKeys]
        }
        if (selectionMode === DataTableSelectionMode.Single) {
            return selectedKeys.includes(key) ? [] : [key]
        }
        return selectedKeys.includes(key)
            ? selectedKeys.filter((k) => k !== key)
            : [...selectedKeys, key]
    }

/**
 * Computes header select-all checkbox checked & indeterminate state
 * against the currently selectable visible row keys.
 */
export const computeSelectAllState = (
    selectableVisibleKeys: readonly string[],
    selectedKeys: readonly string[],
): { allSelected: boolean; indeterminate: boolean } => {
    if (selectableVisibleKeys.length === 0) {
        return { allSelected: false, indeterminate: false }
    }
    const selectedSet = new Set(selectedKeys)
    let matched = 0
    for (const key of selectableVisibleKeys) {
        if (selectedSet.has(key)) matched++
    }
    return {
        allSelected: matched === selectableVisibleKeys.length,
        indeterminate: matched > 0 && matched < selectableVisibleKeys.length,
    }
}

/**
 * Toggles selection for all `selectableVisibleKeys` while preserving selections
 * on other pages.
 */
export const toggleSelectAll =
    (selectableVisibleKeys: readonly string[], allSelected: boolean) =>
    (selectedKeys: readonly string[]): string[] => {
        const visibleSet = new Set(selectableVisibleKeys)
        if (allSelected) {
            return selectedKeys.filter((key) => !visibleSet.has(key))
        }
        const next = new Set(selectedKeys)
        for (const key of selectableVisibleKeys) {
            next.add(key)
        }
        return [...next]
    }

/**
 * Filters rows by `filterText` across visible columns (or custom `filterFn`).
 */
export const filterRows =
    <T extends DataTableRowRecord>(
        filterText: string,
        columns: readonly IDataTableColumn<T>[],
        customFilterFn?: ((row: T, filterText: string, columns: readonly IDataTableColumn<T>[]) => boolean) | null,
    ) =>
    (rows: readonly T[]): T[] => {
        const query = filterText.trim()
        if (!query) return [...rows]
        if (customFilterFn) {
            return rows.filter((row) => customFilterFn(row, query, columns))
        }
        const normalized = query.toLowerCase()
        const searchableColumns = columns.filter((col) => !col.hidden)
        return rows.filter((row, index) =>
            searchableColumns.some((col) => {
                const raw = row[col.key]
                const text = col.format ? col.format(raw, row, index) : raw
                if (text === null || text === undefined) return false
                return String(text).toLowerCase().includes(normalized)
            }),
        )
    }

/**
 * Toggles a row key in `expandedKeys`, or forces an explicit `forceExpanded` state.
 */
export const toggleExpandedKey =
    (key: string, forceExpanded?: boolean) =>
    (expandedKeys: readonly string[]): string[] => {
        const currentlyExpanded = expandedKeys.includes(key)
        const targetExpanded = forceExpanded ?? !currentlyExpanded
        if (targetExpanded === currentlyExpanded) {
            return [...expandedKeys]
        }
        if (targetExpanded) {
            return [...expandedKeys, key]
        }
        return expandedKeys.filter((k) => k !== key)
    }
