/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type {
    DataTableColumnTarget,
    DataTablePosition,
    DataTableRowRecord,
    DataTableRowTarget,
    IDataTableColumn,
    IDataTableSortState,
} from '../data-table.interface'
import { resolveRowKey } from './data-table-utils'

export type DataTableRowKeyResolver<T extends DataTableRowRecord> =
    string | ((row: T, index: number) => string)

export interface IDataTableRowsMutationResult<T extends DataTableRowRecord> {
    rows: T[]
    affectedKeys: string[]
    fromIndex?: number
    toIndex?: number
}

export interface IDataTableRowUpdateResult<T extends DataTableRowRecord> {
    rows: T[]
    index: number
    oldKey: string
    newKey: string
    oldRow: T
    row: T
}

export interface IDataTableRowMoveResult<T extends DataTableRowRecord> {
    rows: T[]
    fromIndex: number
    toIndex: number
    key: string
    moved: boolean
}

export interface IDataTableColumnsMutationResult<T extends DataTableRowRecord> {
    columns: IDataTableColumn<T>[]
    affectedKeys: string[]
    fromIndex?: number
    toIndex?: number
}

export interface IDataTableColumnUpdateResult<T extends DataTableRowRecord> {
    columns: IDataTableColumn<T>[]
    index: number
    key: string
}

export interface IDataTableColumnMoveResult<T extends DataTableRowRecord> {
    columns: IDataTableColumn<T>[]
    fromIndex: number
    toIndex: number
    key: string
    moved: boolean
}

export interface IDataTableCellUpdateResult<T extends DataTableRowRecord> {
    changed: boolean
    rows: T[]
    rowIndex: number
    rowKey: string
    newRowKey: string
    columnKey: string
    oldValue: unknown
    value: unknown
    oldRow: T
    row: T
}

const getExplicitRowKey = <T extends DataTableRowRecord>(
    rowKey: DataTableRowKeyResolver<T>,
    row: T,
    index: number,
): string | null => {
    if (typeof rowKey === 'function') {
        return resolveRowKey(rowKey, index)(row)
    }
    const raw = row[rowKey]
    if (raw === undefined || raw === null || raw === '') {
        return null
    }
    return String(raw)
}

const assertValidKeyTarget = (key: string, entity: 'row' | 'column'): void => {
    if (typeof key !== 'string' || key.length === 0) {
        throw new Error(`Invalid ${entity} key "${key}": expected non-empty string`)
    }
}

const assertPositionTargetObject = (
    position: { before?: unknown; after?: unknown },
    entity: 'row' | 'column',
): { kind: 'before' | 'after'; key: string } => {
    const hasBefore = position.before !== undefined
    const hasAfter = position.after !== undefined
    if (hasBefore === hasAfter) {
        throw new Error(`Invalid ${entity} position: specify exactly one of "before" or "after"`)
    }
    if (hasBefore) {
        assertValidKeyTarget(position.before as string, entity)
        return { kind: 'before', key: position.before as string }
    }
    assertValidKeyTarget(position.after as string, entity)
    return { kind: 'after', key: position.after as string }
}

const resolveExistingIndex = (
    target: string | number,
    length: number,
    findByKey: (key: string) => number,
    entity: 'row' | 'column',
): number => {
    if (typeof target === 'number') {
        if (!Number.isInteger(target) || target < 0 || target >= length) {
            throw new Error(`Invalid ${entity} index ${target}: expected integer in [0, ${Math.max(0, length - 1)}]`)
        }
        return target
    }
    assertValidKeyTarget(target, entity)
    const index = findByKey(target)
    if (index === -1) {
        throw new Error(`Target ${entity} "${target}" not found`)
    }
    return index
}

const resolveInsertIndex = (
    position: DataTablePosition | undefined,
    length: number,
    findByKey: (key: string) => number,
    entity: 'row' | 'column',
): number => {
    if (position === undefined) {
        return length
    }
    if (typeof position === 'number') {
        if (!Number.isInteger(position) || position < 0 || position > length) {
            throw new Error(`Invalid ${entity} insert index ${position}: expected integer in [0, ${length}]`)
        }
        return position
    }
    if (typeof position !== 'object' || position === null) {
        throw new Error(`Invalid ${entity} position: expected index or { before | after }`)
    }
    const ref = assertPositionTargetObject(position, entity)
    const refIndex = findByKey(ref.key)
    if (refIndex === -1) {
        throw new Error(`Reference ${entity} "${ref.key}" not found`)
    }
    return ref.kind === 'before' ? refIndex : refIndex + 1
}

