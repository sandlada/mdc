/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css, unsafeCSS, type CSSResult } from 'lit'

export const DensityScaleMin = -3
export const DensityScaleMax = 0
export const DensityStepPx = '4px'

/**
 * Pure CSS declarations computing `--_density-scale` (clamped to `[-3, 0]`)
 * and `--_density-offset` (`scale * 4px`) from `--md-sys-density-scale`.
 */
export const DensityDeclarations = css`
    --_density-scale: clamp(-3, var(--md-sys-density-scale, 0), 0);
    --_density-offset: calc(var(--_density-scale) * 4px);
`

/**
 * Shared `:host` stylesheet injecting `--_density-scale` and `--_density-offset`
 * while preserving ancestor/root inheritance of `--md-sys-density-scale`.
 */
export const DensityStyles = css`
    :host {
        ${DensityDeclarations}
    }
`

/**
 * Returns a CSS `max(minFloor, calc(baseExpr + var(--_density-offset)))` value
 * for density-aware height / min-height / block-size declarations.
 */
export const denseBlockSize = (baseExpr: string, minFloor: string): CSSResult =>
    unsafeCSS(`max(${minFloor}, calc(${baseExpr} + var(--_density-offset)))`)

/**
 * Returns a CSS `max(minFloor, calc(baseExpr + var(--_density-offset) / 2))`
 * value for density-aware block-start / block-end padding declarations.
 */
export const denseBlockPadding = (baseExpr: string, minFloor = '0px'): CSSResult =>
    unsafeCSS(`max(${minFloor}, calc(${baseExpr} + var(--_density-offset) / 2))`)
