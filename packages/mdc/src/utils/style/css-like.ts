/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Framework-agnostic CSS value contracts for `utils/style`.
 *
 * Mirrors the pure token layer of `@sandlada/styles` without the
 * schema / at-rule compiler. Lit's `CSSResult` structurally satisfies
 * `CSSLike` (`{ cssText }`).
 */

/**
 * Minimal structural contract for a compiled CSS value.
 */
export interface CSSLike {
    readonly cssText: string
}

/**
 * Minimal structural contract for MDK variable providers (e.g. `Shape.Full`).
 */
export interface ToCSSVariableLike {
    ToCSSVariable: () => string
}
