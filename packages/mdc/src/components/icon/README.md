# Icon (`<mdc-icon>`)

## Components

- `mdc-icon`

## Status

| Component | Ready to use |
| :-------- | -----------: |
| `mdc-icon` |          Yes |

## Features

- **Material Symbols (default)**: Renders ligatures via `name` or default `<slot>` with `filled`, `weight`, `grade`, and `optical-size` variable font axes.
- **External SVG (`src`)**: Fetches, sanitizes via `DOMParser` (`image/svg+xml`), caches/deduplicates concurrent requests in memory, and renders sanitized `<svg>` sized to `1em` / `--mdc-icon-size` inheriting `currentColor`.
- **Icon Library Registry (`library`)**: Register custom icon packs with `registerIconLibrary(name, { resolver, mutator? })`, `unregisterIconLibrary(name)`, and `getIconLibrary(name)` without bundling any icon assets.
- **RTL Auto-Mirror (`auto-mirror`)**: Mirrors directional icons horizontally (`scale: -1 1`) when matching `:host([auto-mirror]:dir(rtl))`.

## Attributes & Properties

| Property | Attribute | Type | Default | Description |
| :------- | :-------- | :--- | :------ | :---------- |
| `name` | `name` | `string \| undefined` | `undefined` | Material Symbols ligature name, or icon name resolved by `library`. |
| `src` | `src` | `string \| undefined` | `undefined` | External SVG URL (or `data:image/svg+xml` URL). Takes precedence over `library` and `name`. |
| `library` | `library` | `string \| undefined` | `undefined` | Registered icon library name used to resolve `name`. |
| `autoMirror` | `auto-mirror` | `boolean` | `false` | Reflected. Mirrors the icon horizontally in RTL (`:dir(rtl)`) contexts. |
| `filled` | `filled` | `boolean` | `false` | Reflected. Material Symbols `FILL` axis (`0` or `1`). |
| `weight` | `weight` | `number` | `400` | Reflected. Material Symbols `wght` axis (`100`–`700`). |
| `grade` | `grade` | `number` | `0` | Reflected. Material Symbols `GRAD` axis (`-25`, `0`, `200`). |
| `opticalSize` | `optical-size` | `number` | `24` | Reflected. Material Symbols `opsz` axis (`20`–`48`). |

## Events

Both `'load'` and `'error'` follow standard HTML media element (`<img>`) semantics and are dispatched directly on `<mdc-icon>` with `{ bubbles: false, composed: false, cancelable: false }`:

- **`load`** (`Event`): Fired after an external SVG from `src` or `library` is fetched, sanitized, mutated, and committed to the shadow DOM.
- **`error`** (`CustomEvent<{ error: Error }>`): Fired when fetching, parsing/sanitizing, or resolving an external icon fails (including referencing an unregistered `library`).

## Icon Library Registry

```ts
import {
    registerIconLibrary,
    unregisterIconLibrary,
    getIconLibrary,
} from '@sandlada/mdc/components/icon'

registerIconLibrary('heroicons', {
    resolver: (name) => `/assets/heroicons/${name}.svg`,
    mutator: (svg) => {
        svg.setAttribute('fill', 'none')
        svg.setAttribute('stroke', 'currentColor')
    },
})
```

```html
<mdc-icon library="heroicons" name="home" aria-label="Home"></mdc-icon>
```

If a `'default'` library is explicitly registered (`registerIconLibrary('default', ...)`), `<mdc-icon name="...">` without `src` or `library` resolves through `'default'`. Otherwise, Material Symbols ligature rendering is preserved.
