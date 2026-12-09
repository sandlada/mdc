// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { destroyLiveAnnouncer } from '../../utils/aria'
import { GlobalMDCContextProvider } from '../../utils/context-provider'
import { fixture, oneEvent } from '../../utils/testing/fixture'
import './index'
import type { MDCDataTable } from './data-table'
import type {
    IDataTableColumn,
    IMDCDataTableCellChangeDetail,
    IMDCDataTableColumnsChangeDetail,
    IMDCDataTableExpandChangeDetail,
    IMDCDataTableRowsChangeDetail,
    IMDCDataTableSelectionChangeDetail,
    IMDCDataTableSortChangeDetail,
} from './data-table.interface'

interface Dessert {
    id: string
    name: string
    calories: number
    fat: number
}

const Columns: IDataTableColumn<Dessert>[] = [
    { key: 'name', label: 'Dessert', sortable: true },
    { key: 'calories', label: 'Calories', numeric: true, sortable: true },
    { key: 'fat', label: 'Fat (g)', numeric: true, sortable: true, format: (v) => Number(v).toFixed(1) },
]

const Rows: Dessert[] = [
    { id: '1', name: 'Frozen yogurt', calories: 159, fat: 6 },
    { id: '2', name: 'Ice cream sandwich', calories: 237, fat: 9 },
    { id: '3', name: 'Eclair', calories: 262, fat: 16 },
    { id: '4', name: 'Cupcake', calories: 305, fat: 3.7 },
]

const ResizableColumns: IDataTableColumn<Dessert>[] = [
    { key: 'name', label: 'Dessert', width: '120px', minWidth: '80px', maxWidth: '240px' },
    { key: 'calories', label: 'Calories', numeric: true, width: '140px', minWidth: '96px' },
    { key: 'fat', label: 'Fat (g)', numeric: true, width: '100px' },
]

const VirtualRows: Dessert[] = Array.from({ length: 100 }, (_, index) => ({
    id: String(index),
    name: `Item ${index}`,
    calories: index,
    fat: index % 20,
}))

