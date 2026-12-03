/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { expect, test } from '@playwright/test'
import { assertForcedColors, emulateA11yMedia, mountFixture, setupPageGuard } from './helpers/harness'
import { MediaComponentGroups } from './helpers/media-catalog'

for (const group of MediaComponentGroups) {
    test(`forced-colors: active upgrades and renders ${group.name} without errors`, async ({ page }) => {
        const verifyGuard = setupPageGuard(page)
        const markup = group.entries.map((entry) => entry.markup).filter(Boolean).join('\n')

        await emulateA11yMedia(page, { forcedColors: 'active' })
        await mountFixture(page, markup)

        for (const entry of group.entries) {
            await test.step(entry.tag, async () => {
                const isDefined = await page.evaluate((tag) => customElements.get(tag) !== undefined, entry.tag)
                expect(isDefined, `${entry.tag} should be defined`).toBe(true)

                if (entry.visibleByDefault !== false) {
                    await assertForcedColors(page, page.locator(entry.selector))
                }
            })
        }

        verifyGuard()
    })
}

test('forced-colors: active exposes visible borders, outlines, and system colors across interactive, selected, disabled, and focused states', async ({ page }) => {
    const verifyGuard = setupPageGuard(page)

    await emulateA11yMedia(page, { forcedColors: 'active' })
    await mountFixture(
        page,
        `
        <mdc-button id="btn" variant="filled">Button</mdc-button>
        <mdc-button id="btn-dis" variant="filled" disabled>Disabled</mdc-button>
        <mdc-toggle-button id="tbtn" variant="outlined" checked>Selected</mdc-toggle-button>
        <mdc-icon-button id="ibtn" variant="filled" aria-label="Icon"><mdc-icon>favorite</mdc-icon></mdc-icon-button>
        <mdc-icon-button id="ibtn-dis" variant="filled" disabled aria-label="Disabled Icon"><mdc-icon>favorite</mdc-icon></mdc-icon-button>
        <mdc-fab id="fab" aria-label="Fab"><mdc-icon slot="icon">add</mdc-icon></mdc-fab>
        <mdc-checkbox id="cb" checked aria-label="Checked"></mdc-checkbox>
        <mdc-checkbox id="cb-dis" disabled aria-label="Disabled"></mdc-checkbox>
        <mdc-radio-button id="rb" name="r" value="1" checked aria-label="Radio"></mdc-radio-button>
        <mdc-switch id="sw" selected aria-label="Switch"></mdc-switch>
        <mdc-switch id="sw-dis" disabled aria-label="Disabled Switch"></mdc-switch>
        <mdc-slider id="sl" value="50" aria-label="Slider"></mdc-slider>
        <mdc-text-field id="tf" label="Field" variant="outlined"></mdc-text-field>
        <mdc-chip-set><mdc-chip id="chip" label="Chip" selected></mdc-chip></mdc-chip-set>
        <mdc-segmented-button-set><mdc-segmented-button id="seg" selected>One</mdc-segmented-button></mdc-segmented-button-set>
        <mdc-tabs active-tab-index="0"><mdc-tab id="tab">Tab</mdc-tab></mdc-tabs>
        <mdc-card id="card" variant="outlined" style="width: 120px; height: 60px;">Card</mdc-card>
        <mdc-divider id="div"></mdc-divider>
        `,
    )

    const selectorsWithVisibleGeometry = [
        '#btn',
        '#btn-dis',
        '#tbtn',
        '#ibtn',
        '#ibtn-dis',
        '#fab',
        '#cb',
        '#cb-dis',
        '#rb',
        '#sw',
        '#sw-dis',
        '#sl',
        '#tf',
        '#chip',
        '#seg',
        '#tab',
        '#card',
        '#div',
    ]

    for (const selector of selectorsWithVisibleGeometry) {
        await test.step(`visible border/outline/fill in forced-colors for ${selector}`, async () => {
            const hasVisibleForcedColorCue = await page.locator(selector).evaluate((el) => {
                const isNonTransparent = (color: string) =>
                    color !== '' && color !== 'transparent' && color !== 'rgba(0, 0, 0, 0)'

                const inspect = (node: Element): boolean => {
                    const style = getComputedStyle(node)
                    const hasBorder =
                        (Number.parseFloat(style.borderTopWidth) > 0 && isNonTransparent(style.borderTopColor)) ||
                        (Number.parseFloat(style.borderBottomWidth) > 0 && isNonTransparent(style.borderBottomColor)) ||
                        (Number.parseFloat(style.borderLeftWidth) > 0 && isNonTransparent(style.borderLeftColor)) ||
                        (Number.parseFloat(style.borderRightWidth) > 0 && isNonTransparent(style.borderRightColor))
                    const hasOutline = Number.parseFloat(style.outlineWidth) > 0 && isNonTransparent(style.outlineColor)
                    const hasBg = isNonTransparent(style.backgroundColor)
                    if (hasBorder || hasOutline || hasBg) {
                        return true
                    }
                    if (node.shadowRoot) {
                        for (const child of node.shadowRoot.querySelectorAll('*')) {
                            if (inspect(child)) {
                                return true
                            }
                        }
                    }
                    return false
                }

                return inspect(el)
            })

            expect(hasVisibleForcedColorCue, `${selector} must expose visible border/outline/background in forced-colors`).toBe(true)
        })
    }

    // Disabled controls must not rely on low opacity in forced-colors mode
    for (const disabledSelector of ['#btn-dis', '#ibtn-dis', '#cb-dis', '#sw-dis']) {
        const opacity = await page.locator(disabledSelector).evaluate((el) => getComputedStyle(el).opacity)
        expect(opacity, `${disabledSelector} host opacity should remain 1 in forced-colors`).toBe('1')
    }

    // Focused state exposes visible focus-ring or outline
    await page.locator('#btn').focus()
    await page.keyboard.press('Tab')
    const focusedHasIndicator = await page.evaluate(() => {
        const active = document.activeElement
        if (!active?.shadowRoot) {
            return false
        }
        const ring = active.shadowRoot.querySelector('mdc-focus-ring')
        if (ring) {
            const ringStyle = getComputedStyle(ring)
            if (ringStyle.display !== 'none' && ringStyle.visibility !== 'hidden') {
                return true
            }
        }
        for (const el of active.shadowRoot.querySelectorAll('*')) {
            const s = getComputedStyle(el)
            if (Number.parseFloat(s.outlineWidth) > 0 && s.outlineStyle !== 'none') {
                return true
            }
        }
        return false
    })
    expect(focusedHasIndicator).toBe(true)

    verifyGuard()
})
