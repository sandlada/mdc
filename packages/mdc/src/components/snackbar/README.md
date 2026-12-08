# Snackbar (`<mdc-snackbar>`, `<mdc-snackbar-host>`)

Material Design 3 `snackbar` component (`mdc-snackbar`, `mdc-snackbar-host`).

## Usage

For imperative feedback, import `@sandlada/mdc/utils/snackbar` and call `showSnackbar()` or `snackbar.*`; it lazily mounts and reuses per-placement `<mdc-snackbar-host>` instances.

```html
<!-- Inline or standalone fixed placement -->
<mdc-snackbar open placement="top-end" has-close-icon>Message saved</mdc-snackbar>

<!-- Host-managed queue / stack -->
<mdc-snackbar-host placement="bottom-center" max-visible="3"></mdc-snackbar-host>
```

## Placement

Both `<mdc-snackbar>` (optional, defaults to `''` for inline layout) and `<mdc-snackbar-host>` (defaults to `'bottom-center'`) support 6 logical screen positions:

- `top-start` / `top-center` / `top-end`
- `bottom-start` / `bottom-center` / `bottom-end`

## Properties

| Property | Type | Default |
| --- | --- | --- |
| `placement` (`mdc-snackbar-host`) | `SnackbarPlacement` | `'bottom-center'` |
| `scoped` (`mdc-snackbar-host`) | `boolean` | `false` |
| `maxVisible` (`mdc-snackbar-host`) | `number` | `1` |
| `placement` (`mdc-snackbar`) | `SnackbarPlacement \| ''` | `''` |
| `open` | `boolean` | `false` |
| `duration` | `SnackbarDuration \| number` | `'short'` |
| `animationMode` | `SnackbarAnimationMode` | `'slide'` |
| `multiline` | `boolean` | `false` |
| `actionOnNewLine` | `boolean` | `false` |
| `swipeToDismiss` | `boolean` | `true` |
| `hasCloseIcon` | `boolean` | `false` |
| `variant` | `SnackbarVariant` | `'inverse-surface'` |

## Slots

- `action`
- `close-icon`
- `default`
- `icon`