const resolveMoveIndex = <Item>(
    fromIndex: number,
    to: DataTablePosition,
    items: readonly Item[],
    getKey: (item: Item, index: number) => string,
    entity: 'row' | 'column',
): number => {
    if (typeof to === 'number') {
        if (!Number.isInteger(to) || to < 0 || to >= items.length) {
            throw new Error(`Invalid ${entity} move index ${to}: expected integer in [0, ${Math.max(0, items.length - 1)}]`)
        }
        return to
    }
    if (typeof to !== 'object' || to === null) {
        throw new Error(`Invalid ${entity} position: expected index or { before | after }`)
    }
    const ref = assertPositionTargetObject(to, entity)
    const originalRefIndex = items.findIndex((item, index) => getKey(item, index) === ref.key)
    if (originalRefIndex === -1) {
        throw new Error(`Reference ${entity} "${ref.key}" not found`)
    }
    if (originalRefIndex === fromIndex) {
        return fromIndex
    }
    const remaining = items.filter((_, index) => index !== fromIndex)
    const remainingRefIndex = remaining.findIndex((item, index) => {
        const originalIndex = index >= fromIndex ? index + 1 : index
        return getKey(item, originalIndex) === ref.key
    })
    return ref.kind === 'before' ? remainingRefIndex : remainingRefIndex + 1
}

/**
 * Finds the 0-based index of a row by key or index, returning `-1` when not found or out of range.
 */
export const findRowIndex =
    <T extends DataTableRowRecord>(
        target: DataTableRowTarget,
        rowKey: DataTableRowKeyResolver<T>,
    ) =>
    (rows: readonly T[]): number => {
        if (typeof target === 'number') {
            return Number.isInteger(target) && target >= 0 && target < rows.length ? target : -1
        }
        if (typeof target !== 'string' || target.length === 0) {
            return -1
        }
        return rows.findIndex((row, index) => resolveRowKey(rowKey, index)(row) === target)
    }

/**
 * Finds the 0-based index of a column by key or index, returning `-1` when not found or out of range.
 */
export const findColumnIndex =
    <T extends DataTableRowRecord>(target: DataTableColumnTarget) =>
    (columns: readonly IDataTableColumn<T>[]): number => {
        if (typeof target === 'number') {
            return Number.isInteger(target) && target >= 0 && target < columns.length ? target : -1
        }
        if (typeof target !== 'string' || target.length === 0) {
            return -1
        }
        return columns.findIndex((column) => column.key === target)
    }

/**
 * Inserts one or more rows at `position` (defaults to end) without mutating `rows`.
 */
export const insertRowsAt =
    <T extends DataTableRowRecord>(
        newRows: readonly T[],
        position: DataTablePosition | undefined,
        rowKey: DataTableRowKeyResolver<T>,
    ) =>
    (rows: readonly T[]): IDataTableRowsMutationResult<T> => {
        const insertIndex = resolveInsertIndex(
            position,
            rows.length,
            (key) => rows.findIndex((row, index) => resolveRowKey(rowKey, index)(row) === key),
            'row',
        )

        if (newRows.length === 0) {
            return {
                rows: [...rows],
                affectedKeys: [],
                toIndex: insertIndex,
            }
        }

        const existingExplicitKeys = new Set<string>()
        rows.forEach((row, index) => {
            const explicitKey = getExplicitRowKey(rowKey, row, index)
            if (explicitKey !== null) {
                existingExplicitKeys.add(explicitKey)
            }
        })

        const insertedExplicitKeys = new Set<string>()
        const affectedKeys: string[] = []
        newRows.forEach((row, offset) => {
            const targetIndex = insertIndex + offset
            const explicitKey = getExplicitRowKey(rowKey, row, targetIndex)
            if (explicitKey !== null) {
                if (existingExplicitKeys.has(explicitKey) || insertedExplicitKeys.has(explicitKey)) {
                    throw new Error(`Duplicate row key "${explicitKey}"`)
                }
                insertedExplicitKeys.add(explicitKey)
            }
            affectedKeys.push(resolveRowKey(rowKey, targetIndex)(row))
        })

        const nextRows = [
            ...rows.slice(0, insertIndex),
            ...newRows,
            ...rows.slice(insertIndex),
        ]

        return {
            rows: nextRows,
            affectedKeys,
            toIndex: insertIndex,
        }
    }

