/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import { SpatialPanelDefinition } from './spatial-panel.definition'
import {
    SpatialDomOverlayTypes,
    SpatialElevationLevels,
    SpatialPanelShape,
    SpatialPanelTone,
} from './spatial-panel.interface'
import { SpatialPanelStyles } from './spatial-panel.style'

describe('SpatialPanelDefinition & Styles (node)', () => {
    it('defines all expected spatial-panel tokens', () => {
        expect(SpatialPanelDefinition['container-color']).toBeDefined()
        expect(SpatialPanelDefinition['xr-container-color']).toBeDefined()
        expect(SpatialPanelDefinition['content-color']).toBeDefined()
        expect(SpatialPanelDefinition['container-min-width']).toBe('280px')
        expect(SpatialPanelDefinition['container-min-height']).toBe('180px')
        expect(SpatialPanelDefinition['orbiter-offset']).toBe('20px')
        expect(
            (SpatialPanelDefinition['container-shape-start-start'] as Record<string, unknown>)['extra-large'],
        ).toBe('32px')
    })

    it('exposes valid enum tables', () => {
        expect(Object.values(SpatialPanelTone)).toContain('surface-container-low')
        expect(Object.values(SpatialPanelShape)).toEqual(['medium', 'large', 'extra-large', 'full'])
        expect(SpatialElevationLevels).toEqual([0, 1, 2, 3, 4, 5])
        expect(Object.values(SpatialDomOverlayTypes)).toEqual(['screen', 'floating', 'head-locked'])
    })

    it('includes accessibility and XR active CSS rules without var() fallbacks', () => {
        const cssText = SpatialPanelStyles.cssText
        expect(cssText).toContain(':host([xr-active])')
        expect(cssText).toContain('@media (prefers-reduced-motion: reduce)')
        expect(cssText).toContain('@media (forced-colors: active)')
        expect(cssText).toContain('@media (prefers-contrast: more)')
        expect(cssText).toContain('@media (prefers-contrast: less)')
        expect(cssText).not.toMatch(/var\(--_[^,)]+,/)
    })
})
