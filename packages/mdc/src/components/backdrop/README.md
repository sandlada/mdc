# `mdc-backdrop`

A standalone Material Design 3 Backdrop overlay component for global loading overlays, scrim-backed focus states, and custom centered floating layers.

## Features

- **MD3 Scrim Tokens**: Tokenized via `createStyleDefinition()` (`--mdc-backdrop-enabled-scrim-color`, `--mdc-backdrop-enabled-scrim-opacity`, `--mdc-backdrop-enabled-scrim-blur`, motion durations/easings, and `z-index` constrained to `-1 | 0 | 1`).
- **Top Layer Support**: Promotes the overlay into the browser Top Layer via `popover="manual"` (`top-layer`, enabled by default) to avoid stacking-context conflicts.
- **Invisible & Blur Modes**: Supports `invisible` (transparent click-capture overlay without dimming) and `blurred` (CSS `backdrop-filter` blur, automatically disabled under `prefers-reduced-transparency: reduce`).
- **Dismissal & Scroll Lock**: Click-on-scrim (ignoring clicks inside slotted content) and `Escape` key dismissal, plus reference-counted document scroll locking (`lock-scroll`).
- **WAAPI Motion**: Smooth enter/exit opacity animations honoring `quick` and `prefers-reduced-motion: reduce`, with clean animation cancellation.
- **WCAG 2.2+ Accessibility**: Full support for `forced-colors`, `prefers-contrast: more/less`, `prefers-reduced-motion`, `prefers-reduced-transparency`, `aria-hidden`, and `inert`.

## Usage

```html
<mdc-button variant="filled" onclick="this.nextElementSibling.show()">
    Show Loading Backdrop
</mdc-button>
<mdc-backdrop>
    <mdc-loading-indicator></mdc-loading-indicator>
</mdc-backdrop>
```