describe('mdc-data-table (DOM)', () => {
    afterEach(() => {
        GlobalMDCContextProvider.reset()
        destroyLiveAnnouncer()
    })

    it('renders headers, formatted cells, and numeric alignment classes', async () => {
        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table title="Nutrition" .columns=${Columns} .rows=${Rows}></mdc-data-table>
        `)

        const title = el.shadowRoot?.querySelector('.toolbar-title')
        expect(title?.textContent?.trim()).toBe('Nutrition')

        const headers = Array.from(el.shadowRoot?.querySelectorAll('thead th') ?? [])
        expect(headers).toHaveLength(3)
        expect(headers[0].classList.contains('align-start')).toBe(true)
        expect(headers[1].classList.contains('align-end')).toBe(true)
        expect(headers[1].classList.contains('is-numeric')).toBe(true)

        const firstRowCells = Array.from(el.shadowRoot?.querySelectorAll('tbody tr:first-child td') ?? [])
        expect(firstRowCells[0].textContent?.trim()).toBe('Frozen yogurt')
        expect(firstRowCells[1].textContent?.trim()).toBe('159')
        expect(firstRowCells[2].textContent?.trim()).toBe('6.0')
    })

    it('sorts rows on sortable header click and cycles direction', async () => {
        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table .columns=${Columns} .rows=${Rows}></mdc-data-table>
        `)

        const sortBtn = el.shadowRoot?.querySelector('thead th:nth-child(2) .sort-button') as HTMLButtonElement
        const eventPromise = oneEvent<CustomEvent<IMDCDataTableSortChangeDetail>>(el, 'sort-change')
        sortBtn.click()
        const event = await eventPromise
        await el.updateComplete

        expect(event.detail.sortBy).toBe('calories')
        expect(event.detail.sortDirection).toBe('ascending')
        const firstCell = el.shadowRoot?.querySelector('tbody tr:first-child td:first-child')
        expect(firstCell?.textContent?.trim()).toBe('Frozen yogurt')

        sortBtn.click()
        await el.updateComplete
        expect(el.sortDirection).toBe('descending')
        const updatedFirstCell = el.shadowRoot?.querySelector('tbody tr:first-child td:first-child')
        expect(updatedFirstCell?.textContent?.trim()).toBe('Cupcake')
    })

    it('supports multiple selection, select-all checkbox, contextual selection bar, and clearSelection()', async () => {
        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table
                selection-mode="multiple"
                row-selectable
                .columns=${Columns}
                .rows=${Rows}
            ></mdc-data-table>
        `)

        const firstRow = el.shadowRoot?.querySelector('tbody tr:first-child') as HTMLTableRowElement
        const selPromise = oneEvent<CustomEvent<IMDCDataTableSelectionChangeDetail<Dessert>>>(el, 'selection-change')
        firstRow.click()
        const selEvent = await selPromise
        await el.updateComplete

        expect(selEvent.detail.selectedKeys).toEqual(['1'])
        expect(el.shadowRoot?.querySelector('.selection-count')?.textContent?.trim()).toBe('1 selected')

        const headerCheckbox = el.shadowRoot?.querySelector('thead .checkbox-cell mdc-checkbox') as HTMLElement & {
            checked: boolean
            indeterminate: boolean
        }
        expect(headerCheckbox.indeterminate).toBe(true)

        el.selectAll()
        await el.updateComplete
        expect(el.selectedKeys).toEqual(['1', '2', '3', '4'])
        expect(headerCheckbox.checked).toBe(true)
        expect(headerCheckbox.indeterminate).toBe(false)

        el.clearSelection()
        await el.updateComplete
        expect(el.selectedKeys).toEqual([])
    })

    it('renders compact pagination footer and slices rows by page', async () => {
        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table
                paginated
                page="1"
                page-size="2"
                .columns=${Columns}
                .rows=${Rows}
            ></mdc-data-table>
        `)

        let renderedRows = el.shadowRoot?.querySelectorAll('tbody tr')
        expect(renderedRows).toHaveLength(2)

        const pagination = el.shadowRoot?.querySelector('mdc-pagination') as HTMLElement & { next(): void }
        expect(pagination).not.toBeNull()

        pagination.next()
        await el.updateComplete

        expect(el.page).toBe(2)
        renderedRows = el.shadowRoot?.querySelectorAll('tbody tr')
        expect(renderedRows).toHaveLength(2)
        expect(renderedRows?.[0].querySelector('td')?.textContent?.trim()).toBe('Eclair')
    })

    it('renders loading bar and empty state when rows are empty', async () => {
        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table
                loading
                empty-text="Nothing here"
                .columns=${Columns}
                .rows=${[]}
            ></mdc-data-table>
        `)

        expect(el.shadowRoot?.querySelector('mdc-progress-indicator.loading-bar')).not.toBeNull()
        const emptyCell = el.shadowRoot?.querySelector('.empty-cell')
        expect(emptyCell?.textContent?.trim()).toBe('Nothing here')
    })

    it('supports expandable rows, renderExpandedRow, and expand-change event', async () => {
        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table
                expandable
                .columns=${Columns}
                .rows=${Rows}
                .renderExpandedRow=${(row: Dessert) => html`<div class="detail">${row.name} details</div>`}
            ></mdc-data-table>
        `)

        const expandBtn = el.shadowRoot?.querySelector('tbody tr:first-child .expand-button') as HTMLElement
        const eventPromise = oneEvent<CustomEvent<IMDCDataTableExpandChangeDetail<Dessert>>>(el, 'expand-change')
        expandBtn.click()
        const event = await eventPromise
        await el.updateComplete

        expect(event.detail.key).toBe('1')
        expect(event.detail.expanded).toBe(true)
        expect(el.expandedKeys).toEqual(['1'])
        expect(el.shadowRoot?.querySelector('tr.expanded-row .detail')?.textContent?.trim()).toBe('Frozen yogurt details')

        el.collapseRow('1')
        await el.updateComplete
        expect(el.expandedKeys).toEqual([])
        expect(el.shadowRoot?.querySelector('tr.expanded-row')).toBeNull()
    })

    it('supports Shift-click multi-column sorting and reports sortState', async () => {
        const multiRows: Dessert[] = [
            { id: '1', name: 'A', calories: 200, fat: 9 },
            { id: '2', name: 'B', calories: 200, fat: 3 },
            { id: '3', name: 'C', calories: 100, fat: 12 },
        ]
        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table multi-sort .columns=${Columns} .rows=${multiRows}></mdc-data-table>
        `)

        const caloriesButton = el.shadowRoot?.querySelector('thead th:nth-child(2) .sort-button') as HTMLButtonElement
        caloriesButton.click()
        await el.updateComplete
        expect(el.sortState).toEqual([{ key: 'calories', direction: 'ascending' }])

        const fatButton = el.shadowRoot?.querySelector('thead th:nth-child(3) .sort-button') as HTMLButtonElement
        const eventPromise = oneEvent<CustomEvent>(el, 'sort-change')
        fatButton.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }))
        const event = await eventPromise
        await el.updateComplete

        expect(event.detail.sortState).toEqual([
            { key: 'calories', direction: 'ascending' },
            { key: 'fat', direction: 'ascending' },
        ])
        const names = Array.from(el.shadowRoot?.querySelectorAll('tbody tr td:first-child') ?? [])
            .map((cell) => cell.textContent?.trim())
        expect(names).toEqual(['C', 'B', 'A'])
    })

    it('renders a column visibility menu and toggles hiddenColumnKeys', async () => {
        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table
                column-menu
                title="Columns"
                .columns=${Columns}
                .rows=${Rows}
                .hiddenColumnKeys=${['fat']}
            ></mdc-data-table>
        `)
        await el.updateComplete

        expect(el.shadowRoot?.querySelectorAll('thead th')).toHaveLength(2)
        const menuItem = el.shadowRoot?.querySelector('.column-menu mdc-menu-item[value="fat"]') as HTMLElement
        expect(menuItem?.hasAttribute('checkable')).toBe(true)

        const eventPromise = oneEvent<CustomEvent>(el, 'column-visibility-change')
        menuItem.click()
        const event = await eventPromise
        await el.updateComplete

        expect(event.detail.hiddenColumnKeys).toEqual([])
        expect(el.hiddenColumnKeys).toEqual([])
        expect(el.shadowRoot?.querySelectorAll('thead th')).toHaveLength(3)
    })

    it('resizes columns with the keyboard and dispatches column-resize', async () => {
        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table
                resizable-columns
                .columns=${ResizableColumns}
                .rows=${Rows}
            ></mdc-data-table>
        `)
        await el.updateComplete

        const handle = el.shadowRoot?.querySelector('thead th:nth-child(1) .resize-handle') as HTMLElement
        const col = el.shadowRoot?.querySelector('col[data-key="name"]') as HTMLElement
        expect(col.style.width).toBe('120px')

        const eventPromise = oneEvent<CustomEvent>(el, 'column-resize')
        handle.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'ArrowRight',
            bubbles: true,
            cancelable: true,
        }))
        const event = await eventPromise
        await el.updateComplete

        expect(event.detail.width).toBe(136)
        expect(col.style.width).toBe('136px')

        handle.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'ArrowLeft',
            bubbles: true,
            cancelable: true,
        }))
        await el.updateComplete
        expect(col.style.width).toBe('120px')
    })

    it('keeps primary sort properties synchronized with programmatic sortState', async () => {
        const multiRows: Dessert[] = [
            { id: '1', name: 'A', calories: 200, fat: 9 },
            { id: '2', name: 'B', calories: 200, fat: 3 },
            { id: '3', name: 'C', calories: 100, fat: 12 },
        ]
        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table .columns=${Columns} .rows=${multiRows}></mdc-data-table>
        `)

        el.sortState = [
            { key: 'calories', direction: 'ascending' },
            { key: 'fat', direction: 'ascending' },
        ]
        await el.updateComplete

        expect(el.sortBy).toBe('calories')
        expect(el.sortDirection).toBe('ascending')
        const names = Array.from(el.shadowRoot?.querySelectorAll('tbody tr td:first-child') ?? [])
            .map((cell) => cell.textContent?.trim())
        expect(names).toEqual(['C', 'B', 'A'])
    })

    it('rejects virtualization combined with expandable detail rows', async () => {
        await expect(fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table
                virtualized
                expandable
                .columns=${Columns}
                .rows=${Rows}
            ></mdc-data-table>
        `)).rejects.toThrow('virtualized data tables do not support expandable detail rows')
    })

    it('virtualizes a fixed-height row window during scroll', async () => {
        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table
                virtualized
                estimated-row-height="40"
                max-height="320px"
                .columns=${Columns}
                .rows=${VirtualRows}
            ></mdc-data-table>
        `)
        await el.updateComplete

        const scrollArea = el.shadowRoot?.querySelector('.scroll-area') as HTMLElement
        let scrollTop = 0
        Object.defineProperty(scrollArea, 'scrollTop', {
            get: () => scrollTop,
            configurable: true,
        })
        Object.defineProperty(scrollArea, 'clientHeight', {
            get: () => 320,
            configurable: true,
        })

        const initialRows = el.shadowRoot?.querySelectorAll('tbody tr:not(.virtual-spacer)')
        expect(initialRows).toHaveLength(12)
        expect(el.shadowRoot?.querySelector('table')?.getAttribute('aria-rowcount')).toBe('101')

        scrollTop = 2000
        scrollArea.dispatchEvent(new Event('scroll'))
        await el.updateComplete

        const renderedRows = el.shadowRoot?.querySelectorAll('tbody tr:not(.virtual-spacer)')
        expect(renderedRows).toHaveLength(16)
        expect(renderedRows?.[0].querySelector('td')?.textContent?.trim()).toBe('Item 46')
        expect(el.shadowRoot?.querySelectorAll('tr.virtual-spacer')).toHaveLength(2)
    })

    it('filters rows by filterText, hides hidden columns, and supports getSelectedRows()', async () => {
        const colsWithHidden: IDataTableColumn<Dessert>[] = [
            ...Columns,
            { key: 'id', label: 'ID', hidden: true, sticky: 'end' },
        ]
        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table
                selection-mode="single"
                filter-text="cup"
                .columns=${colsWithHidden}
                .rows=${Rows}
                .selectedKeys=${['4']}
            ></mdc-data-table>
        `)

        expect(el.shadowRoot?.querySelectorAll('thead th')).toHaveLength(3)
        const renderedRows = el.shadowRoot?.querySelectorAll('tbody tr')
        expect(renderedRows).toHaveLength(1)
        expect(renderedRows?.[0].querySelector('td')?.textContent?.trim()).toBe('Cupcake')
        expect(el.getSelectedRows().map((r) => r.name)).toEqual(['Cupcake'])
    })

    it('synchronizes resized th width, omits declaratively hidden columns from column-menu, and hides empty footer', async () => {
        const cols: IDataTableColumn<Dessert>[] = [
            ...ResizableColumns,
            { key: 'id', label: 'Hidden ID', hidden: true },
        ]
        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table
                column-menu
                resizable-columns
                .columns=${cols}
                .rows=${Rows}
            ></mdc-data-table>
        `)
        await el.updateComplete

        const footer = el.shadowRoot?.querySelector('.footer') as HTMLElement
        expect(footer.hasAttribute('hidden')).toBe(true)

        const menuItems = Array.from(el.shadowRoot?.querySelectorAll('.column-menu mdc-menu-item') ?? [])
        expect(menuItems.map((item) => item.getAttribute('value'))).toEqual(['name', 'calories', 'fat'])

        const handle = el.shadowRoot?.querySelector('thead th:nth-child(1) .resize-handle') as HTMLElement
        handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
        await el.updateComplete

        const th = el.shadowRoot?.querySelector('thead th:nth-child(1)') as HTMLElement
        const col = el.shadowRoot?.querySelector('col[data-key="name"]') as HTMLElement
        expect(col.style.width).toBe('136px')
        expect(th.style.width).toBe('136px')
    })

    it('announces sort changes, filter result counts, and page changes via LiveAnnouncer with i18n overrides', async () => {
        GlobalMDCContextProvider.attach({
            locale: 'zh-CN',
            messages: {
                dataTable: {
                    sortAscending: '按 {label} 升序排列',
                    sortDescending: '按 {label} 降序排列',
                    sortCleared: '已清除排序',
                    filterResults: '共 {count} 条结果',
                    noResults: '无匹配结果',
                    pageChanged: '第 {page} 页，共 {total} 页',
                },
            },
        })

        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table paginated page-size="2" .columns=${Columns} .rows=${Rows}></mdc-data-table>
        `)
        await el.updateComplete

        const getLiveText = () => document.body.querySelector('[aria-live="polite"]')?.textContent ?? ''

        const sortBtn = el.shadowRoot!.querySelector('thead th:nth-child(1) .sort-button') as HTMLButtonElement
        sortBtn.click()
        await el.updateComplete
        expect(getLiveText()).toBe('按 Dessert 升序排列')

        sortBtn.click()
        await el.updateComplete
        expect(getLiveText()).toBe('按 Dessert 降序排列')

        sortBtn.click()
        await el.updateComplete
        expect(getLiveText()).toBe('已清除排序')

        el.filterText = 'ice'
        await el.updateComplete
        expect(getLiveText()).toBe('共 1 条结果')

        el.filterText = 'nonexistent'
        await el.updateComplete
        expect(getLiveText()).toBe('无匹配结果')

        el.filterText = ''
        await el.updateComplete
        expect(getLiveText()).toBe('共 4 条结果')

        el.page = 2
        await el.updateComplete
        expect(getLiveText()).toBe('第 2 页，共 2 页')
    })

    it('inserts, updates, moves, and removes rows programmatically and syncs selection/expansion state', async () => {
        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table
                selection-mode="multiple"
                expandable
                .columns=${Columns}
                .rows=${Rows}
                .selectedKeys=${['1', '2']}
                .expandedKeys=${['2']}
            ></mdc-data-table>
        `)
        await el.updateComplete

        expect(el.getRow('2')?.name).toBe('Ice cream sandwich')
        expect(el.getRowIndex('2')).toBe(1)

        const insertPromise = oneEvent<CustomEvent<IMDCDataTableRowsChangeDetail<Dessert>>>(el, 'rows-change')
        expect(el.insertRow({ id: '5', name: 'Donut', calories: 452, fat: 25 }, { before: '2' })).toBe(true)
        const insertEvent = await insertPromise
        await el.updateComplete

        expect(insertEvent.detail.operation).toBe('insert')
        expect(insertEvent.detail.affectedKeys).toEqual(['5'])
        expect(insertEvent.detail.toIndex).toBe(1)
        const bodyNamesAfterInsert = Array.from(el.shadowRoot!.querySelectorAll('tbody tr:not(.expanded-row) td:nth-child(3)')).map((td) => td.textContent?.trim())
        expect(bodyNamesAfterInsert).toEqual(['Frozen yogurt', 'Donut', 'Ice cream sandwich', 'Eclair', 'Cupcake'])

        expect(el.moveRow('5', 0)).toBe(true)
        await el.updateComplete
        expect(el.rows[0].id).toBe('5')

        expect(el.updateRow('2', { id: '20', name: 'Gelato' })).toBe(true)
        await el.updateComplete
        expect(el.selectedKeys).toEqual(['1', '20'])
        expect(el.expandedKeys).toEqual(['20'])
        expect(el.getRow('20')?.name).toBe('Gelato')

        expect(el.removeRows(['1', '20'])).toBe(true)
        await el.updateComplete
        expect(el.selectedKeys).toEqual([])
        expect(el.expandedKeys).toEqual([])
        expect(el.getRow('1')).toBeUndefined()
    })

    it('inserts, updates, moves, and removes columns programmatically and cleans up column state', async () => {
        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table
                resizable-columns
                sort-by="calories"
                sort-direction="ascending"
                .columns=${Columns}
                .rows=${Rows}
                .hiddenColumnKeys=${['fat']}
                .columnWidths=${{ calories: 180, name: 140 }}
            ></mdc-data-table>
        `)
        await el.updateComplete

        expect(el.getColumn('calories')?.label).toBe('Calories')
        expect(el.getColumnIndex('fat')).toBe(2)

        const colInsertPromise = oneEvent<CustomEvent<IMDCDataTableColumnsChangeDetail<Dessert>>>(el, 'columns-change')
        expect(el.insertColumn({ key: 'carbs' as keyof Dessert, label: 'Carbs', numeric: true }, { after: 'name' })).toBe(true)
        const colInsertEvent = await colInsertPromise
        await el.updateComplete
        expect(colInsertEvent.detail.operation).toBe('insert')
        expect(el.columns.map((c) => c.key)).toEqual(['name', 'carbs', 'calories', 'fat'])

        expect(el.updateColumn('carbs', { label: 'Carbs (g)' })).toBe(true)
        await el.updateComplete
        expect(el.getColumn('carbs')?.label).toBe('Carbs (g)')

        expect(el.moveColumn('carbs', 0)).toBe(true)
        await el.updateComplete
        expect(el.columns[0].key).toBe('carbs')

        expect(el.removeColumn('calories')).toBe(true)
        await el.updateComplete
        expect(el.sortBy).toBe('')
        expect(el.sortDirection).toBe('none')
        expect(el.sortState).toEqual([])
        expect(el.columnWidths).toEqual({ name: 140 })

        expect(el.removeColumn('fat')).toBe(true)
        await el.updateComplete
        expect(el.hiddenColumnKeys).toEqual([])

        const headerLabels = Array.from(el.shadowRoot!.querySelectorAll('thead th')).map((th) => th.textContent?.trim())
        expect(headerLabels).toEqual(['Carbs (g)', 'Dessert'])
    })

    it('reads and updates individual cells with cancelable cell-change event', async () => {
        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table .columns=${Columns} .rows=${Rows}></mdc-data-table>
        `)
        await el.updateComplete

        expect(el.getCell('2', 'calories')).toBe(237)
        expect(el.getCell('missing', 'calories')).toBeUndefined()

        const cellPromise = oneEvent<CustomEvent<IMDCDataTableCellChangeDetail<Dessert>>>(el, 'cell-change')
        expect(el.updateCell('2', 'calories', 999)).toBe(true)
        const cellEvent = await cellPromise
        await el.updateComplete

        expect(cellEvent.detail.rowKey).toBe('2')
        expect(cellEvent.detail.columnKey).toBe('calories')
        expect(cellEvent.detail.oldValue).toBe(237)
        expect(cellEvent.detail.value).toBe(999)
        expect(el.getCell('2', 'calories')).toBe(999)

        const secondRowCaloriesCell = el.shadowRoot!.querySelector('tbody tr:nth-child(2) td:nth-child(2)')
        expect(secondRowCaloriesCell?.textContent?.trim()).toBe('999')

        expect(el.updateCell('2', 'calories', 999)).toBe(false)
    })

    it('aborts mutations when rows-change, columns-change, or cell-change is prevented', async () => {
        const el = await fixture<MDCDataTable<Dessert>>(html`
            <mdc-data-table .columns=${Columns} .rows=${Rows}></mdc-data-table>
        `)
        await el.updateComplete

        el.addEventListener('rows-change', (e) => e.preventDefault(), { once: true })
        expect(el.removeRow('1')).toBe(false)
        expect(el.rows).toHaveLength(4)

        el.addEventListener('columns-change', (e) => e.preventDefault(), { once: true })
        expect(el.removeColumn('fat')).toBe(false)
        expect(el.columns).toHaveLength(3)

        el.addEventListener('cell-change', (e) => e.preventDefault(), { once: true })
        expect(el.updateCell('1', 'calories', 500)).toBe(false)
        expect(el.getCell('1', 'calories')).toBe(159)
    })
})