/**
 * Removes rows matching `targets` without mutating `rows`.
 */
export const removeRowsByTargets =
    <T extends DataTableRowRecord>(
        targets: readonly DataTableRowTarget[],
        rowKey: DataTableRowKeyResolver<T>,
    ) =>
    (rows: readonly T[]): IDataTableRowsMutationResult<T> => {
        if (targets.length === 0) {
            return { rows: [...rows], affectedKeys: [] }
        }

        const indexSet = new Set<number>()
        const affectedKeys: string[] = []
        let firstRemovedIndex: number | undefined

        for (const target of targets) {
            const index = resolveExistingIndex(
                target,
                rows.length,
                (key) => rows.findIndex((row, idx) => resolveRowKey(rowKey, idx)(row) === key),
                'row',
            )
            if (!indexSet.has(index)) {
                indexSet.add(index)
                affectedKeys.push(resolveRowKey(rowKey, index)(rows[index]))
                if (firstRemovedIndex === undefined || index < firstRemovedIndex) {
                    firstRemovedIndex = index
                }
            }
        }

        return {
            rows: rows.filter((_, index) => !indexSet.has(index)),
            affectedKeys,
            fromIndex: firstRemovedIndex,
        }
    }

/**
 * Updates a single row immutably via a partial patch object or updater function.
 */
export const updateRowByTarget =
    <T extends DataTableRowRecord>(
        target: DataTableRowTarget,
        patch: Partial<T> | ((row: T, index: number) => T),
        rowKey: DataTableRowKeyResolver<T>,
    ) =>
    (rows: readonly T[]): IDataTableRowUpdateResult<T> => {
        const index = resolveExistingIndex(
            target,
            rows.length,
            (key) => rows.findIndex((row, idx) => resolveRowKey(rowKey, idx)(row) === key),
            'row',
        )
        const oldRow = rows[index]
        const oldKey = resolveRowKey(rowKey, index)(oldRow)
        const nextRow = typeof patch === 'function'
            ? patch(oldRow, index)
            : { ...oldRow, ...patch }

        const explicitNewKey = getExplicitRowKey(rowKey, nextRow, index)
        if (explicitNewKey !== null) {
            const duplicate = rows.some((row, idx) =>
                idx !== index && getExplicitRowKey(rowKey, row, idx) === explicitNewKey,
            )
            if (duplicate) {
                throw new Error(`Duplicate row key "${explicitNewKey}"`)
            }
        }

        const newKey = resolveRowKey(rowKey, index)(nextRow)
        const nextRows = rows.map((row, idx) => (idx === index ? nextRow : row))

        return {
            rows: nextRows,
            index,
            oldKey,
            newKey,
            oldRow,
            row: nextRow,
        }
    }

/**
 * Moves a single row from `from` to `to` without mutating `rows`.
 */
export const moveRowByTarget =
    <T extends DataTableRowRecord>(
        from: DataTableRowTarget,
        to: DataTablePosition,
        rowKey: DataTableRowKeyResolver<T>,
    ) =>
    (rows: readonly T[]): IDataTableRowMoveResult<T> => {
        const getKey = (row: T, index: number): string => resolveRowKey(rowKey, index)(row)
        const fromIndex = resolveExistingIndex(
            from,
            rows.length,
            (key) => rows.findIndex((row, idx) => getKey(row, idx) === key),
            'row',
        )
        const toIndex = resolveMoveIndex(fromIndex, to, rows, getKey, 'row')
        const key = getKey(rows[fromIndex], fromIndex)

        if (fromIndex === toIndex) {
            return {
                rows: [...rows],
                fromIndex,
                toIndex,
                key,
                moved: false,
            }
        }

        const nextRows = [...rows]
        const [movedItem] = nextRows.splice(fromIndex, 1)
        nextRows.splice(toIndex, 0, movedItem)

        return {
            rows: nextRows,
            fromIndex,
            toIndex,
            key,
            moved: true,
        }
    }

