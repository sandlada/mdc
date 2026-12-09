# Data Table (`<mdc-data-table>`)

Material Design 3 Data Table component with single and multi-column sorting, row selection, a contextual selection bar, column visibility and resizing, virtualized large datasets, loading progress, sticky headers, filtering, expandable rows, and integrated `<mdc-pagination variant="compact">` footer.

## Usage

```html
<mdc-data-table title="Nutrition" selection-mode="multiple" paginated page-size="5"></mdc-data-table>
```

```ts
const table = document.querySelector('mdc-data-table')!
table.columns = [
    { key: 'name', label: 'Dessert', sortable: true },
    { key: 'calories', label: 'Calories', numeric: true, sortable: true },
    { key: 'fat', label: 'Fat (g)', numeric: true, sortable: true },
]
table.rows = [
    { id: '1', name: 'Frozen yogurt', calories: 159, fat: 6.0 },
    { id: '2', name: 'Ice cream sandwich', calories: 237, fat: 9.0 },
]
```

## Enterprise features

- **Multi-column sorting**: set `multi-sort`. A plain header click resets to one ascending primary sort; Shift-click adds or cycles a secondary sort. The priority-ordered state is exposed as `sortState`, while `sortBy` / `sortDirection` always mirror the primary sort.
- **Column visibility menu**: set `column-menu` to render a checkable toolbar menu. State is stored in `hiddenColumnKeys` and emitted through `column-visibility-change`; at least one column always remains visible.
- **Column resizing**: set `resizable-columns` to drag a header edge or focus it and press `ArrowLeft` / `ArrowRight`. Widths are stored in `columnWidths` and emitted through `column-resize`.
- **Row virtualization**: set `virtualized` with a positive `estimated-row-height` to render only the visible window plus `virtual-overscan` rows. Spacer rows preserve the full scroll height. Virtualization requires fixed row heights and is incompatible with `expandable` detail rows.

## Programmatic Mutation API

`<mdc-data-table>` supports immutable programmatic mutations and queries for rows, columns, and cells.

- **Targets**: rows (`DataTableRowTarget`) and columns (`DataTableColumnTarget`) can be addressed either by string key (`rowKey` / `column.key`) or 0-based source index.
- **Positions**: `insert*` and `move*` accept `DataTablePosition` (`number`, `{ before: key }`, or `{ after: key }`).
- **State Sync & Cancelation**: all mutations dispatch cancelable `rows-change`, `columns-change`, or `cell-change` events and return `boolean` (`false` if prevented or no-op). Committing updates automatically synchronizes `selectedKeys`, `expandedKeys`, `hiddenColumnKeys`, `columnWidths`, `sortState`, `sortBy`, and `sortDirection`.

```ts
// Rows
table.insertRow({ id: '3', name: 'Eclair', calories: 262, fat: 16 }, { after: '1' })
table.moveRow('3', 0)
table.updateRow('3', { calories: 280 })
table.removeRow('3')

// Columns
table.insertColumn({ key: 'protein', label: 'Protein (g)', numeric: true }, { before: 'fat' })
table.moveColumn('protein', 1)
table.updateColumn('protein', { label: 'Protein' })
table.removeColumn('protein')

// Cells
const calories = table.getCell('1', 'calories')
table.updateCell('1', 'calories', 175)
```

## Events

| Event | Detail |
| :--- | :--- |
| `sort-change` | `{ sortBy, sortDirection, oldSortBy, oldSortDirection, sortState, oldSortState }` |
| `selection-change` | `{ selectedKeys, selectedRows }` |
| `row-click` | `{ row, rowKey, index, originalEvent }` |
| `expand-change` | `{ expandedKeys, expandedRows, key, expanded }` |
| `column-visibility-change` | `{ hiddenColumnKeys, visibleColumnKeys, key, visible }` |
| `column-resize` | `{ key, oldWidth, width }` |
| `rows-change` | `{ operation, rows, oldRows, affectedKeys, fromIndex?, toIndex? }` |
| `columns-change` | `{ operation, columns, oldColumns, affectedKeys, fromIndex?, toIndex? }` |
| `cell-change` | `{ rowKey, rowIndex, columnKey, oldValue, value, oldRow, row }` |
| `page-change` / `page-size-change` | Forwarded from the compact pagination footer. |

## Slots

| Slot | Description |
| :--- | :--- |
| `header` | Leading toolbar content when no rows are selected. |
| `header-actions` | Trailing toolbar actions when no rows are selected. |
| `selection-actions` | Contextual actions shown in the selection bar when rows are selected. |
| `empty` | Custom empty-state content when `rows` is empty. |
| `footer` | Custom footer content placed before the pagination control. |
