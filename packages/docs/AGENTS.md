# @sandlada/mdc-docs — Documentation Site Agent Guide

> Official documentation site built with Astro + Tailwind CSS (`packages/docs/`).
> Consumes `packages/mdc/src/` directly via Vite alias—no library pre-build required.

---

## Architecture

- `astro.config.mjs`: `@sandlada/mdc` alias to `packages/mdc/src/`, `output: 'static'`, workspace `fs.allow`, and watch plugin.
- `src/lib/cem.ts`: Build-time parser for `packages/mdc/custom-elements.json` (plus raw `*.interface.ts` union resolution and graceful fallback if `custom-elements.json` has not been built).
- `src/lib/playground-presets.ts`: CEM-driven Interactive Playground metadata & component presets.
- `src/lib/registry.ts`: Auto-discovers component metadata, `README.md`, `demo/*.demo.html`, CEM tags, and playground configs.
- `src/components/ApiReference.astro` + `src/scripts/api-reference.ts`: Searchable/filterable API tables (properties/attributes, events, slots, CSS shadow parts, CSS custom properties) with multi-tag switching and one-click copy.
- `src/components/ComponentPlayground.astro` + `src/scripts/component-playground.ts`: Interactive per-component playground with live CEM controls, `--md-sys-density-scale`, `dir`, `locale`, isolated shadow-root preview, and copyable HTML snippet.
- `src/scripts/base-imports.ts`: Client-side side-effect imports registering all `@sandlada/mdc` custom elements.
- `src/scripts/demo-viewer.ts`: `<mdc-demo>` renderer mounting each demo snippet inside an isolated shadow root.
- `src/sessions/`: Root and sub-session state providers (drawer, theme, breakpoint).

---

## Astro SSR Status

- **Static / No-Lit-in-SSR Boundary**: `@sandlada/mdc-docs` builds with Astro `output: 'static'`. `@sandlada/mdc` components are **never** imported in Astro frontmatter (`---`), so Lit does not execute during Astro SSR/SSG.
- **Client-Side Upgrade**: Bare `<mdc-*>` tags are emitted in static HTML and upgraded on the client by `src/scripts/base-imports.ts`.
- **Shadow-Root Isolation**: Both `<mdc-demo>` and `ComponentPlayground` render live component examples inside isolated open shadow roots on the client.
- **CEM Prerequisite**: Run `pnpm run build:cem` before `pnpm run build:docs` to populate `packages/mdc/custom-elements.json`. If missing, `src/lib/cem.ts` surfaces a fallback status banner rather than failing the Astro build.

---

## Conventions & Traps

- **No SSR Component Imports**: **Never** import `@sandlada/mdc` components in Astro frontmatter (`---`)—it executes Lit during SSR. Register components in `src/scripts/base-imports.ts` and author bare `<mdc-*>` tags in templates/MDX for client-side upgrade.
- **Demo Isolation**: `<mdc-demo>` isolates each snippet's `<style>` and `<script>` inside a shadow root; do not rely on global page CSS leaking into demos.
- **Surfacing New Components**: Add the component barrel to `src/scripts/base-imports.ts`; `demo/*.demo.html` files in `packages/mdc` are picked up automatically by `src/lib/registry.ts`.
- **Styling**: Docs shell uses Tailwind CSS; component demos use native CSS + `@sandlada/mdc` tokens.

---

## Commands

Run from repo root:

```bash
pnpm run dev:docs      # Astro dev server
pnpm run build:docs    # Production build into packages/docs/dist/
pnpm run preview:docs  # Preview production build
```
