# @sandlada/dev-app — Dev Showcase Agent Guide

> Vite MPA local showcase and QA harness (`packages/dev-app/`).
> Consumes `packages/mdc/src/` directly via Vite alias—no library pre-build required.

---

## Architecture

- `vite.config.ts`: MPA configuration + `@sandlada/mdc` alias to `packages/mdc/src/`.
- `shared/base-imports.ts`: Side-effect imports registering enabled custom elements.
- `shared/docs-manifest.ts`: Sidebar sections and component list derived dynamically via `import.meta.glob`.
- `shared/demo-loader.ts`: Loads `demo/*.demo.html` snippets via `import.meta.glob('?raw')`.
- `shared/contexts/`: Cross-cutting page contexts (e.g., `DocsPageTitleContext`).
- `components/{name}/index.html`: Per-component showcase page (`<mdc-docs-page component="..." title="...">`).
- Root QA pages: `form-qa.html`, `a11y-test.html`, `date-time-qa.html`, `dimension-controller-qa.html`, `opacity-controller-qa.html`.

---

## Conventions

- **Adding a Component Page**:
  1. Register the component in `shared/base-imports.ts`.
  2. Create `components/{name}/index.html` with `<mdc-docs-page component="{name}" title="...">` matching the folder name.
- **Playwright Target**: `@sandlada/tests` (`packages/tests/`) runs against this dev server; keep component page routes and QA pages deterministic.

---

## Commands

Run from repo root:

```bash
pnpm run dev          # Vite dev server (http://localhost:5173)
pnpm run build:dev    # Production build into packages/dev-app/dist/
pnpm run preview:dev  # Preview production build
```
