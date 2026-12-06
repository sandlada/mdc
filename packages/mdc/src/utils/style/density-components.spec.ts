/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { CSSResultGroup } from 'lit'
import { describe, expect, it } from 'vitest'
import { ButtonStyles } from '../../components/button/button.style'
import { ToggleButtonStyles } from '../../components/button/toggle-button.style'
import { ChipStyles } from '../../components/chip/chip.style'
import { DataTableStyles } from '../../components/data-table/data-table.style'
import { FieldStyles } from '../../components/field/field.style'
import { IconButtonStyles } from '../../components/icon-button/icon-button.style'
import { ListItemStyles } from '../../components/list/list-item.style'
import { NumberFieldStyles } from '../../components/number-field/number-field.style'
import { OtpInputStyles } from '../../components/otp-input/otp-input.style'
import { RatingStyles } from '../../components/rating/rating.style'
import { StepperStyles } from '../../components/stepper/stepper.style'
import { TabStyles } from '../../components/tabs/tab.style'
import { TreeItemStyles } from '../../components/tree-view/tree-item.style'
import { TreeViewStyles } from '../../components/tree-view/tree-view.style'

const flattenCss = (styles: CSSResultGroup): string => {
    if (Array.isArray(styles)) {
        return styles.map((item) => flattenCss(item)).join('\n')
    }
    return styles.cssText
}

const TargetStyleEntries = [
    { name: 'ButtonStyles', styles: ButtonStyles, hasTouchTarget: true, hasForcedColors: true },
    { name: 'ToggleButtonStyles', styles: ToggleButtonStyles, hasTouchTarget: true, hasForcedColors: true },
    { name: 'IconButtonStyles', styles: IconButtonStyles, hasTouchTarget: true, hasForcedColors: true },
    { name: 'FieldStyles', styles: FieldStyles, hasTouchTarget: false, hasForcedColors: true },
    { name: 'ListItemStyles', styles: ListItemStyles, hasTouchTarget: true, hasForcedColors: true },
    { name: 'DataTableStyles', styles: DataTableStyles, hasTouchTarget: false, hasForcedColors: true },
    { name: 'TabStyles', styles: TabStyles, hasTouchTarget: false, hasForcedColors: true },
    { name: 'ChipStyles', styles: ChipStyles, hasTouchTarget: true, hasForcedColors: true },
    { name: 'NumberFieldStyles', styles: NumberFieldStyles, hasTouchTarget: false, hasForcedColors: true },
    { name: 'OtpInputStyles', styles: OtpInputStyles, hasTouchTarget: false, hasForcedColors: true },
    { name: 'RatingStyles', styles: RatingStyles, hasTouchTarget: false, hasForcedColors: true },
    { name: 'StepperStyles', styles: StepperStyles, hasTouchTarget: false, hasForcedColors: true },
    { name: 'TreeItemStyles', styles: TreeItemStyles, hasTouchTarget: false, hasForcedColors: true },
    { name: 'TreeViewStyles', styles: TreeViewStyles, hasTouchTarget: false, hasForcedColors: true },
] as const

describe('Pure CSS --md-sys-density-scale across target components', () => {
    it.each(TargetStyleEntries)(
        '$name computes clamped --_density-scale and --_density-offset without private var() fallbacks',
        ({ name: _name, styles, hasTouchTarget, hasForcedColors }) => {
            const cssText = flattenCss(styles)

            expect(cssText).toContain('--_density-scale: clamp(-3, var(--md-sys-density-scale, 0), 0);')
            expect(cssText).toContain('--_density-offset: calc(var(--_density-scale) * 4px);')
            expect(cssText).toContain('var(--_density-offset)')
            expect(cssText).not.toMatch(/var\(--_density-[^)]*,/)
            expect(cssText).not.toContain('--md-sys-density-scale: 0;')

            if (hasTouchTarget) {
                expect(cssText).toContain('.touch-target')
            }
            if (hasForcedColors) {
                expect(cssText).toContain('@media (forced-colors: active)')
            }
        },
    )

    it('applies density scaling to button and icon-button shapes, focus rings, and 48px touch targets', () => {
        for (const styles of [ButtonStyles, ToggleButtonStyles, IconButtonStyles]) {
            const cssText = flattenCss(styles)
            expect(cssText).toContain('max(20px, calc(var(--_small-container-height) + var(--_density-offset)))')
            expect(cssText).toContain('height: max(48px, 100%)')
            expect(cssText).toContain('--mdc-focus-ring-shape-start-start')
        }
    })

    it('applies density scaling to field height, multiline min-height, and vertical padding', () => {
        const cssText = flattenCss(FieldStyles)
        expect(cssText).toContain('height: max(40px, calc(var(--_container-height) + var(--_density-offset)))')
        expect(cssText).toContain('min-height: max(40px, calc(var(--_container-height) + var(--_density-offset)))')
        expect(cssText).toContain('padding-block-start: max(0px, calc(var(--_container-padding-block-start) + var(--_density-offset) / 2))')
        expect(cssText).toContain('padding-block-end: max(0px, calc(var(--_container-padding-block-end) + var(--_density-offset) / 2))')
    })

    it('applies density scaling to list-item heights and block padding while preserving 48px touch-target', () => {
        const cssText = flattenCss(ListItemStyles)
        expect(cssText).toContain('min-height: max(40px, calc(var(--_one-line-container-height) + var(--_density-offset)))')
        expect(cssText).toContain('min-height: max(48px, calc(var(--_two-line-container-height) + var(--_density-offset)))')
        expect(cssText).toContain('min-height: max(64px, calc(var(--_three-line-container-height) + var(--_density-offset)))')
        expect(cssText).toContain('height: var(--_min-touch-target-size)')
    })

    it('applies density scaling to data-table toolbar, header, and row heights', () => {
        const cssText = flattenCss(DataTableStyles)
        expect(cssText).toContain('min-height: max(48px, calc(var(--_toolbar-height) + var(--_density-offset)))')
        expect(cssText).toContain('height: max(32px, calc(var(--_resolved-header-height) + var(--_density-offset)))')
        expect(cssText).toContain('height: max(28px, calc(var(--_resolved-row-height) + var(--_density-offset)))')
    })

    it('applies density scaling to tab container heights and chip container height', () => {
        const tabCss = flattenCss(TabStyles)
        expect(tabCss).toContain('height: max(36px, calc(var(--_container-height) + var(--_density-offset)))')
        expect(tabCss).toContain('height: max(36px, calc(var(--_with-icon-and-label-text-container-height) + var(--_density-offset)))')

        const chipCss = flattenCss(ChipStyles)
        expect(chipCss).toContain('height: max(20px, calc(var(--_container-height) + var(--_density-offset)))')
        expect(chipCss).toContain('height: var(--_min-touch-target-size)')
    })
})