/**
 * Inserts a column at `position` (defaults to end) without mutating `columns`.
 */
export const insertColumnAt =
    <T extends DataTableRowRecord>(
        column: IDataTableColumn<T>,
        position?: DataTablePosition,
    ) =>
    (columns: readonly IDataTableColumn<T>[]): IDataTableColumnsMutationResult<T> => {
        assertValidKeyTarget(column.key, 'column')
        if (columns.some((existing) => existing.key === column.key)) {
            throw new Error(`Duplicate column key "${column.key}"`)
        }

        const insertIndex = resolveInsertIndex(
            position,
            columns.length,
            (key) => columns.findIndex((col) => col.key === key),
            'column',
        )

        return {
            columns: [
                ...columns.slice(0, insertIndex),
                column,
                ...columns.slice(insertIndex),
            ],
            affectedKeys: [column.key],
            toIndex: insertIndex,
        }
    }

/**
 * Removes a column matching `target` without mutating `columns`.
 */
export const removeColumnByTarget =
    <T extends DataTableRowRecord>(target: DataTableColumnTarget) =>
    (columns: readonly IDataTableColumn<T>[]): IDataTableColumnsMutationResult<T> => {
        const fromIndex = resolveExistingIndex(
            target,
            columns.length,
            (key) => columns.findIndex((col) => col.key === key),
            'column',
        )
        const removedKey = columns[fromIndex].key

        return {
            columns: columns.filter((_, index) => index !== fromIndex),
            affectedKeys: [removedKey],
            fromIndex,
        }
    }

/**
 * Updates a column definition immutably without changing `column.key`.
 */
export const updateColumnByTarget =
    <T extends DataTableRowRecord>(
        target: DataTableColumnTarget,
        patch:
            | Partial<Omit<IDataTableColumn<T>, 'key'>>
            | ((column: IDataTableColumn<T>, index: number) => IDataTableColumn<T>),
    ) =>
    (columns: readonly IDataTableColumn<T>[]): IDataTableColumnUpdateResult<T> => {
        const index = resolveExistingIndex(
            target,
            columns.length,
            (key) => columns.findIndex((col) => col.key === key),
            'column',
        )
        const oldColumn = columns[index]
        const nextColumn = typeof patch === 'function'
            ? patch(oldColumn, index)
            : { ...oldColumn, ...patch }

        if (nextColumn.key !== oldColumn.key) {
            throw new Error(`Cannot change column key from "${oldColumn.key}" to "${nextColumn.key}"`)
        }

        return {
            columns: columns.map((col, idx) => (idx === index ? nextColumn : col)),
            index,
            key: oldColumn.key,
        }
    }

/**
 * Moves a column from `from` to `to` without mutating `columns`.
 */
export const moveColumnByTarget =
    <T extends DataTableRowRecord>(
        from: DataTableColumnTarget,
        to: DataTablePosition,
    ) =>
    (columns: readonly IDataTableColumn<T>[]): IDataTableColumnMoveResult<T> => {
        const getKey = (col: IDataTableColumn<T>): string => col.key
        const fromIndex = resolveExistingIndex(
            from,
            columns.length,
            (key) => columns.findIndex((col) => col.key === key),
            'column',
        )
        const toIndex = resolveMoveIndex(fromIndex, to, columns, getKey, 'column')
        const key = columns[fromIndex].key

        if (fromIndex === toIndex) {
            return {
                columns: [...columns],
                fromIndex,
                toIndex,
                key,
                moved: false,
            }
        }

        const nextColumns = [...columns]
        const [movedColumn] = nextColumns.splice(fromIndex, 1)
        nextColumns.splice(toIndex, 0, movedColumn)

        return {
            columns: nextColumns,
            fromIndex,
            toIndex,
            key,
            moved: true,
        }
    }

