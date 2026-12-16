/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { setupPageGuard } from './helpers/harness'

interface LitUpdatableElement extends HTMLElement {
    readonly updateComplete?: Promise<boolean>
}

interface TagLifecycleReport {
    tag: string
    defined: boolean
    createAttrs: string[]
    createChildCount: number
    connectedAfterAppend: boolean
    disconnectedAfterRemove: boolean
    reconnectedAfterReappend: boolean
    secondAttrs: string[]
    secondChildCount: number
    secondConnected: boolean
    clonedConnected: boolean
    error: string | null
}

function discoverDeclaredMdcTags(): string[] {
    const currentDir = dirname(fileURLToPath(import.meta.url))
    const componentsRoot = resolve(currentDir, '../../mdc/src/components')
    const tags = new Set<string>()
    const pattern = /@customElement\(\s*['"](mdc-[a-z0-9-]+)['"]\s*\)/g

    const walk = (dir: string): void => {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
            const fullPath = join(dir, entry.name)
            if (entry.isDirectory()) {
                if (entry.name === 'demo' || entry.name === 'node_modules') {
                    continue
                }
                walk(fullPath)
                continue
            }
            if (!entry.name.endsWith('.ts') || entry.name.endsWith('.spec.ts')) {
                continue
            }
            const source = readFileSync(fullPath, 'utf8')
            for (const match of source.matchAll(pattern)) {
                if (match[1]) {
                    tags.add(match[1])
                }
            }
        }
    }

    walk(componentsRoot)
    return Array.from(tags).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

const DeclaredMdcTags = discoverDeclaredMdcTags()

test.describe('Custom Elements lifecycle conformance across all mdc-* components', () => {
    let cleanupGuard: (() => void) | undefined

    test.beforeEach(async ({ page }) => {
        cleanupGuard = setupPageGuard(page)
    })

    test.afterEach(() => {
        cleanupGuard?.()
    })

    test('every mdc-* custom element satisfies constructor, mount, reconnect, multi-instance, and cloneNode(true) contracts', async ({ page }) => {
        test.setTimeout(120_000)

        expect(DeclaredMdcTags.length).toBeGreaterThanOrEqual(100)

        await page.addInitScript(() => {
            const win = window as unknown as { __mdcRegisteredTags?: string[] }
            const recorded = new Set<string>()
            win.__mdcRegisteredTags = []
            const originalDefine = customElements.define.bind(customElements)
            customElements.define = (name, constructor, options) => {
                if (name.startsWith('mdc-') && !recorded.has(name)) {
                    recorded.add(name)
                    win.__mdcRegisteredTags!.push(name)
                }
                return originalDefine(name, constructor, options)
            }
        })

        await page.goto('/a11y-test.html')

        const registeredTags = await page.evaluate(async () => {
            const baseImportsUrl = '/shared/base-imports.ts'
            await import(baseImportsUrl)
            const win = window as unknown as { __mdcRegisteredTags?: string[] }
            return [...(win.__mdcRegisteredTags ?? [])].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
        })

        // Cross-check tags discovered in browser against @customElement declarations
        const missingInBrowser = DeclaredMdcTags.filter((tag) => !registeredTags.includes(tag))
        const undeclaredInSource = registeredTags.filter((tag) => !DeclaredMdcTags.includes(tag))
        expect(missingInBrowser, `Tags declared in components/ but not registered by base-imports.ts`).toEqual([])
        expect(undeclaredInSource, `Tags registered in browser but not declared via @customElement`).toEqual([])

        const reports: TagLifecycleReport[] = await page.evaluate(async (tags) => {
            const results: TagLifecycleReport[] = []

            for (const tag of tags) {
                const report: TagLifecycleReport = {
                    tag,
                    defined: customElements.get(tag) !== undefined,
                    createAttrs: [],
                    createChildCount: -1,
                    connectedAfterAppend: false,
                    disconnectedAfterRemove: false,
                    reconnectedAfterReappend: false,
                    secondAttrs: [],
                    secondChildCount: -1,
                    secondConnected: false,
                    clonedConnected: false,
                    error: null,
                }

                const createdNodes: HTMLElement[] = []
                try {
                    // (a) document.createElement(tag) must not mutate attributes or children
                    const el = document.createElement(tag) as LitUpdatableElement
                    createdNodes.push(el)
                    report.createAttrs = Array.from(el.attributes, (attr) => `${attr.name}=${attr.value}`)
                    report.createChildCount = el.childNodes.length

                    // (b) Initial append + updateComplete
                    document.body.appendChild(el)
                    if (el.updateComplete) {
                        await el.updateComplete
                    }
                    report.connectedAfterAppend = el.isConnected

                    // (c) Remove + re-append + updateComplete
                    el.remove()
                    report.disconnectedAfterRemove = !el.isConnected
                    document.body.appendChild(el)
                    if (el.updateComplete) {
                        await el.updateComplete
                    }
                    report.reconnectedAfterReappend = el.isConnected

                    // (d) Second independent instance + cloneNode(true)
                    const second = document.createElement(tag) as LitUpdatableElement
                    createdNodes.push(second)
                    report.secondAttrs = Array.from(second.attributes, (attr) => `${attr.name}=${attr.value}`)
                    report.secondChildCount = second.childNodes.length
                    document.body.appendChild(second)
                    if (second.updateComplete) {
                        await second.updateComplete
                    }
                    report.secondConnected = second.isConnected

                    const cloned = el.cloneNode(true) as LitUpdatableElement
                    createdNodes.push(cloned)
                    document.body.appendChild(cloned)
                    if (cloned.updateComplete) {
                        await cloned.updateComplete
                    }
                    report.clonedConnected = cloned.isConnected
                } catch (err) {
                    report.error = err instanceof Error ? `${err.name}: ${err.message}` : String(err)
                } finally {
                    for (const node of createdNodes) {
                        node.remove()
                    }
                }

                results.push(report)
            }

            return results
        }, DeclaredMdcTags)

        const failures = reports.filter((r) =>
            !r.defined
            || r.error !== null
            || r.createAttrs.length > 0
            || r.createChildCount !== 0
            || !r.connectedAfterAppend
            || !r.disconnectedAfterRemove
            || !r.reconnectedAfterReappend
            || r.secondAttrs.length > 0
            || r.secondChildCount !== 0
            || !r.secondConnected
            || !r.clonedConnected,
        )

        expect(
            failures,
            `Custom Elements lifecycle failures (${failures.length}/${reports.length}):\n${JSON.stringify(failures, null, 2)}`,
        ).toEqual([])
    })

    test('mdc-carousel and mdc-radio-button defer default host attributes to connectedCallback and preserve consumer attributes', async ({ page }) => {
        await page.goto('/a11y-test.html')

        const result = await page.evaluate(async () => {
            await import('/shared/base-imports.ts')

            // 1. Default mdc-carousel: empty before connect, defaults set on connect
            const defaultCarousel = document.createElement('mdc-carousel') as LitUpdatableElement
            const beforeConnectCarouselAttrs = Array.from(defaultCarousel.attributes, (a) => a.name)
            document.body.appendChild(defaultCarousel)
            await defaultCarousel.updateComplete
            const defaultCarouselAttrs = {
                role: defaultCarousel.getAttribute('role'),
                roledescription: defaultCarousel.getAttribute('aria-roledescription'),
                label: defaultCarousel.getAttribute('aria-label'),
                tabindex: defaultCarousel.getAttribute('tabindex'),
            }
            defaultCarousel.remove()

            // 2. Consumer-configured mdc-carousel: consumer attributes preserved on connect
            const customCarousel = document.createElement('mdc-carousel') as LitUpdatableElement
            customCarousel.setAttribute('role', 'list')
            customCarousel.setAttribute('aria-roledescription', 'gallery')
            customCarousel.setAttribute('aria-label', 'Featured photos')
            customCarousel.setAttribute('tabindex', '-1')
            document.body.appendChild(customCarousel)
            await customCarousel.updateComplete
            const customCarouselAttrs = {
                role: customCarousel.getAttribute('role'),
                roledescription: customCarousel.getAttribute('aria-roledescription'),
                label: customCarousel.getAttribute('aria-label'),
                tabindex: customCarousel.getAttribute('tabindex'),
            }
            customCarousel.remove()

            // 3. Default mdc-radio-button: no tabindex attribute before connect, tabindex=0 on connect
            const defaultRadio = document.createElement('mdc-radio-button') as LitUpdatableElement
            const beforeConnectRadioAttrs = Array.from(defaultRadio.attributes, (a) => a.name)
            document.body.appendChild(defaultRadio)
            await defaultRadio.updateComplete
            const defaultRadioTabindex = defaultRadio.getAttribute('tabindex')
            defaultRadio.remove()

            // 4. Consumer-configured mdc-radio-button: consumer tabindex preserved on connect
            // Note: for a sole non-disabled radio, SelectionController promotes tabIndex < 0 to 0
            // during hostUpdated(), so verify both immediate connectedCallback preservation (-1)
            // and post-update preservation (tabindex="2").
            const customRadioNeg = document.createElement('mdc-radio-button') as LitUpdatableElement
            customRadioNeg.setAttribute('tabindex', '-1')
            document.body.appendChild(customRadioNeg)
            const customRadioTabindexOnConnect = customRadioNeg.getAttribute('tabindex')
            customRadioNeg.remove()

            const customRadioPos = document.createElement('mdc-radio-button') as LitUpdatableElement
            customRadioPos.setAttribute('tabindex', '2')
            document.body.appendChild(customRadioPos)
            await customRadioPos.updateComplete
            const customRadioTabindexAfterUpdate = customRadioPos.getAttribute('tabindex')
            customRadioPos.remove()

            return {
                beforeConnectCarouselAttrs,
                defaultCarouselAttrs,
                customCarouselAttrs,
                beforeConnectRadioAttrs,
                defaultRadioTabindex,
                customRadioTabindexOnConnect,
                customRadioTabindexAfterUpdate,
            }
        })

        expect(result.beforeConnectCarouselAttrs).toEqual([])
        expect(result.defaultCarouselAttrs).toEqual({
            role: 'region',
            roledescription: 'carousel',
            label: 'Carousel',
            tabindex: '0',
        })
        expect(result.customCarouselAttrs).toEqual({
            role: 'list',
            roledescription: 'gallery',
            label: 'Featured photos',
            tabindex: '-1',
        })
        expect(result.beforeConnectRadioAttrs).toEqual([])
        expect(result.defaultRadioTabindex).toBe('0')
        expect(result.customRadioTabindexOnConnect).toBe('-1')
        expect(result.customRadioTabindexAfterUpdate).toBe('2')
    })
})
