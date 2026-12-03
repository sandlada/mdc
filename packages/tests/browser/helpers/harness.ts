/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { expect, type CDPSession, type Locator, type Page } from '@playwright/test'

export interface A11yMediaOptions {
    colorScheme?: 'light' | 'dark' | 'no-preference' | null
    forcedColors?: 'active' | 'none' | null
    contrast?: 'no-preference' | 'more' | 'less' | null
    reducedMotion?: 'reduce' | 'no-preference' | null
    reducedTransparency?: 'reduce' | 'no-preference' | null
}

const CdpSessions = new WeakMap<Page, CDPSession>()
const FaviconGuardedPages = new WeakSet<Page>()

async function ensureFaviconRoute(page: Page): Promise<void> {
    if (FaviconGuardedPages.has(page)) {
        return
    }
    FaviconGuardedPages.add(page)
    await page.route('**/favicon.ico', (route) => route.fulfill({ status: 204, body: '' }))
}

async function getCdpSession(page: Page): Promise<CDPSession> {
    let session = CdpSessions.get(page)
    if (!session) {
        session = await page.context().newCDPSession(page)
        CdpSessions.set(page, session)
    }
    return session
}

export function setupPageGuard(page: Page): () => void {
    const errors: string[] = []

    const onConsole = (message: { type: () => string; text: () => string }) => {
        if (message.type() === 'error') {
            errors.push(`console.error: ${message.text()}`)
        }
    }

    const onPageError = (error: Error) => {
        errors.push(`pageerror: ${error.message}`)
    }

    const attachUnhandledRejectionGuard = () => {
        const key = '__mdcUnhandledRejectionGuardAttached'
        const win = window as unknown as Record<string, boolean>
        if (win[key]) {
            return
        }
        win[key] = true
        window.addEventListener('unhandledrejection', (event) => {
            const reason = event.reason instanceof Error ? event.reason.message : String(event.reason)
            console.error(`[unhandledrejection] ${reason}`)
        })
    }

    page.on('console', onConsole)
    page.on('pageerror', onPageError)
    void ensureFaviconRoute(page)
    void page.addInitScript(attachUnhandledRejectionGuard)
    void page.evaluate(attachUnhandledRejectionGuard).catch(() => {
        // Ignore if the page is currently navigating or not yet ready.
    })

    return () => {
        page.off('console', onConsole)
        page.off('pageerror', onPageError)
        expect(errors, `Unexpected page errors:\n${errors.join('\n')}`).toEqual([])
    }
}

export async function mountFixture(page: Page, markup: string): Promise<void> {
    await ensureFaviconRoute(page)
    await page.goto('/a11y-test.html')
    await page.evaluate(async (html) => {
        const baseImportsUrl = '/shared/base-imports.ts'
        await import(baseImportsUrl)
        document.body.innerHTML = html

        const collectTags = (root: ParentNode, tags: Set<string>): void => {
            for (const element of root.querySelectorAll('*')) {
                const tag = element.tagName.toLowerCase()
                if (tag.startsWith('mdc-')) {
                    tags.add(tag)
                }
                if (element.shadowRoot) {
                    collectTags(element.shadowRoot, tags)
                }
            }
        }

        const tags = new Set<string>()
        collectTags(document.body, tags)
        await Promise.all(Array.from(tags, (tag) => customElements.whenDefined(tag)))

        const pendingUpdates: Array<Promise<unknown>> = []
        for (const element of document.body.querySelectorAll('*')) {
            if (element.tagName.toLowerCase().startsWith('mdc-') && 'updateComplete' in element) {
                pendingUpdates.push((element as unknown as { updateComplete: Promise<boolean> }).updateComplete)
            }
        }
        await Promise.all(pendingUpdates)
    }, markup)
}

export async function emulateA11yMedia(page: Page, opts: A11yMediaOptions): Promise<void> {
    const playwrightContrast = opts.contrast === 'less' ? undefined : opts.contrast

    await page.emulateMedia({
        colorScheme: opts.colorScheme,
        forcedColors: opts.forcedColors,
        contrast: playwrightContrast,
        reducedMotion: opts.reducedMotion,
    })

    const cdpFeatures: Array<{ name: string; value: string }> = []
    if (opts.contrast === 'less') {
        cdpFeatures.push({ name: 'prefers-contrast', value: 'less' })
    }
    if (opts.reducedTransparency !== undefined && opts.reducedTransparency !== null) {
        cdpFeatures.push({ name: 'prefers-reduced-transparency', value: opts.reducedTransparency })
    }

    if (cdpFeatures.length > 0 || opts.reducedTransparency === null) {
        const session = await getCdpSession(page)
        await session.send('Emulation.setEmulatedMedia', { features: cdpFeatures })
    }
}

export async function assertReducedMotion(page: Page, locator: Locator): Promise<void> {
    await emulateA11yMedia(page, { reducedMotion: 'reduce' })

    const matches = await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    expect(matches).toBe(true)

    const violations = await locator.evaluate((root) => {
        const parseDurationsMs = (value: string): number[] =>
            value
                .split(',')
                .map((part) => part.trim())
                .filter(Boolean)
                .map((part) => (part.endsWith('ms') ? Number.parseFloat(part) : Number.parseFloat(part) * 1000))

        const results: string[] = []
        const visit = (node: Element): void => {
            const style = getComputedStyle(node)
            const transitionDurations = parseDurationsMs(style.transitionDuration)
            if (transitionDurations.some((ms) => ms > 0)) {
                results.push(`${node.tagName.toLowerCase()} transitionDuration=${style.transitionDuration}`)
            }
            if (style.animationName !== 'none') {
                const animationDurations = parseDurationsMs(style.animationDuration)
                if (animationDurations.some((ms) => ms > 0)) {
                    results.push(`${node.tagName.toLowerCase()} animation=${style.animationName} ${style.animationDuration}`)
                }
            }
            if (node.shadowRoot) {
                for (const child of node.shadowRoot.querySelectorAll('*')) {
                    visit(child)
                }
            }
        }
        visit(root)
        return results
    })

    expect(violations, `Non-zero motion found under prefers-reduced-motion: reduce`).toEqual([])
}

export async function assertForcedColors(page: Page, locator: Locator): Promise<void> {
    await emulateA11yMedia(page, { forcedColors: 'active' })

    const matches = await page.evaluate(() => window.matchMedia('(forced-colors: active)').matches)
    expect(matches).toBe(true)

    await expect(locator).toBeVisible()
}

export async function assertContrastMode(page: Page, locator: Locator, mode: 'more' | 'less'): Promise<void> {
    await emulateA11yMedia(page, { contrast: mode })

    const matches = await page.evaluate(
        (expectedMode) => window.matchMedia(`(prefers-contrast: ${expectedMode})`).matches,
        mode,
    )
    expect(matches).toBe(true)

    await expect(locator).toBeVisible()
}
