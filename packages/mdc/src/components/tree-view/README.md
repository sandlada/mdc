# Tree View (`<mdc-tree-view>`, `<mdc-tree-item>`)

Material Design 3 WAI-ARIA tree view with nested `mdc-tree-item` elements, expand / collapse state, single and multiple selection, keyboard navigation, lazy loading, and filtering.

## Usage

```html
<mdc-tree-view selection-mode="multiple" .selectedKeys=${['inbox']}>
    <mdc-tree-item value="inbox" label="Inbox" expanded>
        <mdc-tree-item value="today" label="Today"></mdc-tree-item>
        <mdc-tree-item value="archived" label="Archived"></mdc-tree-item>
    </mdc-tree-item>
    <mdc-tree-item value="sent" label="Sent"></mdc-tree-item>
</mdc-tree-view>
```

## Features

- WAI-ARIA `tree` / `treeitem` / `group` semantics
- Computed `aria-level`, `aria-posinset`, and `aria-setsize`
- `none`, `single`, and `multiple` selection modes
- Optional `selection-required` guard
- Roving focus with `ArrowUp` / `ArrowDown` / `Home` / `End`, `*` to expand all sibling nodes, and printable-character typeahead
- `ArrowRight` expands or enters the first child; `ArrowLeft` collapses or focuses the parent (mirrored in RTL)
- Cancelable `tree-item-expand` request for lazy loading, followed by `expand-change`
- `filter-text` keeps matching items, their ancestors, and their descendants visible
- Disabled and loading item states

## API

### `mdc-tree-view`

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `selection-mode` | `'none' \| 'single' \| 'multiple'` | `'none'` | Selection behavior. |
| `selection-required` | `boolean` | `false` | Prevents clearing the final selection. |
| `selectedKeys` | `string[]` | `[]` | Selected item keys. |
| `filter-text` | `string` | `''` | Case-insensitive label/key filter. |
| `filter-fn` | `((label, key) => boolean) \| null` | `null` | Custom filter predicate. |
| `disabled` | `boolean` | `false` | Disables pointer interaction for the whole tree. |

### `mdc-tree-item`

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `string` | document index | Unique item key. |
| `label` | `string` | `''` | Accessible and visible label. |
| `expanded` | `boolean` | `false` | Whether nested children are visible. |
| `selected` | `boolean` | `false` | Managed by the tree view. |
| `disabled` | `boolean` | `false` | Disables the item. |
| `loading` | `boolean` | `false` | Shows a loading indicator and blocks expansion. |

## Events

- `selection-change`: `{ selectedKeys, selectedItems }`
- `expand-change`: `{ key, expanded }`
- `tree-item-expand`: cancelable lazy-load request emitted by an item before expansion

## Shadow Parts

Tree view: `tree`
Tree item: `row`, `expand-icon`, `spacer`, `label`, `children`
