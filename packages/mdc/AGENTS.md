# @sandlada/mdc — Core Library Agent Guide

> Core Lit + Web Components library (`rolldown` ESM build + `tsc` `.d.ts` + `vitest`).

---

## 1. Coding Style & Paradigms

- **Formatting**: Follow `.editorconfig`; **no trailing semicolons** in TypeScript.
- **Web Components (OOP)**: `class` extending `LitElement` or `Base*`; explicit `public` / `protected` / `private` modifiers; public surface strictly via HTML attributes, DOM events, and Slots (zero framework-specific types).
- **Utilities & Tokens (FP)**: Pure functions + higher-order functions + `Data-Last Currying`, composed via nested calls (no `pipe` helper).
- **Mixins**: Higher-order functions accepting a base class, composed with `composeMixin(...)`.
- **Avoid `Data Clumps`**: Group cohesive attributes, geometry, or token options into typed records/interfaces rather than passing repeated parameter tuples.
- **PascalCase Constants & Derived Types**:
  - Module-top `const` literals/objects/arrays/`as const` and module-top `let` singletons use **PascalCase** (`ButtonVariants`, `CornerKeys`), never `SCREAMING_SNAKE_CASE` or `camelCase`. Callables (functions, arrow expressions, factory call results) are exempt.
  - Derive types via declaration merging—never duplicate literal unions manually:
    - Object: `export type X = (typeof X)[keyof typeof X]`
    - Array: `export type X = (typeof X)[number]`
    - Keys (only when needed): `export type XKeys = keyof typeof X`
  - Never pair `as const satisfies Record<string, X>` with a same-named type (circularity -> TS2456 / TS7022); use `as const` alone.
  - `as const` object keys are **PascalCase** (`Standard`, `TonalPrimary`), except component definitions (`Shared`, `SharedStructural`, `SharedShapes`, `DefaultScheme`, `*Tokens`), whose keys are `kebab-case` CSS custom property names.

---

## 2. Styling, Tokens & Accessibility

- **Token Layer (`SSOT`)**: `src/utils/style/` (`createStyleDefinition` single-arg, `expandShape`, `expandPadding`, `expandMargin`, `expandTypescale`, `stringifyTokens`, `overrideTokens`). Deep `internal/` imports are forbidden outside `utils/style/`.
- **Native CSS Only**: No schema/at-rule compilers; array token values must `throw new Error(...)`.
- **No `var()` Fallbacks**: Consume `:host`-injected `--_*` private variables directly. Never use second-arg fallbacks like `var(--_x, #fff)`—defaults belong in `{name}.definition.ts`. Inline fallbacks are permitted only for dynamic computed variables absent from definitions.
- **`z-index` Invariant**: Strictly `-1` (backdrop/shadow), `0` (base), `1` (foreground/overlay). Resolve multi-layer stacking with `isolation: isolate` and DOM order.
- **Accessibility (`WCAG 2.2+`)**:
  - `forced-colors`: System colors + high-contrast outlines across all interactive states.
  - `prefers-contrast`: `more` adds borders/outlines; `less` softens contrast.
  - `prefers-reduced-motion`: Disable or snap animations/transitions.
  - `prefers-reduced-transparency`: Remove translucency and `backdrop-filter`.

---

## 3. Component Conventions

- **Directory Layout** (`src/components/{name}/`):
  - `{name}.interface.ts` -> `{name}.ts` (`@customElement('mdc-{name}')`) -> `internal/base-{name}.ts` -> `{name}.style.ts` (centralized; never `base-*.style.ts`) -> `{name}.definition.ts` -> optional `{name}-options.mixin.ts` -> `demo/{comp-name}.{prop}.demo.html`.
- **Rendering & State Axes**:
  - Non-host root uses `getRenderClasses()` + `classMap`; host uses `getHostClasses()` (subclasses spread `super`).
  - State axes (omit if N/A): `variant`, `size` (`extra-small`..`extra-large`), `shape` (`round` | `square`).
- **Interfaces** (plural + `IMDC` prefix): `IMDC{Pascal}Attributes`, `IMDC{Pascal}Events` (`'event-name': EventType`), `IMDC{Pascal}`.
- **Barrels**: Export via folder `index.ts`; never import deep internal files externally; no `utils/index.ts` or `components/index.ts` mega-barrels.
- **Token Naming**: `[state-]?[size-]?[element-][property][-selected|-checked]?` (`enabled-` default state, `container-*`, 4-corner radius, 4-edge logical margin/padding, typescale `font`/`size`/`leading`/`weight`/`tracking`/`opacity`). Definitions use `leading` (never `line-height`); CSS uses `line-height`.
- **Demos**: Pure HTML fragments, one file per `@property` (`demo/{comp-name}.{prop}.demo.html`).
- **New Component Checklist**: `interface` -> `internal/base-{name}.ts` -> `{name}.ts` -> `{name}.definition.ts` -> `index.ts` -> `packages/mdc/package.json` `"exports"` (`./components/{name}`) -> `dev-app` (`shared/base-imports.ts`, `components/{name}/index.html`) -> `docs` (`src/scripts/base-imports.ts`).
- **`legacy-*` Components**: `legacy-menu` and `legacy-slider` are official MD3-style components (distinguished from MD3E `menu` and `slider`), NOT fallbacks, legacy aliases, or deprecated shims, and must be preserved.

### Shadow Parts (`part` & `exportparts`) Specification

