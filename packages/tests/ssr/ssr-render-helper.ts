/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export interface SsrEnvironment {
    registeredTags: string[]
    renderMarkup: (markup: string) => Promise<string>
    renderTag: (tag: string) => Promise<string>
}

let cachedEnv: Promise<SsrEnvironment> | null = null

export async function loadSsrEnvironment(): Promise<SsrEnvironment> {
    if (cachedEnv) {
        return cachedEnv
    }

    cachedEnv = (async () => {
        // Install Lit's SSR DOM shim BEFORE importing @lit-labs/ssr, lit, or @sandlada/mdc
        // so LitElement extends @lit-labs/ssr-dom-shim@1.6+ (with Node.prototype.getRootNode).
        await import('@lit-labs/ssr/lib/install-global-dom-shim.js')
        const { render } = await import('@lit-labs/ssr')
        const { collectResult } = await import('@lit-labs/ssr/lib/render-result.js')
        const { html, unsafeStatic } = await import('lit/static-html.js')

        const tagSet = new Set<string>()
        const registry = globalThis.customElements
        const originalDefine = registry.define.bind(registry)
        registry.define = (name: string, ctor: CustomElementConstructor, options?: ElementDefinitionOptions) => {
            tagSet.add(name)
            return originalDefine(name, ctor, options)
        }

        const currentDir = dirname(fileURLToPath(import.meta.url))
        const mdcPackageJsonPath = resolve(currentDir, '../../mdc/package.json')
        if (!existsSync(mdcPackageJsonPath)) {
            throw new Error(`Could not locate @sandlada/mdc package.json at ${mdcPackageJsonPath}`)
        }

        const mdcPackage = JSON.parse(readFileSync(mdcPackageJsonPath, 'utf8')) as {
            exports?: Record<string, { import?: string }>
        }
        const componentExports = Object.entries(mdcPackage.exports ?? {})
            .filter(([key]) => key.startsWith('./components/'))
            .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))

        if (componentExports.length === 0) {
            throw new Error('No ./components/* exports found in packages/mdc/package.json')
        }

        const mdcRoot = dirname(mdcPackageJsonPath)
        for (const [, target] of componentExports) {
            const importRel = target?.import
            if (!importRel) {
                continue
            }
            const entryPath = resolve(mdcRoot, importRel)
            if (!existsSync(entryPath)) {
                throw new Error(`Built component entry not found at ${entryPath}. Run "pnpm run build" first.`)
            }
            await import(pathToFileURL(entryPath).href)
        }

        const registeredTags = Array.from(tagSet).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))

        const renderMarkup = async (markup: string): Promise<string> => {
            const staticMarkup = unsafeStatic(markup)
            return collectResult(render(html`${staticMarkup}`))
        }

        const renderTag = async (tag: string): Promise<string> => {
            const staticTag = unsafeStatic(tag)
            return collectResult(render(html`<${staticTag}></${staticTag}>`))
        }

        return {
            registeredTags,
            renderMarkup,
            renderTag,
        }
    })()

    return cachedEnv
}

const isDirectExecution =
    typeof process !== 'undefined' &&
    Array.isArray(process.argv) &&
    process.argv[1] &&
    resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()

if (isDirectExecution) {
    const markupBase64 = process.argv[2]
    if (!markupBase64) {
        throw new Error('Usage: node ssr/ssr-render-helper.ts <base64-markup>')
    }
    const markup = Buffer.from(markupBase64, 'base64').toString('utf8')
    const env = await loadSsrEnvironment()
    const rendered = await env.renderMarkup(markup)
    process.stdout.write(JSON.stringify({ rendered, registeredTags: env.registeredTags }))
}
