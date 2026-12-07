/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import {
    resolveTonalElevationPercent,
    SurfaceDefinition,
    SurfaceToneDefinitions,
    TonalElevationPercents,
} from './surface.definition'
import { SurfaceElevationLevels, SurfaceShape, SurfaceTone } from './surface.interface'
import { SurfaceStyles } from './surface.style'

describe('Surface', () => {
    describe('resolveTonalElevationPercent', () => {
        it.each([
            [0, 0],
            [1, 5],
            [2, 8],
            [3, 11],
            [4, 12],
            [5, 14],
        ])('maps elevation level %i to %i%%', (level, expected) => {
            expect(resolveTonalElevationPercent(level)).toBe(expected)
            expect(TonalElevationPercents[level as keyof typeof TonalElevationPercents]).toBe(expected)
        })

        it.each([
            -1,
            6,
            1.5,
            Number.NaN,
            Number.POSITIVE_INFINITY,
            Number.NEGATIVE_INFINITY,
            'constructor' as unknown as number,
            'toString' as unknown as number,
        ])('throws an explicit Error for invalid level %s', (invalid) => {
            expect(() => resolveTonalElevationPercent(invalid)).toThrowError(/invalid elevation level/i)
        })
    })

    describe('definitions & tokens', () => {
        const cssText = SurfaceStyles.map((s) => s.cssText).join('\n')

        it('defines tokens for all 18 SurfaceTone roles', () => {
            const tones = Object.values(SurfaceTone)
            expect(tones).toHaveLength(18)
            for (const tone of tones) {
                const def = SurfaceToneDefinitions[tone]
                expect(def).toBeDefined()
                expect(def['container-color'].enabled).toBeDefined()
                expect(def['content-color'].enabled).toBeDefined()
                expect(def['state-layer-color'].hovered).toBeDefined()
                expect(cssText).toContain(`:host([tone="${tone}"])`)
            }
        })

        it('defines shape tokens for all 7 SurfaceShape scales', () => {
            for (const shape of Object.values(SurfaceShape)) {
                expect(SurfaceDefinition['container-shape-start-start'][shape]).toBeDefined()
                expect(SurfaceDefinition['container-shape-end-end'][shape]).toBeDefined()
                expect(cssText).toContain(`--_${shape}-container-shape-start-start`)
                expect(cssText).toContain(`--_${shape}-container-shape-end-end`)
            }
        })
    })

    describe('SurfaceStyles CSS regression', () => {
        const cssText = SurfaceStyles.map((s) => s.cssText).join('\n')

        it('does not use var() fallback arguments on private --_* tokens', () => {
            expect(cssText).not.toMatch(/var\(--_[^,)]+,/)
        })

        it('includes color-mix tonal elevation rules and all tonal-elevation levels', () => {
            expect(cssText).toContain('color-mix(')
            for (const level of SurfaceElevationLevels) {
                expect(cssText).toContain(`:host([tonal-elevation="${level}"])`)
                expect(cssText).toContain(`:host([shadow-elevation="${level}"])`)
            }
        })

        it('propagates content color via --mdc-surface-content-color', () => {
            expect(cssText).toContain('--mdc-surface-content-color: var(--_enabled-content-color)')
            expect(cssText).toContain('color: var(--_enabled-content-color)')
        })

        it('enforces WCAG 2.2+ accessibility media queries', () => {
            expect(cssText).toContain('@media (forced-colors: active)')
            expect(cssText).toContain('@media (prefers-contrast: more)')
            expect(cssText).toContain('@media (prefers-contrast: less)')
            expect(cssText).toContain('@media (prefers-reduced-motion: reduce)')
            expect(cssText).toContain('@media (prefers-reduced-transparency: reduce)')
            expect(cssText).toMatch(/@media \(prefers-contrast: more\)\s*\{[\s\S]*?background:\s*Canvas/)
        })

        it('enforces isolation: isolate and strict z-index bounds (-1, 0, 1)', () => {
            expect(cssText).toContain('isolation: isolate')
            const zMatches = [...cssText.matchAll(/z-index:\s*(-?\d+)/g)].map((m) => Number(m[1]))
            expect(zMatches.length).toBeGreaterThan(0)
            for (const z of zMatches) {
                expect([-1, 0, 1]).toContain(z)
            }
        })
    })
})