- **Canonical Part Names** (prefer these semantic names on internal shadow DOM elements):
  - **Containers**: `container`, `surface`, `scrim`, `backdrop`, `header`, `body`, `footer`, `actions`
  - **Text & media**: `label`, `headline`, `supporting-text`, `error-text`, `icon`, `leading-icon`, `trailing-icon`, `prefix`, `suffix`
  - **Controls**: `control`, `input`, `track`, `handle`, `thumb`, `indicator`, `divider`, `menu`, `listbox`, `option`, `close-button`
- **Backward Compatibility**: Preserve existing component-specific parts (`elevation`, `focus-ring`, `ripple`, `anchor`, `surface`, `scrim`, `arrow`, `pane-*`, `splitter`, `resize-grip`, `levitated-*`, etc.).
- **Composite Components (`exportparts`)**: Components rendering nested `<mdc-*>` elements in their shadow DOM MUST expose `exportparts="..."` so consumers can style nested parts from outside via `::part(...)`. Use `inner: outer` aliasing whenever a nested part name would collide with a host part or another child component (e.g., `exportparts="container: field-container, ..."` on `<mdc-field>`, `surface: elevation-surface` on `<mdc-elevation>`, `surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer` on `<mdc-ripple>`).
- **CEM Auto-Discovery**: `packages/mdc/scripts/cem-plugins/css-parts-discovery.plugin.js` automatically extracts `part="..."` and `exportparts="..."` (mapped/aliased names) across classes, superclasses, and composed mixins into `custom-elements.json` `cssParts` (merging with `@csspart` JSDoc descriptions).

---

## 4. Vitest Testing (`node` & `happy-dom`)

- **Node Specs (`*.spec.ts`)**: Test pure functions, resolvers, token expansion, and `CSSResult.cssText` regressions. Use table-driven `it.each` covering valid enums, empty/duplicate inputs, invalid enums (`throw`), and prototype-chain keys (`constructor`, `toString`). Use **Minimal Fakes** (implement only read fields) and assert `Error` message substrings.
- **DOM Specs (`*.dom.spec.ts`)**: Must include `// @vitest-environment happy-dom` on line 1. Cover keyboard navigation, focus management, ARIA attributes, slots, and form integration.
- **Test Isolation**: Use unique `navigation-scope`, `name`, and `id` per test; clean up DOM nodes, open dialogs, and observers in `afterEach`.

---

## 5. Technical Pitfalls (Invariants)

1. **Animation Verification**: Verify WAAPI/CSS animations with real-time Chrome CDP delays; headless `--virtual-time-budget` freezes `@layer` shadow-tree animations.
2. **Scoped State Classes**: Qualify shared state classes with variant (e.g., `:host([variant='circular']) .indeterminate`).
3. **CSS Template Comments**: Never place backticks inside `css` tagged template comments.
4. **Vertical Slider**: Standard vertical mode (bottom-to-top) sets `isVisualReversed` and `dir="rtl"` on the native input.
5. **Shadow-DOM Queries**: Queries for `for`, `scroll-target`, or demo interactions must use `this.getRootNode()`, not `document.getElementById`/`querySelector` alone.
6. **WAAPI `min-height` Clamping**: Animate both `height` and `minHeight` keyframes on `min-height`-constrained containers to prevent jump snapping.
7. **Slotted Icon Buttons**: Never force `height: 48px` on `::slotted(mdc-icon-button)` (shifts its `40px` inner box upward); center via a `48px` flex wrapper instead.
8. **WAAPI `fill` Cleanup**: Avoid `fill: 'forwards'`/`'both'` unless maintaining staggered exit state; always `commitStyles()` + `cancel()` (or `cancel()`) on completion or before the next enter animation.
9. **Optional Slots in `gap` Containers**: Wrap optional `<slot name="...">` in an element toggled via `@slotchange` + `?hidden` with `[hidden] { display: none; }` so empty slots do not consume flex/grid `gap`.
10. **Logical Box Helpers**: `expandPadding` / `expandMargin` accept only CSS logical keys (`all`, `block`, `inline`, `blockStart`, `blockEnd`, `inlineStart`, `inlineEnd`); physical keys (`top`, `bottom`, `start`, `end`) throw `object cannot be empty`.
11. **`happy-dom` Child Collection**: Container components collecting slotted/light-DOM children in `connectedCallback`/`slotchange` must also reconcile in `willUpdate` so `innerHTML`-parsed trees render completely on frame 1.
12. **Subpixel Size Animation**: Measure natural dimensions with `getBoundingClientRect()[dim]` (never rounded `scrollWidth`/`scrollHeight` which triggers `text-overflow: ellipsis`); refresh cached sizes on `document.fonts.ready` when idle; temporarily set `textOverflow = 'clip'` during width animations and restore on finish/cancel.
13. **Popover & Submenu Timing**:
    - *Lifecycle*: Open = `mounted` -> `showPopover()` -> (if anchored) await positioning -> set `placed` & stagger -> enter animation. Close = cascade-close submenus -> set `closing`/`inert` -> await exit animation -> `hidePopover()` & stop positioning.
    - *Focus Guard*: `focusin` clears close timers immediately; `scheduleClose()`, its callbacks, and sibling-hover timers must abort if `hasFocusWithin()` (`:focus-within` or `shadowRoot.activeElement`) is true.
    - *Trigger Click*: Clicking an open/opening submenu trigger must not toggle-close it (open only when `!open || isHiding`); never write `@state()` inside `updated()`.
