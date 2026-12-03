/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { expect, test } from '@playwright/test'
import { assertContrastMode, emulateA11yMedia, mountFixture, setupPageGuard } from './helpers/harness'
import { MediaComponentGroups } from './helpers/media-catalog'

for (const group of MediaComponentGroups) {
    test(`prefers-contrast: more and less render ${group.name} cleanly without errors`, async ({ page }) => {
        const verifyGuard = setupPageGuard(page)
        const markup = group.entries.map((entry) => entry.markup).filter(Boolean).join('\n')

        await mountFixture(page, markup)

        for (const mode of ['more', 'less'] as const) {
            await emulateA11yMedia(page, { contrast: mode })
            for (const entry of group.entries) {
                if (entry.visibleByDefault !== false) {
                    await test.step(`${mode}:${entry.tag}`, async () => {
                        await assertContrastMode(page, page.locator(entry.selector), mode)
                    })
                }
            }
        }

        verifyGuard()
    })
}

test('prefers-contrast: more applies high-contrast borders/outlines and forced-colors: active takes precedence', async ({ page }) => {
    const verifyGuard = setupPageGuard(page)

    await mountFixture(
        page,
        `
        <mdc-button id="btn" variant="outlined">Action</mdc-button>
        <mdc-button id="btn-dis" variant="filled" disabled>Disabled</mdc-button>
        <mdc-icon-button id="ibtn" variant="outlined" aria-label="Star"><mdc-icon>star</mdc-icon></mdc-icon-button>
        <mdc-checkbox id="cb" aria-label="Check"></mdc-checkbox>
        <mdc-switch id="sw" aria-label="Switch"></mdc-switch>
        <mdc-radio-button id="rb" name="g" value="1" aria-label="Radio"></mdc-radio-button>
        <mdc-text-field id="tf" label="Name" variant="outlined"></mdc-text-field>
        <mdc-chip-set><mdc-chip id="chip" label="Filter"></mdc-chip></mdc-chip-set>
        <mdc-card id="card" variant="outlined" style="width: 120px; height: 60px;">Card</mdc-card>
        <mdc-divider id="div"></mdc-divider>
        `,
    )

    // Verify prefers-contrast: more produces visible non-transparent borders/outlines
    await emulateA11yMedia(page, { contrast: 'more', forcedColors: 'none' })
    const moreContrastCheck = await page.evaluate(() => {
        const isNonTransparent = (c: string) => c !== '' && c !== 'transparent' && c !== 'rgba(0, 0, 0, 0)'
        const selectors = ['#btn', '#ibtn', '#cb', '#sw', '#rb', '#tf', '#chip', '#card']
        const missing: string[] = []
        for (const sel of selectors) {
            const el = document.querySelector(sel)
            if (!el?.shadowRoot) {
                missing.push(sel)
                continue
            }
            let found = false
            for (const child of el.shadowRoot.querySelectorAll('*')) {
                const s = getComputedStyle(child)
                const hasBorder =
                    (Number.parseFloat(s.borderTopWidth) > 0 && isNonTransparent(s.borderTopColor)) ||
                    (Number.parseFloat(s.borderBottomWidth) > 0 && isNonTransparent(s.borderBottomColor)) ||
                    (Number.parseFloat(s.borderLeftWidth) > 0 && isNonTransparent(s.borderLeftColor)) ||
                    (Number.parseFloat(s.borderRightWidth) > 0 && isNonTransparent(s.borderRightColor))
                const hasOutline = Number.parseFloat(s.outlineWidth) > 0 && isNonTransparent(s.outlineColor)
                if (hasBorder || hasOutline) {
                    found = true
                    break
                }
            }
            if (!found) {
                missing.push(sel)
            }
        }
        return missing
    })
    expect(moreContrastCheck, 'Elements missing visible border/outline under prefers-contrast: more').toEqual([])

    // Verify prefers-contrast: less matches and keeps components visible
    await emulateA11yMedia(page, { contrast: 'less', forcedColors: 'none' })
    expect(await page.evaluate(() => window.matchMedia('(prefers-contrast: less)').matches)).toBe(true)

    // When combined with forced-colors: active, forced-colors wins
    for (const contrast of ['more', 'less'] as const) {
        await emulateA11yMedia(page, { forcedColors: 'active', contrast })
        const state = await page.evaluate(() => {
            const fc = window.matchMedia('(forced-colors: active)').matches
            const btnDis = document.querySelector('#btn-dis')!
            const ripple = document.querySelector('#btn')?.shadowRoot?.querySelector('mdc-ripple')
            return {
                fc,
                disabledOpacity: getComputedStyle(btnDis).opacity,
                rippleDisplay: ripple ? getComputedStyle(ripple).display : 'none',
            }
        })
        expect(state.fc).toBe(true)
        expect(state.disabledOpacity).toBe('1')
        expect(state.rippleDisplay).toBe('none')
    }

    verifyGuard()
})
