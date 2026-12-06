/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { expect, test, type Page } from '@playwright/test'
import { emulateA11yMedia, mountFixture, setupPageGuard } from './helpers/harness'
import { MediaComponentGroups } from './helpers/media-catalog'

const RepresentativeTags = new Set([
    'mdc-button',
    'mdc-toggle-button',
    'mdc-icon-button',
    'mdc-fab',
    'mdc-segmented-button-set',
    'mdc-checkbox',
    'mdc-radio-button',
    'mdc-switch',
    'mdc-slider',
    'mdc-text-field',
    'mdc-select',
    'mdc-chip-set',
    'mdc-appbar',
    'mdc-breadcrumbs',
    'mdc-navigation-bar',
    'mdc-tabs',
    'mdc-pagination',
    'mdc-avatar',
    'mdc-badge',
    'mdc-card',
    'mdc-divider',
    'mdc-list',
    'mdc-progress-indicator',
    'mdc-typography',
])

function buildRepresentativeFixture(dir: 'ltr' | 'rtl'): string {
    const sections = MediaComponentGroups.map((group) => {
        const items = group.entries
            .filter((entry) => RepresentativeTags.has(entry.tag) && entry.markup.length > 0)
            .map((entry) => `<div class="snap-item" data-tag="${entry.tag}">${entry.markup}</div>`)
            .join('\n')

        if (!items) {
            return ''
        }

        return `
            <section class="snap-group" data-group="${group.name}">
                <div class="snap-items">${items}</div>
            </section>
        `
    })
        .filter(Boolean)
        .join('\n')

    return `
        <style>
            html, body {
                margin: 0;
                padding: 0;
                background: var(--md-sys-color-background, #f9f9f9);
                color: var(--md-sys-color-on-background, #1b1b1b);
                caret-color: transparent;
            }
            #snapshot-stage {
                width: 760px;
                padding: 20px;
                display: flex;
                flex-direction: column;
                gap: 16px;
                background: var(--md-sys-color-surface, #f9f9f9);
                color: var(--md-sys-color-on-surface, #1b1b1b);
            }
            .snap-group {
                padding: 12px;
                border: 1px solid var(--md-sys-color-outline-variant, #c6c6c6);
                border-radius: 12px;
                background: var(--md-sys-color-surface-container-low, #f3f3f3);
            }
            .snap-items {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 12px;
            }
            .snap-item {
                display: inline-flex;
                align-items: center;
            }
        </style>
        <main id="snapshot-stage" dir="${dir}">
            ${sections}
        </main>
    `
}

async function mountVisualStage(page: Page, dir: 'ltr' | 'rtl' = 'ltr'): Promise<void> {
    await page.setViewportSize({ width: 900, height: 1000 })
    await mountFixture(page, buildRepresentativeFixture(dir))

    await page.evaluate(async (direction) => {
        document.documentElement.dir = direction

        if (!document.querySelector('link[data-mdc-visual-styles]')) {
            const link = document.createElement('link')
            link.rel = 'stylesheet'
            link.href = '/shared/styles.css'
            link.setAttribute('data-mdc-visual-styles', 'true')
            await new Promise<void>((resolve, reject) => {
                link.addEventListener('load', () => resolve(), { once: true })
                link.addEventListener('error', () => reject(new Error('Failed to load /shared/styles.css')), { once: true })
                document.head.appendChild(link)
            })
        }

        await document.fonts.ready

        const waitFrames = () =>
            new Promise<void>((resolve) => {
                requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
            })
        await waitFrames()
    }, dir)
}

interface VisualScenario {
    name: string
    snapshotName: string
    dir: 'ltr' | 'rtl'
    media: Parameters<typeof emulateA11yMedia>[1]
}

const VisualScenarios: VisualScenario[] = [
    {
        name: 'Light mode',
        snapshotName: 'representative-light.png',
        dir: 'ltr',
        media: {
            colorScheme: 'light',
            forcedColors: 'none',
            contrast: 'no-preference',
            reducedMotion: 'reduce',
        },
    },
    {
        name: 'Dark mode',
        snapshotName: 'representative-dark.png',
        dir: 'ltr',
        media: {
            colorScheme: 'dark',
            forcedColors: 'none',
            contrast: 'no-preference',
            reducedMotion: 'reduce',
        },
    },
    {
        name: 'High-Contrast (prefers-contrast: more)',
        snapshotName: 'representative-high-contrast.png',
        dir: 'ltr',
        media: {
            colorScheme: 'light',
            forcedColors: 'none',
            contrast: 'more',
            reducedMotion: 'reduce',
        },
    },
    {
        name: 'Forced-Colors (forced-colors: active)',
        snapshotName: 'representative-forced-colors.png',
        dir: 'ltr',
        media: {
            colorScheme: 'light',
            forcedColors: 'active',
            contrast: 'no-preference',
            reducedMotion: 'reduce',
        },
    },
    {
        name: 'RTL (dir="rtl")',
        snapshotName: 'representative-rtl.png',
        dir: 'rtl',
        media: {
            colorScheme: 'light',
            forcedColors: 'none',
            contrast: 'no-preference',
            reducedMotion: 'reduce',
        },
    },
]

test.describe('Visual regression snapshots', () => {
    let cleanupGuard: (() => void) | undefined

    test.beforeEach(({ page }) => {
        cleanupGuard = setupPageGuard(page)
    })

    test.afterEach(() => {
        cleanupGuard?.()
    })

    for (const scenario of VisualScenarios) {
        test(`${scenario.name} matches baseline snapshot`, async ({ page }) => {
            await emulateA11yMedia(page, scenario.media)
            await mountVisualStage(page, scenario.dir)

            const stage = page.locator('#snapshot-stage')
            await expect(stage).toBeVisible()

            await expect(stage).toHaveScreenshot(scenario.snapshotName, {
                animations: 'disabled',
                caret: 'hide',
                maxDiffPixelRatio: 0.01,
            })
        })
    }
})