/**
 * Updates a single cell value immutably without mutating `rows` or the target row object.
 */
export const updateCellByTarget =
    <T extends DataTableRowRecord>(
        rowTarget: DataTableRowTarget,
        columnTarget: DataTableColumnTarget,
        value: unknown,
        columns: readonly IDataTableColumn<T>[],
        rowKey: DataTableRowKeyResolver<T>,
    ) =>
    (rows: readonly T[]): IDataTableCellUpdateResult<T> => {
        const rowIndex = resolveExistingIndex(
            rowTarget,
            rows.length,
            (key) => rows.findIndex((row, idx) => resolveRowKey(rowKey, idx)(row) === key),
            'row',
        )
        const columnIndex = resolveExistingIndex(
            columnTarget,
            columns.length,
            (key) => columns.findIndex((col) => col.key === key),
            'column',
        )
        const columnKey = columns[columnIndex].key
        const oldRow = rows[rowIndex]
        const oldValue = oldRow[columnKey]
        const oldKey = resolveRowKey(rowKey, rowIndex)(oldRow)

        if (Object.is(oldValue, value)) {
            return {
                changed: false,
                rows: [...rows],
                rowIndex,
                rowKey: oldKey,
                newRowKey: oldKey,
                columnKey,
                oldValue,
                value,
                oldRow,
                row: oldRow,
            }
        }

        const nextRow = { ...oldRow, [columnKey]: value } as T
        const explicitNewKey = getExplicitRowKey(rowKey, nextRow, rowIndex)
        if (explicitNewKey !== null) {
            const duplicate = rows.some((row, idx) =>
                idx !== rowIndex && getExplicitRowKey(rowKey, row, idx) === explicitNewKey,
            )
            if (duplicate) {
                throw new Error(`Duplicate row key "${explicitNewKey}"`)
            }
        }

        const newRowKey = resolveRowKey(rowKey, rowIndex)(nextRow)
        const nextRows = rows.map((row, idx) => (idx === rowIndex ? nextRow : row))

        return {
            changed: true,
            rows: nextRows,
            rowIndex,
            rowKey: oldKey,
            newRowKey,
            columnKey,
            oldValue,
            value,
            oldRow,
            row: nextRow,
        }
    }

/**
 * Removes any keys present in `removedKeys` without mutating the source array.
 */
export const pruneKeys =
    (removedKeys: readonly string[]) =>
    (keys: readonly string[]): string[] => {
        if (removedKeys.length === 0 || keys.length === 0) {
            return [...keys]
        }
        const removedSet = new Set(removedKeys)
        return keys.filter((key) => !removedSet.has(key))
    }

/**
 * Replaces `oldKey` with `newKey` in a key list while preserving order and deduplicating.
 */
export const replaceKey =
    (oldKey: string, newKey: string) =>
    (keys: readonly string[]): string[] => {
        if (oldKey === newKey || !keys.includes(oldKey)) {
            return [...keys]
        }
        const next: string[] = []
        const seen = new Set<string>()
        for (const key of keys) {
            const mapped = key === oldKey ? newKey : key
            if (!seen.has(mapped)) {
                seen.add(mapped)
                next.push(mapped)
            }
        }
        return next
    }

/**
 * Removes `removedKey` from `columnWidths` without mutating the source record.
 */
export const pruneColumnWidth =
    (removedKey: string) =>
    (columnWidths: Readonly<Record<string, number>>): Record<string, number> => {
        if (!Object.hasOwn(columnWidths, removedKey)) {
            return { ...columnWidths }
        }
        const next: Record<string, number> = {}
        for (const [key, width] of Object.entries(columnWidths)) {
            if (key !== removedKey) {
                next[key] = width
            }
        }
        return next
    }

/**
 * Removes `removedKey` from `sortState` without mutating the source array.
 */
export const pruneColumnSortState =
    (removedKey: string) =>
    (sortState: readonly IDataTableSortState[]): IDataTableSortState[] => {
        return sortState.filter((sort) => sort.key !== removedKey)
    }
