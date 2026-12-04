/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import {
    DensityDeclarations,
    DensityStyles,
    denseBlockPadding,
    denseBlockSize,
} from './density'

describe('density style utilities', () => {
    it('defines --_density-scale clamped to [-3, 0] and --_density-offset with 4px steps', () => {
        expect(DensityDeclarations.cssText).toContain('--_density-scale: clamp(-3, var(--md-sys-density-scale, 0), 0);')
        expect(DensityDeclarations.cssText).toContain('--_density-offset: calc(var(--_density-scale) * 4px);')
        expect(DensityStyles.cssText).toContain(':host {')
        expect(DensityStyles.cssText).toContain('--_density-offset: calc(var(--_density-scale) * 4px);')
    })

    it('never emits var(--_*, ...) fallbacks on private tokens', () => {
        expect(DensityStyles.cssText).not.toMatch(/var\(--_[^)]*,/)
    })

    it('builds pure CSS calc/max expressions for block size and block padding', () => {
        expect(denseBlockSize('var(--_container-height)', '20px').cssText)
            .toBe('max(20px, calc(var(--_container-height) + var(--_density-offset)))')
        expect(denseBlockPadding('var(--_container-padding-block-start)').cssText)
            .toBe('max(0px, calc(var(--_container-padding-block-start) + var(--_density-offset) / 2))')
        expect(denseBlockPadding('var(--_padding)', '2px').cssText)
            .toBe('max(2px, calc(var(--_padding) + var(--_density-offset) / 2))')
    })
})
