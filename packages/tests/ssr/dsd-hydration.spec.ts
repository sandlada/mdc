/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { execFileSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { setupPageGuard } from '../browser/helpers/harness'

const CurrentDir = dirname(fileURLToPath(import.meta.url))
const RenderHelperPath = resolve(CurrentDir, 'ssr-render-helper.ts')
const HydrateSupportRealPath = realpathSync(
    resolve(CurrentDir, '../node_modules/@lit-labs/ssr-client/development/lit-element-hydrate-support.js'),
)
const HydrateSupportFsUrl = `/@fs/${HydrateSupportRealPath.replace(/\\/g, '/')}`
const BuiltComponentEntries = [
    'badge',
    'card',
    'checkbox',
    'chip',
    'divider',
    'icon',
    'progress-indicator',
    'radio-button',
    'slider',
    'switch',
    'tabs',
    'text-field',
    'typography',
].map((name) => `/@fs/${resolve(CurrentDir, '../../mdc/build/components', name, 'index.js').replace(/\\/g, '/')}`)

const HydrationMarkup = `
    <div id="ssr-stage" style="padding: 20px; display: flex; flex-wrap: wrap; gap: 16px; align-items: center;">
        <mdc-badge id="ssr-badge" value="5"></mdc-badge>
        <mdc-card id="ssr-card" variant="outlined" style="width: 120px; height: 60px;">SSR Card</mdc-card>
        <mdc-checkbox id="ssr-cb" aria-label="Accept"></mdc-checkbox>
        <mdc-chip id="ssr-chip" label="Filter"></mdc-chip>
        <mdc-divider id="ssr-div" style="width: 120px;"></mdc-divider>
        <mdc-icon id="ssr-icon">home</mdc-icon>
        <mdc-progress-indicator id="ssr-prog" value="0.5" style="width: 140px;"></mdc-progress-indicator>
        <mdc-radio-button id="ssr-rb" name="opt" value="1" aria-label="Option 1"></mdc-radio-button>
        <mdc-slider id="ssr-slider" value="40" aria-label="Volume"></mdc-slider>
        <mdc-switch id="ssr-switch" aria-label="Enable"></mdc-switch>
        <mdc-tabs id="ssr-tabs" active-tab-index="0">
            <mdc-tab id="ssr-tab-1">First</mdc-tab>
            <mdc-tab id="ssr-tab-2">Second</mdc-tab>
        </mdc-tabs>
        <mdc-text-field id="ssr-tf" label="Email" variant="outlined"></mdc-text-field>
        <mdc-typography id="ssr-typo" variant="body-medium">Hello SSR</mdc-typography>
    </div>
`

function renderSsrBodyHtml(markup: string): string {
    const encoded = Buffer.from(markup, 'utf8').toString('base64')
    const raw = execFileSync(process.execPath, [RenderHelperPath, encoded], {
        cwd: resolve(CurrentDir, '..'),
        encoding: 'utf8',
    })
    const parsed = JSON.parse(raw) as { rendered: string }
    return parsed.rendered
}

const HydratedSelectors = [
    '#ssr-badge',
    '#ssr-card',
    '#ssr-cb',
    '#ssr-chip',
    '#ssr-icon',
    '#ssr-prog',
    '#ssr-rb',
    '#ssr-slider',
    '#ssr-switch',
    '#ssr-tabs',
    '#ssr-tab-1',
    '#ssr-tab-2',
    '#ssr-tf',
    '#ssr-typo',
]

test('Declarative Shadow DOM renders before JS upgrade and hydrates without errors or layout collapse', async ({ page }) => {
    const verifyGuard = setupPageGuard(page)
    const ssrBody = renderSsrBodyHtml(HydrationMarkup)
    expect(ssrBody).toMatch(/<template\b[^>]*\bshadowrootmode="open"/)

    const documentHtml = `<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8" />
    <title>SSR DSD Hydration Test</title>
    <link rel="stylesheet" href="/shared/styles.css" />
</head>
<body>
    ${ssrBody}
</body>
</html>`

    await page.route('**/ssr-hydration-test.html', async (route) => {
        await route.fulfill({
            status: 200,
            contentType: 'text/html; charset=utf-8',
            body: documentHtml,
        })
    })

    await page.goto('/ssr-hydration-test.html', { waitUntil: 'domcontentloaded' })

    // 1. Pre-upgrade check: Chromium parsed DSD into real shadowRoots before any component JS ran
    const preUpgrade = await page.evaluate((selectors) => {
        return selectors.map((selector) => {
            const el = document.querySelector(selector)
            const rect = el?.getBoundingClientRect()
            return {
                selector,
                defined: el ? customElements.get(el.tagName.toLowerCase()) !== undefined : false,
                hasShadowRoot: Boolean(el?.shadowRoot),
                shadowChildCount: el?.shadowRoot?.children.length ?? 0,
                width: rect?.width ?? 0,
                height: rect?.height ?? 0,
            }
        })
    }, HydratedSelectors)

    for (const item of preUpgrade) {
        expect(item.defined, `${item.selector} should not be upgraded yet`).toBe(false)
        expect(item.hasShadowRoot, `${item.selector} must have native DSD shadowRoot before JS`).toBe(true)
        expect(item.shadowChildCount, `${item.selector} DSD shadowRoot must have parsed content`).toBeGreaterThan(0)
        expect(item.width, `${item.selector} width before hydration`).toBeGreaterThan(0)
        expect(item.height, `${item.selector} height before hydration`).toBeGreaterThan(0)
    }

    // 2. Load Lit hydration support and built component modules (matching SSR build) and verify seamless hydration
    await page.evaluate(async ({ selectors, hydrateSupportUrl, componentUrls }) => {
        await import(hydrateSupportUrl)
        for (const url of componentUrls) {
            await import(url)
        }
        const tags = new Set<string>()
        for (const selector of selectors) {
            const el = document.querySelector(selector)
            if (el) {
                tags.add(el.tagName.toLowerCase())
            }
        }
        await Promise.all(Array.from(tags, (tag) => customElements.whenDefined(tag)))
        const updates: Array<Promise<unknown>> = []
        for (const selector of selectors) {
            const el = document.querySelector(selector)
            if (el && 'updateComplete' in el) {
                updates.push((el as unknown as { updateComplete: Promise<boolean> }).updateComplete)
            }
        }
        await Promise.all(updates)
    }, { selectors: HydratedSelectors, hydrateSupportUrl: HydrateSupportFsUrl, componentUrls: BuiltComponentEntries })

    const postHydration = await page.evaluate((selectors) => {
        return selectors.map((selector) => {
            const el = document.querySelector(selector)
            const rect = el?.getBoundingClientRect()
            return {
                selector,
                defined: el ? customElements.get(el.tagName.toLowerCase()) !== undefined : false,
                hasShadowRoot: Boolean(el?.shadowRoot),
                shadowChildCount: el?.shadowRoot?.children.length ?? 0,
                width: rect?.width ?? 0,
                height: rect?.height ?? 0,
            }
        })
    }, HydratedSelectors)

    for (const item of postHydration) {
        expect(item.defined, `${item.selector} should be upgraded after hydration`).toBe(true)
        expect(item.hasShadowRoot, `${item.selector} should keep shadowRoot after hydration`).toBe(true)
        expect(item.shadowChildCount, `${item.selector} should have rendered shadow DOM`).toBeGreaterThan(0)
        expect(item.width, `${item.selector} should not collapse after hydration`).toBeGreaterThan(0)
        expect(item.height, `${item.selector} should not collapse after hydration`).toBeGreaterThan(0)
    }

    // 3. Verify in-place hydration did not duplicate shadow DOM controls, and controls respond interactively
    const inputCounts = await page.evaluate(() => ({
        switchInputs: document.querySelector('#ssr-switch')?.shadowRoot?.querySelectorAll('#input').length ?? 0,
        checkboxInputs: document.querySelector('#ssr-cb')?.shadowRoot?.querySelectorAll('input').length ?? 0,
    }))
    expect(inputCounts.switchInputs).toBe(1)
    expect(inputCounts.checkboxInputs).toBe(1)

    await page.locator('#ssr-switch').click()
    await expect(page.locator('#ssr-switch')).toHaveJSProperty('selected', true)

    await page.locator('#ssr-cb').click()
    await expect(page.locator('#ssr-cb')).toHaveJSProperty('checked', true)

    await page.locator('#ssr-rb').click()
    await expect(page.locator('#ssr-rb')).toHaveJSProperty('checked', true)

    const tfInput = page.locator('#ssr-tf input')
    await tfInput.fill('hello@example.com')
    await expect(page.locator('#ssr-tf')).toHaveJSProperty('value', 'hello@example.com')

    verifyGuard()
})
