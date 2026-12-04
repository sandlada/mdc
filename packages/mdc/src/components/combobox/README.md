# Combobox (`<mdc-combobox>`)

Material Design 3 Combobox (`mdc-combobox`) combining an editable `<input role="combobox">` inside `mdc-field` chrome with a floating `role="listbox"` menu positioned via `@floating-ui/dom`.

## Usage

```html
<mdc-combobox label="Fruit" clearable>
    <mdc-select-option value="apple">Apple</mdc-select-option>
    <mdc-select-option value="banana">Banana</mdc-select-option>
    <mdc-select-option value="cherry">Cherry</mdc-select-option>
</mdc-combobox>

<mdc-combobox variant="outlined" label="Tags" multiple free-solo clearable>
    <mdc-select-option value="design">Design</mdc-select-option>
    <mdc-select-option value="tokens">Tokens</mdc-select-option>
    <mdc-select-option value="a11y">Accessibility</mdc-select-option>
</mdc-combobox>
```

## Features

- **Filtering**: Built-in client-side substring filtering on `label` and `value`, or `manual-filter` + `loading` for async remote data sources (`query-change` event).
- **Multi-selection (`multiple`)**: Renders removable `<mdc-chip>` tags with `Backspace` last-tag removal and multi-entry `FormData` submission.
- **Free-solo (`free-solo`)**: Accepts arbitrary user-entered values via typing or `Enter`.
- **Clearable (`clearable`)**: Renders a localized clear `mdc-icon-button` and emits `clear`, `input`, and `change`.
- **Keyboard & Accessibility**: `ArrowUp`/`ArrowDown`/`Home`/`End`/`Enter`/`Escape`/`Backspace`/`Tab` navigation, `aria-activedescendant`, `LocaleController` i18n, `--md-sys-density-scale`, shadow `part` / `exportparts`, and WCAG 2.2+ media queries.
