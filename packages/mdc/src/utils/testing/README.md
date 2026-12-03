# `utils/testing` — Internal Vitest Test Utilities

Internal test infrastructure for `@sandlada/mdc` (`vitest` `node` and `happy-dom` environments).

## Contents

- `setup.ts`: Global Vitest `setupFiles` entry (`packages/mdc/vitest.config.ts`). Provides an `attachInternals` polyfill for `happy-dom` when absent and clears `document.body` after each test.
- `fixture.ts`: DOM test helpers (`fixture`, `oneEvent`, `nextFrame`, `pressKey`, `waitForUpdates`, `LitElementLike`) used by `src/components/*/*.dom.spec.ts`.
- `cem.spec.ts`: Unit test validating the generated Custom Elements Manifest (`custom-elements.json`).

## Why Here Instead of `packages/tests`

- `packages/tests` (`@sandlada/tests`) is the Playwright real-browser & accessibility suite running against `@sandlada/dev-app`.
- `utils/testing/` directly serves `@sandlada/mdc` internal Vitest specs (`*.dom.spec.ts` and `vitest.config.ts`) and depends on `lit` and `vitest`, so keeping it inside `@sandlada/mdc` avoids cross-package coupling and lets `pnpm --filter @sandlada/mdc test` run standalone.

## Build Exclusion

This directory is test-only and is excluded from published `build/` artifacts via `packages/mdc/rolldown.config.js` (`NON_SHIPPABLE_DIRS`) and `packages/mdc/tsconfig.json` (`exclude`).
