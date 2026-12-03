/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { expect, test } from '@playwright/test'
import { assertReducedMotion, emulateA11yMedia, mountFixture, setupPageGuard } from './helpers/harness'
import { MediaComponentGroups } from './helpers/media-catalog'

for (const group of MediaComponentGroups) {
    test(`prefers-reduced-motion: reduce suppresses transitions and animations for ${group.name}`, async ({ page }) => {
        const verifyGuard = setupPageGuard(page)
        const markup = group.entries.map((entry) => entry.markup).filter(Boolean).join('\n')

        await emulateA11yMedia(page, { reducedMotion: 'reduce' })
        await mountFixture(page, markup)

        for (const entry of group.entries) {
            await test.step(entry.tag, async () => {
                await assertReducedMotion(page, page.locator(entry.selector))
            })
        }

        verifyGuard()
    })
}

test('prefers-reduced-motion: reduce completes interactive state transitions immediately without lingering animations', async ({ page }) => {
    const verifyGuard = setupPageGuard(page)

    await emulateA11yMedia(page, { reducedMotion: 'reduce' })
    await mountFixture(
        page,
        `
        <mdc-checkbox id="cb" aria-label="Check"></mdc-checkbox>
        <mdc-switch id="sw" aria-label="Switch"></mdc-switch>
        <mdc-radio-button id="rb" name="g" value="1" aria-label="Radio"></mdc-radio-button>
        <mdc-toggle-button id="tb">Toggle</mdc-toggle-button>
        <mdc-toggle-icon-button id="tib" aria-label="Star"><mdc-icon>star</mdc-icon></mdc-toggle-icon-button>
        <mdc-accordion>
            <mdc-expansion-panel id="ep"><span slot="header">Header</span><div>Body</div></mdc-expansion-panel>
        </mdc-accordion>
        `,
    )

    await page.locator('#cb').click()
    await page.locator('#sw').click()
    await page.locator('#rb').click()
    await page.locator('#tb').click()
    await page.locator('#tib').click()
    await page.evaluate(() => {
        const panel = document.querySelector('#ep') as HTMLElement & { open: boolean }
        panel.open = true
    })

    await expect.poll(() => page.locator('#cb').evaluate((el) => (el as unknown as { checked: boolean }).checked)).toBe(true)
    await expect.poll(() => page.locator('#sw').evaluate((el) => (el as unknown as { selected: boolean }).selected)).toBe(true)
    await expect.poll(() => page.locator('#rb').evaluate((el) => (el as unknown as { checked: boolean }).checked)).toBe(true)
    await expect.poll(() => page.locator('#tb').evaluate((el) => (el as unknown as { checked: boolean }).checked)).toBe(true)
    await expect.poll(() => page.locator('#tib').evaluate((el) => (el as unknown as { checked: boolean }).checked)).toBe(true)
    await expect.poll(() => page.locator('#ep').evaluate((el) => (el as unknown as { open: boolean }).open)).toBe(true)

    const runningAnimations = await page.evaluate(() => {
        const active: string[] = []
        const collect = (root: Document | ShadowRoot): void => {
            for (const anim of root.getAnimations()) {
                if (anim.playState === 'running') {
                    const timing = anim.effect?.getComputedTiming()
                    const duration = typeof timing?.duration === 'number' ? timing.duration : 0
                    if (duration > 0) {
                        active.push(`${anim.id || 'anon'}:${duration}ms`)
                    }
                }
            }
            for (const el of root.querySelectorAll('*')) {
                if (el.shadowRoot) {
                    collect(el.shadowRoot)
                }
            }
        }
        collect(document)
        return active
    })

    expect(runningAnimations).toEqual([])
    verifyGuard()
})

test('prefers-reduced-motion: reduce opens and closes overlays immediately', async ({ page }) => {
    const verifyGuard = setupPageGuard(page)

    await emulateA11yMedia(page, { reducedMotion: 'reduce' })
    await mountFixture(
        page,
        `
        <mdc-basic-dialog id="dlg"><span slot="headline">Title</span><div slot="content">Body</div></mdc-basic-dialog>
        <mdc-bottom-sheet id="bs"><div>Sheet</div></mdc-bottom-sheet>
        <mdc-side-sheet id="ss"><div>Side</div></mdc-side-sheet>
        <button id="pop-btn">Anchor</button>
        <mdc-popover id="pop" for="pop-btn">Popover</mdc-popover>
        <mdc-snackbar-host><mdc-snackbar id="sb" message="Saved"></mdc-snackbar></mdc-snackbar-host>
        <button id="tt-btn">Tip</button>
        <mdc-tooltip id="tt" for="tt-btn">Tooltip</mdc-tooltip>
        <mdc-menu id="mn"><mdc-menu-item>One</mdc-menu-item></mdc-menu>
        `,
    )

    for (const selector of ['#dlg', '#bs', '#ss', '#pop', '#sb', '#tt', '#mn']) {
        await test.step(`open/close ${selector}`, async () => {
            await page.evaluate((sel) => {
                const el = document.querySelector(sel) as HTMLElement & { show?: () => unknown; open: boolean }
                if (typeof el.show === 'function') {
                    void el.show()
                } else {
                    el.open = true
                }
            }, selector)

            await expect.poll(() =>
                page.locator(selector).evaluate((el) => (el as unknown as { open: boolean }).open),
            ).toBe(true)

            await page.evaluate((sel) => {
                const el = document.querySelector(sel) as HTMLElement & { close?: () => unknown; open: boolean }
                if (typeof el.close === 'function') {
                    void el.close()
                } else {
                    el.open = false
                }
            }, selector)

            await expect.poll(() =>
                page.locator(selector).evaluate((el) => (el as unknown as { open: boolean }).open),
            ).toBe(false)
        })
    }

    verifyGuard()
})
