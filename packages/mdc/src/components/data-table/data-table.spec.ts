/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import { DataTableStyles } from './data-table.style'
import {
    DataTableColumnAlign,
    DataTableSelectionMode,
    DataTableSortDirection,
    type IDataTableColumn,
} from './data-table.interface'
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
} from './internal/data-table-mutations'
import {
    calculateVirtualRange,
    computeSelectAllState,
    filterRows,
    nextSortDirection,
    paginateRows,
    resolveColumnAlign,
    resolveRowKey,
    sortRows,
    sortRowsByState,
    toggleExpandedKey,
    toggleMultiSortState,
    toggleRowSelection,
    toggleSelectAll,
} from './internal/data-table-utils'

describe('data-table pure functions', () => {
    describe('resolveRowKey', () => {
        it('resolves string property key and falls back to index string', () => {
            expect(resolveRowKey('id', 0)({ id: 42 })).toBe('42')
            expect(resolveRowKey('id', 3)({ name: 'Missing' })).toBe('3')
        })

        it('uses custom callback and throws on empty key', () => {
            expect(resolveRowKey((row) => `k-${row.code}`, 0)({ code: 'A' })).toBe('k-A')
            expect(() => resolveRowKey(() => '', 1)({ code: 'B' })).toThrow()
        })
    })

    describe('resolveColumnAlign', () => {
        it('defaults numeric columns to end and others to start unless align is specified', () => {
            expect(resolveColumnAlign({ key: 'name', label: 'Name' })).toBe(DataTableColumnAlign.Start)
            expect(resolveColumnAlign({ key: 'count', label: 'Count', numeric: true })).toBe(DataTableColumnAlign.End)
            expect(resolveColumnAlign({ key: 'count', label: 'Count', numeric: true, align: 'center' })).toBe(DataTableColumnAlign.Center)
        })
    })

    describe('nextSortDirection', () => {
        it('cycles none -> ascending -> descending -> none on same column', () => {
            expect(nextSortDirection('none', true)).toBe(DataTableSortDirection.Ascending)
            expect(nextSortDirection('ascending', true)).toBe(DataTableSortDirection.Descending)
            expect(nextSortDirection('descending', true)).toBe(DataTableSortDirection.None)
        })

        it('resets to ascending when switching columns', () => {
            expect(nextSortDirection('descending', false)).toBe(DataTableSortDirection.Ascending)
        })
    })

    describe('sortRows', () => {
        const columns: IDataTableColumn<{ id: string; name: string; calories: number }>[] = [
            { key: 'name', label: 'Name', sortable: true },
            { key: 'calories', label: 'Calories', numeric: true, sortable: true },
        ]
        const rows = [
            { id: '1', name: 'Eclair', calories: 262 },
            { id: '2', name: 'Cupcake', calories: 305 },
            { id: '3', name: 'Frozen yogurt', calories: 159 },
        ]

        it('sorts numerically and alphabetically without mutating source', () => {
            const asc = sortRows('calories', 'ascending', columns)(rows)
            expect(asc.map((r) => r.id)).toEqual(['3', '1', '2'])
            expect(rows.map((r) => r.id)).toEqual(['1', '2', '3'])

            const desc = sortRows('name', 'descending', columns)(rows)
            expect(desc.map((r) => r.name)).toEqual(['Frozen yogurt', 'Eclair', 'Cupcake'])
        })

        it('supports custom sortFn on column', () => {
            const customCols: IDataTableColumn<{ id: string; priority: number }>[] = [
                {
                    key: 'priority',
                    label: 'Priority',
                    sortFn: (a, b) => a.priority - b.priority,
                },
            ]
            const result = sortRows('priority', 'ascending', customCols)([
                { id: 'a', priority: 3 },
                { id: 'b', priority: 1 },
            ])
            expect(result.map((r) => r.id)).toEqual(['b', 'a'])
        })
    })

    describe('paginateRows', () => {
        it('slices rows for valid page and pageSize', () => {
            const items = [1, 2, 3, 4, 5]
            expect(paginateRows(1, 2)(items)).toEqual([1, 2])
            expect(paginateRows(3, 2)(items)).toEqual([5])
        })

        it('throws on invalid page or pageSize', () => {
            expect(() => paginateRows(0, 10)([1])).toThrow()
            expect(() => paginateRows(1, 0)([1])).toThrow()
        })
    })

    describe('selection helpers', () => {
        it('toggles single and multiple selections', () => {
            expect(toggleRowSelection(DataTableSelectionMode.None, '1')([])).toEqual([])
            expect(toggleRowSelection(DataTableSelectionMode.Single, '1')(['2'])).toEqual(['1'])
            expect(toggleRowSelection(DataTableSelectionMode.Single, '1')(['1'])).toEqual([])
            expect(toggleRowSelection(DataTableSelectionMode.Multiple, '2')(['1'])).toEqual(['1', '2'])
            expect(toggleRowSelection(DataTableSelectionMode.Multiple, '1')(['1', '2'])).toEqual(['2'])
            expect(toggleRowSelection(DataTableSelectionMode.Multiple, '1', true)(['2'])).toEqual(['2'])
        })

        it('computes select-all state and toggles visible keys while preserving other pages', () => {
            expect(computeSelectAllState(['1', '2'], ['1', '99'])).toEqual({
                allSelected: false,
                indeterminate: true,
            })
            expect(computeSelectAllState(['1', '2'], ['1', '2', '99'])).toEqual({
                allSelected: true,
                indeterminate: false,
            })

            expect(toggleSelectAll(['1', '2'], false)(['1', '99'])).toEqual(['1', '99', '2'])
            expect(toggleSelectAll(['1', '2'], true)(['1', '2', '99'])).toEqual(['99'])
        })
    })

    describe('multi-column sorting', () => {
        const multiColumns: IDataTableColumn<{ id: string; calories: number; fat: number }>[] = [
            { key: 'calories', label: 'Calories', sortable: true },
            { key: 'fat', label: 'Fat', sortable: true },
        ]
        const multiRows = [
            { id: 'a', calories: 100, fat: 9 },
            { id: 'b', calories: 100, fat: 3 },
            { id: 'c', calories: 80, fat: 12 },
        ]

        it('toggles a column into, through, and out of the multi-sort state', () => {
            expect(toggleMultiSortState([], 'calories', false)).toEqual([
                { key: 'calories', direction: DataTableSortDirection.Ascending },
            ])
            expect(toggleMultiSortState(
                [{ key: 'calories', direction: DataTableSortDirection.Ascending }],
                'fat',
                true,
            )).toEqual([
                { key: 'calories', direction: DataTableSortDirection.Ascending },
                { key: 'fat', direction: DataTableSortDirection.Ascending },
            ])
            expect(toggleMultiSortState(
                [{ key: 'calories', direction: DataTableSortDirection.Ascending }],
                'calories',
                true,
            )).toEqual([
                { key: 'calories', direction: DataTableSortDirection.Descending },
            ])
            expect(toggleMultiSortState(
                [{ key: 'calories', direction: DataTableSortDirection.Descending }],
                'calories',
                true,
            )).toEqual([])

            // Plain click on the sole sorted column cycles ascending -> descending -> none
            expect(toggleMultiSortState(
                [{ key: 'calories', direction: DataTableSortDirection.Ascending }],
                'calories',
                false,
            )).toEqual([
                { key: 'calories', direction: DataTableSortDirection.Descending },
            ])
            expect(toggleMultiSortState(
                [{ key: 'calories', direction: DataTableSortDirection.Descending }],
                'calories',
                false,
            )).toEqual([])

            // Plain click resets when multiple columns are sorted
            expect(toggleMultiSortState(
                [
                    { key: 'calories', direction: DataTableSortDirection.Ascending },
                    { key: 'fat', direction: DataTableSortDirection.Ascending },
                ],
                'calories',
                false,
            )).toEqual([
                { key: 'calories', direction: DataTableSortDirection.Ascending },
            ])
        })

        it('sorts by priority across multiple columns', () => {
            const result = sortRowsByState([
                { key: 'calories', direction: DataTableSortDirection.Ascending },
                { key: 'fat', direction: DataTableSortDirection.Ascending },
            ], multiColumns)(multiRows)

            expect(result.map((row) => row.id)).toEqual(['c', 'b', 'a'])
        })
    })

    describe('calculateVirtualRange', () => {
        it('returns a clamped overscanned row window', () => {
            expect(calculateVirtualRange({
                scrollTop    : 2000,
                viewportHeight: 320,
                rowCount     : 100,
                rowHeight    : 40,
                overscan     : 4,
            })).toEqual({ start: 46, end: 62 })
        })

        it('clamps partial windows at the start and end', () => {
            expect(calculateVirtualRange({
                scrollTop    : 0,
                viewportHeight: 40,
                rowCount     : 3,
                rowHeight    : 40,
                overscan     : 4,
            })).toEqual({ start: 0, end: 3 })
            expect(calculateVirtualRange({
                scrollTop    : 1000,
                viewportHeight: 40,
                rowCount     : 3,
                rowHeight    : 40,
                overscan     : 4,
            })).toEqual({ start: 0, end: 3 })
        })

        it('throws on invalid geometry', () => {
            expect(() => calculateVirtualRange({
                scrollTop    : -1,
                viewportHeight: 320,
                rowCount     : 10,
                rowHeight    : 40,
                overscan     : 4,
            })).toThrow('Virtual table geometry requires non-negative finite values')
            expect(() => calculateVirtualRange({
                scrollTop    : 0,
                viewportHeight: 320,
                rowCount     : 10,
                rowHeight    : 0,
                overscan     : 4,
            })).toThrow('Virtual table row height must be a positive finite number')
        })
    })

    describe('filterRows & toggleExpandedKey', () => {
        const columns: IDataTableColumn<{ id: string; name: string; secret?: string }>[] = [
            { key: 'name', label: 'Name' },
            { key: 'secret', label: 'Secret', hidden: true },
        ]
        const rows = [
            { id: '1', name: 'Frozen yogurt', secret: 'alpha' },
            { id: '2', name: 'Cupcake', secret: 'beta' },
        ]

        it('filters case-insensitively across visible columns and ignores hidden columns', () => {
            expect(filterRows('yogurt', columns)(rows).map((r) => r.id)).toEqual(['1'])
            expect(filterRows('alpha', columns)(rows)).toEqual([])
            expect(filterRows('', columns)(rows)).toHaveLength(2)
        })

        it('toggles and forces expanded row keys', () => {
            expect(toggleExpandedKey('1')([])).toEqual(['1'])
            expect(toggleExpandedKey('1')(['1', '2'])).toEqual(['2'])
            expect(toggleExpandedKey('1', true)(['1'])).toEqual(['1'])
            expect(toggleExpandedKey('1', false)(['1', '2'])).toEqual(['2'])
        })
    })

    describe('DataTableStyles regressions', () => {
        it('positions thead th relatively for resize handles and hides empty footer', () => {
            const css = DataTableStyles.map((s) => s.cssText).join('\n')
            expect(css).toContain('thead th {\n            position: relative;')
            expect(css).toContain('.footer[hidden]')
            const reducedBlock = css.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\}\s*\}/)?.[0] ?? ''
            expect(reducedBlock).toContain('.resize-handle::after')
        })
    })

    describe('data-table mutations', () => {
        interface Item {
            id: string
            name: string
            calories: number
            [key: string]: unknown
        }

        const baseColumns: IDataTableColumn<Item>[] = [
            { key: 'name', label: 'Name', sortable: true },
            { key: 'calories', label: 'Calories', numeric: true, sortable: true },
            { key: 'fat', label: 'Fat' },
        ]

        const baseRows: Item[] = [
            { id: '1', name: 'Frozen yogurt', calories: 159 },
            { id: '2', name: 'Ice cream', calories: 237 },
            { id: '3', name: 'Eclair', calories: 262 },
        ]

        it('finds row and column indices by key or index and returns -1 for invalid targets', () => {
            expect(findRowIndex<Item>('2', 'id')(baseRows)).toBe(1)
            expect(findRowIndex<Item>(0, 'id')(baseRows)).toBe(0)
            expect(findRowIndex<Item>('missing', 'id')(baseRows)).toBe(-1)
            expect(findRowIndex<Item>(99, 'id')(baseRows)).toBe(-1)
            expect(findRowIndex<Item>(-1, 'id')(baseRows)).toBe(-1)
            expect(findRowIndex<Item>('constructor', 'id')(baseRows)).toBe(-1)

            expect(findColumnIndex<Item>('calories')(baseColumns)).toBe(1)
            expect(findColumnIndex<Item>(2)(baseColumns)).toBe(2)
            expect(findColumnIndex<Item>('toString')(baseColumns)).toBe(-1)
            expect(findColumnIndex<Item>(1.5)(baseColumns)).toBe(-1)
        })

        it('inserts rows at end, index, before, and after without mutating source', () => {
            const appended = insertRowsAt<Item>(
                [{ id: '4', name: 'Cupcake', calories: 305 }],
                undefined,
                'id',
            )(baseRows)
            expect(appended.rows.map((r) => r.id)).toEqual(['1', '2', '3', '4'])
            expect(appended.toIndex).toBe(3)
            expect(appended.affectedKeys).toEqual(['4'])
            expect(baseRows).toHaveLength(3)

            const before = insertRowsAt<Item>(
                [{ id: '4', name: 'Cupcake', calories: 305 }],
                { before: '2' },
                'id',
            )(baseRows)
            expect(before.rows.map((r) => r.id)).toEqual(['1', '4', '2', '3'])
            expect(before.toIndex).toBe(1)

            const after = insertRowsAt<Item>(
                [{ id: '4', name: 'Cupcake', calories: 305 }],
                { after: '2' },
                'id',
            )(baseRows)
            expect(after.rows.map((r) => r.id)).toEqual(['1', '2', '4', '3'])
            expect(after.toIndex).toBe(2)

            const empty = insertRowsAt<Item>([], 0, 'id')(baseRows)
            expect(empty.rows).toEqual(baseRows)
            expect(empty.affectedKeys).toEqual([])
        })

        it('removes single, multiple, and deduplicated rows by key and index', () => {
            const removed = removeRowsByTargets<Item>(['2', 0, '2'], 'id')(baseRows)
            expect(removed.rows.map((r) => r.id)).toEqual(['3'])
            expect(removed.affectedKeys).toEqual(['2', '1'])
            expect(removed.fromIndex).toBe(0)
            expect(baseRows).toHaveLength(3)

            const empty = removeRowsByTargets<Item>([], 'id')(baseRows)
            expect(empty.rows).toEqual(baseRows)
            expect(empty.affectedKeys).toEqual([])
        })

        it('updates a row immutably via patch or updater and reports key changes', () => {
            const patched = updateRowByTarget<Item>('2', { calories: 250 }, 'id')(baseRows)
            expect(patched.rows[1]).toEqual({ id: '2', name: 'Ice cream', calories: 250 })
            expect(patched.rows[1]).not.toBe(baseRows[1])
            expect(baseRows[1].calories).toBe(237)
            expect(patched.oldKey).toBe('2')
            expect(patched.newKey).toBe('2')

            const keyChanged = updateRowByTarget<Item>(
                0,
                (row) => ({ ...row, id: '10', name: `${row.name}!` }),
                'id',
            )(baseRows)
            expect(keyChanged.oldKey).toBe('1')
            expect(keyChanged.newKey).toBe('10')
            expect(keyChanged.rows[0].name).toBe('Frozen yogurt!')
        })

        it('moves rows forward, backward, and treats self-move as no-op', () => {
            const forward = moveRowByTarget<Item>('1', { before: '3' }, 'id')(baseRows)
            expect(forward.moved).toBe(true)
            expect(forward.fromIndex).toBe(0)
            expect(forward.toIndex).toBe(1)
            expect(forward.rows.map((r) => r.id)).toEqual(['2', '1', '3'])

            const backward = moveRowByTarget<Item>('3', { before: '1' }, 'id')(baseRows)
            expect(backward.moved).toBe(true)
            expect(backward.fromIndex).toBe(2)
            expect(backward.toIndex).toBe(0)
            expect(backward.rows.map((r) => r.id)).toEqual(['3', '1', '2'])

            const afterEnd = moveRowByTarget<Item>(0, { after: '3' }, 'id')(baseRows)
            expect(afterEnd.rows.map((r) => r.id)).toEqual(['2', '3', '1'])

            const selfMove = moveRowByTarget<Item>('2', { after: '2' }, 'id')(baseRows)
            expect(selfMove.moved).toBe(false)
            expect(selfMove.rows.map((r) => r.id)).toEqual(['1', '2', '3'])
        })

        it('inserts, removes, updates, and moves columns immutably', () => {
            const inserted = insertColumnAt<Item>(
                { key: 'protein', label: 'Protein' },
                { after: 'name' },
            )(baseColumns)
            expect(inserted.columns.map((c) => c.key)).toEqual(['name', 'protein', 'calories', 'fat'])
            expect(inserted.toIndex).toBe(1)

            const removed = removeColumnByTarget<Item>('calories')(baseColumns)
            expect(removed.columns.map((c) => c.key)).toEqual(['name', 'fat'])
            expect(removed.affectedKeys).toEqual(['calories'])
            expect(removed.fromIndex).toBe(1)

            const updated = updateColumnByTarget<Item>(0, { label: 'Dessert' })(baseColumns)
            expect(updated.columns[0].label).toBe('Dessert')
            expect(baseColumns[0].label).toBe('Name')

            const moved = moveColumnByTarget<Item>('fat', 0)(baseColumns)
            expect(moved.moved).toBe(true)
            expect(moved.columns.map((c) => c.key)).toEqual(['fat', 'name', 'calories'])
        })

        it('updates a single cell immutably and handles Object.is no-op', () => {
            const updated = updateCellByTarget<Item>('2', 'calories', 999, baseColumns, 'id')(baseRows)
            expect(updated.changed).toBe(true)
            expect(updated.oldValue).toBe(237)
            expect(updated.value).toBe(999)
            expect(updated.rows[1].calories).toBe(999)
            expect(baseRows[1].calories).toBe(237)

            const noop = updateCellByTarget<Item>('2', 'calories', 237, baseColumns, 'id')(baseRows)
            expect(noop.changed).toBe(false)

            const nanRows: Item[] = [{ id: '1', name: 'A', calories: Number.NaN }]
            const nanNoop = updateCellByTarget<Item>('1', 'calories', Number.NaN, baseColumns, 'id')(nanRows)
            expect(nanNoop.changed).toBe(false)
        })

        it.each([
            ['missing row key', () => removeRowsByTargets<Item>(['missing'], 'id')(baseRows), 'Target row "missing" not found'],
            ['prototype key', () => removeRowsByTargets<Item>(['constructor'], 'id')(baseRows), 'Target row "constructor" not found'],
            ['negative row index', () => removeRowsByTargets<Item>([-1], 'id')(baseRows), 'Invalid row index'],
            ['out-of-bounds row index', () => removeRowsByTargets<Item>([3], 'id')(baseRows), 'Invalid row index'],
            ['duplicate row key on insert', () => insertRowsAt<Item>([{ id: '1', name: 'Dup', calories: 1 }], undefined, 'id')(baseRows), 'Duplicate row key "1"'],
            ['duplicate row key in batch', () => insertRowsAt<Item>([{ id: '9', name: 'A', calories: 1 }, { id: '9', name: 'B', calories: 2 }], undefined, 'id')(baseRows), 'Duplicate row key "9"'],
            ['duplicate row key on update', () => updateRowByTarget<Item>('1', { id: '2' }, 'id')(baseRows), 'Duplicate row key "2"'],
            ['invalid insert index', () => insertRowsAt<Item>([{ id: '4', name: 'D', calories: 1 }], 4, 'id')(baseRows), 'Invalid row insert index'],
            ['conflicting position keys', () => insertRowsAt<Item>([{ id: '4', name: 'D', calories: 1 }], { before: '1', after: '2' } as never, 'id')(baseRows), 'specify exactly one of "before" or "after"'],
            ['empty column key on insert', () => insertColumnAt<Item>({ key: '', label: 'Empty' })(baseColumns), 'Invalid column key'],
            ['duplicate column key on insert', () => insertColumnAt<Item>({ key: 'name', label: 'Dup' })(baseColumns), 'Duplicate column key "name"'],
            ['missing column on remove', () => removeColumnByTarget<Item>('toString')(baseColumns), 'Target column "toString" not found'],
            ['changing column key on update', () => updateColumnByTarget<Item>('name', (col) => ({ ...col, key: 'other' }))(baseColumns), 'Cannot change column key'],
            ['invalid move index', () => moveColumnByTarget<Item>('name', 3)(baseColumns), 'Invalid column move index'],
        ])('throws fail-fast error for %s', (_label, fn, expectedMessage) => {
            expect(fn).toThrow(expectedMessage)
        })

        it('synchronizes auxiliary state helpers immutably', () => {
            expect(pruneKeys(['2', '4'])(['1', '2', '3'])).toEqual(['1', '3'])
            expect(replaceKey('2', '20')(['1', '2', '3'])).toEqual(['1', '20', '3'])
            expect(replaceKey('2', '1')(['1', '2', '3'])).toEqual(['1', '3'])
            expect(pruneColumnWidth('calories')({ name: 120, calories: 100 })).toEqual({ name: 120 })
            expect(pruneColumnSortState('calories')([
                { key: 'calories', direction: DataTableSortDirection.Ascending },
                { key: 'name', direction: DataTableSortDirection.Descending },
            ])).toEqual([{ key: 'name', direction: DataTableSortDirection.Descending }])
        })
    })
})
