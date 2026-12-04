# Select (`mdc-select`, `mdc-select-option`, & `mdc-select-option-group`)

Material Design 3 Exposed Dropdown Menu (`mdc-select`), selectable option (`mdc-select-option`), and option group (`mdc-select-option-group`), modeled after the **Material 3 Figma Design Kit** and **Android Jetpack Compose `ExposedDropdownMenuBox` / MDC-Android `TextInputLayout`**.

## Usage

```html
<mdc-select label="Favorite fruit">
    <mdc-select-option value="apple">Apple</mdc-select-option>
    <mdc-select-option value="banana" selected>Banana</mdc-select-option>
    <mdc-select-option value="cherry">Cherry</mdc-select-option>
</mdc-select>

<mdc-select variant="outlined" label="Country" clearable required>
    <mdc-select-option-group label="Asia">
        <mdc-select-option value="cn">China</mdc-select-option>
        <mdc-select-option value="jp">Japan</mdc-select-option>
    </mdc-select-option-group>
    <mdc-select-option-group label="Americas">
        <mdc-select-option value="us">United States</mdc-select-option>
    </mdc-select-option-group>
</mdc-select>

<mdc-select label="Tags" multiple clearable>
    <mdc-select-option value="ui" selected>UI</mdc-select-option>
    <mdc-select-option value="a11y">Accessibility</mdc-select-option>
    <mdc-select-option value="tokens">Tokens</mdc-select-option>
</mdc-select>
```

## Features

- **Variants**: `filled` (default) and `outlined`, backed by `mdc-field`.
- **Multi-Selection (`multiple`)**: Supports `values: string[]`, option checkbox indicators, removable `<mdc-chip>` pills (`display-mode="chips"`) or comma-separated text (`display-mode="summary"`), and keeps the menu open by default unless `close-on-select` is set.
- **Clearable (`clearable`)**: Renders a localized clear `mdc-icon-button` when a value is selected, dispatching `clear`, `input`, and `change`.
- **Option Groups (`<mdc-select-option-group>`)**: Supports `label`, `disabled` group propagation, and ARIA `role="group"` with `aria-labelledby`.
- **Menu Surface**: Positioned with `@floating-ui/dom` (`offset`, `flip`, `shift`, `size`), supporting `standard` and `vibrant` menu color styles, `menu-placement`, and `clamp-menu-width`.
- **Keyboard & Accessibility**: WAI-ARIA `combobox` + `listbox` + `group` + `option` semantics, `ArrowUp`/`ArrowDown`/`Home`/`End`/`Enter`/`Space`/`Escape` navigation, and typeahead search.
- **Form Association**: Participates in `<form>` submission (including multi-value `FormData` entries), `formResetCallback`, `formDisabledCallback`, and constraint validation (`required`, `checkValidity()`, `reportValidity()`).
