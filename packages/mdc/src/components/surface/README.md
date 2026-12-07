# Surface (`<mdc-surface>`)

Material Design 3 foundational `surface` primitive (`mdc-surface`), analogous to Jetpack Compose `Surface` and Flutter `Material`.

## Tones & Shapes

- **`SurfaceTone`**: `surface`, `surface-dim`, `surface-bright`, `surface-container-lowest`, `surface-container-low`, `surface-container`, `surface-container-high`, `surface-container-highest`, `primary`, `primary-container`, `secondary`, `secondary-container`, `tertiary`, `tertiary-container`, `error`, `error-container`, `inverse-surface`, `transparent`
- **`SurfaceShape`**: `none`, `extra-small`, `small`, `medium`, `large`, `extra-large`, `full`
- **`SurfaceElevationLevel`**: `0 | 1 | 2 | 3 | 4 | 5`

## Usage

```html
<mdc-surface tone="primary-container" shape="large" tonal-elevation="2" shadow-elevation="1" style="--mdc-surface-container-padding-block-start: 16px; --mdc-surface-container-padding-block-end: 16px; --mdc-surface-container-padding-inline-start: 20px; --mdc-surface-container-padding-inline-end: 20px;">
    Automatically inherits paired <code>on-primary-container</code> content color.
</mdc-surface>
```

## Properties

| Property | Attribute | Type | Default |
| --- | --- | --- | --- |
| `tone` | `tone` | `SurfaceTone` | `'surface-container'` |
| `shape` | `shape` | `SurfaceShape` | `'none'` |
| `tonalElevation` | `tonal-elevation` | `SurfaceElevationLevel` | `0` |
| `shadowElevation` | `shadow-elevation` | `SurfaceElevationLevel` | `0` |
| `outlined` | `outlined` | `boolean` | `false` |
| `clip` | `clip` | `boolean` | `false` |
| `interactive` | `interactive` | `boolean` | `false` |
| `selected` | `selected` | `boolean` | `false` |
| `disabled` | `disabled` | `boolean` | `false` |
| `href` | `href` | `string` | `''` |
| `target` | `target` | `string` | `''` |
| `surfaceTabIndex` | `surface-tab-index` | `number` | `0` |

## Slots

- `default`
