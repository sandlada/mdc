# @sandlada/mdc-docs — Documentation Site Agent Guide

> Official documentation site built with Astro + Tailwind CSS (`packages/docs/`).
> Consumes `packages/mdc/src/` directly via Vite alias—no library pre-build required.

---

## Architecture

- `astro.config.mjs`: `@sandlada/mdc` alias to `packages/mdc/src/`, workspace `fs.allow`, and watch plugin.
- `src/lib/registry.ts`: Auto-discovers component metadata, `README.md`, and `demo/*.demo.html` via `import.meta.glob(..., { query: '?raw' })`.
- `src/scripts/base-imports.ts`: Client-side side-effect imports registering all `@sandlada/mdc` custom elements.
- `src/scripts/demo-viewer.ts`: `<mdc-demo>` renderer mounting each demo snippet inside an isolated shadow root.
- `src/sessions/`: Root and sub-session state providers (drawer, theme, breakpoint).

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
