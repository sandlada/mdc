# MDC — AI Agent Guide

> `@sandlada/mdc` monorepo — Lit + Web Components MD3 / MD3E UI library.
> Baseline: Chrome 150+ / CSS Baseline 2026 / ECMA Next / ES2025+.
> Package-specific rules live in each subproject's `AGENTS.md`; product semantics live in each component's `README.md` and `demo/`.

---

## Workspace Structure & Agent Guides

- [packages/mdc/AGENTS.md](packages/mdc/AGENTS.md) — Core library (`@sandlada/mdc`): OOP/FP paradigms, tokens, CSS, component scaffolding, Vitest (`node` & `happy-dom`), and technical invariants.
- [packages/docs/AGENTS.md](packages/docs/AGENTS.md) — Documentation site (`@sandlada/mdc-docs`): Astro + Tailwind CSS, SSR/client boundaries, demo shadow-root isolation.
- [packages/dev-app/AGENTS.md](packages/dev-app/AGENTS.md) — Dev showcase (`@sandlada/dev-app`): Vite MPA, QA pages, and Playwright target.
- [packages/tests/AGENTS.md](packages/tests/AGENTS.md) — Real-browser & a11y test suites (`packages/tests/a11y/`, `packages/tests/browser/`): Playwright verification.

---

## Macro Engineering Principles

- **Paradigm Discipline**: OOP (`LitElement`) for Web Components; pure FP (`Data-Last Currying`) for utilities and tokens; `Composition over Inheritance` via `composeMixin`.
- **Anti-Patterns & Code Smells**:
  - `Data Clumps`: Group cohesive options/geometry into structured records.
  - `Shotgun Surgery`: Consolidate scattered logic into a single module so one change does not require synchronized edits across multiple files.
  - `Feature Envy`: Move functions that frequently access another object's internal data into the class that owns that data.
  - `Primitive Obsession`: Replace raw strings, numbers, and magic values with validated value objects.
  - `God Object` / `Large Class`: Split bloated classes with excessive state or methods by Single Responsibility Principle.
  - `Cyclomatic Complexity`: Flatten deeply nested conditional branches with guard clauses or lookup tables to minimize execution paths.
- **Domain & Type Design**:
  - `SSOT`: Enforce a Single Source of Truth for tokens and definitions.
  - `Illegal States Unrepresentable`: Use union types or algebraic data types (ADTs) to rule out mutually exclusive state fields at compile time.
  - `Bounded Context`: Isolate same-named entities across business/feature modules so model fields do not pollute each other across module boundaries.
  - `Anti-Corruption Layer`: Place adapter boundaries before external APIs or legacy systems to keep external dirty data models out of core logic.
- **Zero Fallbacks / Polyfills**: No polyfills, vendor prefixes, feature-detection fallbacks, legacy aliases, or deprecation bridges—evolve via direct breaking changes.
  - **`legacy-*` Components**: `legacy-menu` and `legacy-slider` are official MD3-style components (distinguished from MD3E `menu` and `slider`), NOT fallbacks or deprecated shims, and must be preserved.
- **Fail-Fast**: Throw explicit `Error`s immediately when preconditions fail; never swallow errors, return sentinel values/codes, or mask corrupted state with default values.
- **TDD & Black-Box Testing**: `Red -> Green -> Refactor`. Derive expectations independently from specs/README/demos—never backfill assertions from actual output or weaken failing assertions.
- **Test Pyramid**: Logic/tokens/CSS-text in Vitest `node` -> DOM/ARIA/keyboard/focus in Vitest `happy-dom` -> animations/media-queries/top-layer/real-`Tab` in Playwright.
- **Copyright**: MIT (`Kai-Orion & Sandlada`) for new files; Apache-2.0 for Google / Material Web derivatives.
- **Version Control**: Conventional Commits (`{type}: {message}` with `feat | chore | docs | refactor | fix | ai | test | extension`, optional scope); branches `{type}/{name}`. Stage only target files (never `git add -A` or `git add .`). Never push without explicit user request.
- **Contract `@version`**: CalVer in top docblock only for public contracts; never bump or rewrite `@version` unless requested.

---

## Workspace Commands

Run from repo root:

```bash
pnpm run build         # Build @sandlada/mdc (rolldown)
pnpm run build:dts     # Emit TypeScript declarations
pnpm run build:cem     # Generate custom-elements.json
pnpm test              # Run Vitest unit & happy-dom tests
pnpm run test:a11y     # Run Playwright accessibility suite
pnpm run test:browser  # Run Playwright browser suite (animations, media queries, focus)
pnpm run dev           # Start dev-app Vite MPA server
pnpm run dev:docs      # Start Astro docs dev server
```
