# @sandlada/tests — Playwright Browser & A11y Agent Guide

> Real-browser verification suites (`packages/tests/a11y/`, `packages/tests/browser/`) running against `@sandlada/dev-app`.

---

## Scope (What Vitest Cannot Prove)

Use Playwright for behaviors requiring a real browser engine:
- Custom element upgrade & Shadow DOM (`delegatesFocus`, slotted styles, layout).
- Native `<dialog>` `showModal()`, `:modal`, and top-layer / popover stacking.
- Real keyboard `Tab` traversal and focus restoration.
- WAAPI / CSS animations and transitions (use real-time delays; never virtual time).
- Media queries: `forced-colors`, `prefers-contrast`, `prefers-reduced-motion`.

---

## Conventions

- **Shared Helpers**: Reuse `browser/helpers/harness.ts` and `browser/helpers/media-catalog.ts` rather than duplicating setup/teardown boilerplate.
- **Clean Navigation**: Open a fresh URL per test (use `?fresh=...` cache-busting if needed); never rely on stale HMR state.
- **Server Lifecycle**: Start `dev-app` only for the test run (via Playwright `webServer` or a scoped background process) and tear it down afterward.
- **Zero Assertion Weakening**: Never delete assertions, relax matchers, or skip failing checks to make a run green; fix the source or update the spec only when product requirements change.
- **Evidence**: Report exact suite counts, passing/failing/skipped cases, and scope from the latest run.

---

## Commands

Run from repo root:

```bash
pnpm run test:a11y                         # Accessibility suite
pnpm run test:browser                      # Browser media/animation/focus suite
pnpm run test:browser -- --workers=1       # Serial run when timing-sensitive
pnpm run test:e2e                          # Full Playwright suite
pnpm run test:all                          # Vitest + Playwright
```
