/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { rolldown } from 'rolldown'

/**
 * Extracts `--mdc-*` public CSS custom properties and their default values
 * from a CSS string emitted by `stringifyTokens`.
 *
 * Matches declarations of the form:
 * `--_<private>: var(--mdc-<public>, <defaultValue>);`
 * using balanced parenthesis scanning so nested `var(...)` / `rgb(...)`
 * default values are captured accurately.
 *
 * @param {string} cssText
 * @returns {Map<string, string>}
 */
function extractTokensFromCssText(cssText) {
    /** @type {Map<string, string>} */
    const tokens = new Map()
    const pattern = /--_[a-zA-Z0-9-]+:\s*var\(\s*(--mdc-[a-zA-Z0-9-]+)\s*,\s*/g

    let match
    while ((match = pattern.exec(cssText)) !== null) {
        const tokenName = match[1]
        let i = pattern.lastIndex
        let depth = 1

        while (i < cssText.length && depth > 0) {
            const ch = cssText[i]
            if (ch === '(') depth++
            else if (ch === ')') depth--
            i++
        }

        if (depth === 0) {
            const defaultValue = cssText.slice(pattern.lastIndex, i - 1).trim()
            if (!tokens.has(tokenName)) {
                tokens.set(tokenName, defaultValue)
            }
        }
    }

    return tokens
}

/**
 * Recursively collects `cssText` strings from a Lit `styles` value
 * (single `CSSResult` or nested array of `CSSResult`).
 *
 * @param {unknown} styles
 * @returns {string}
 */
function collectCssText(styles) {
    if (!styles) return ''
    if (Array.isArray(styles)) {
        return styles.map(collectCssText).join('\n')
    }
    if (typeof styles === 'object' && 'cssText' in styles && typeof styles.cssText === 'string') {
        return styles.cssText
    }
    return String(styles)
}

/**
 * Recursively collects all `*.style.ts` files under `componentsDir`,
 * skipping `*-old` and `demo` directories.
 *
 * @param {string} dir
 * @returns {string[]}
 */
function collectStyleFiles(dir) {
    /** @type {string[]} */
    const results = []
    for (const entry of readdirSync(dir)) {
        const full = join(dir, entry)
        const st = statSync(full)
        if (st.isDirectory()) {
            if (entry.endsWith('-old') || entry === 'demo') continue
            results.push(...collectStyleFiles(full))
        } else if (entry.endsWith('.style.ts')) {
            results.push(full)
        }
    }
    return results
}

/**
 * Bundles all `*.style.ts` files in-memory with Rolldown (using a lightweight
 * Lit stub) and extracts `Map<absStyleFile, Map<exportName, Map<tokenName, defaultValue>>>`.
 *
 * Must be awaited before running CEM's synchronous `create()` pipeline.
 *
 * @param {string} packageRoot
 */
export async function loadStyleTokens(packageRoot) {
    const componentsDir = join(packageRoot, 'src', 'components')
    const fileList = collectStyleFiles(componentsDir)

    /** @type {Map<string, Map<string, Map<string, string>>>} */
    const result = new Map()
    if (fileList.length === 0) {
        return result
    }

    const virtualEntryId = '\0cem-styles-entry'
    const virtualLitId = '\0cem-lit-stub'
    const entryCode = fileList
        .map((file, idx) => `export * as _s${idx} from ${JSON.stringify(file)};`)
        .join('\n')

    const litStubCode = `
        class CSSResult {
            constructor(cssText) { this.cssText = cssText; this._$cssResult$ = true; }
            toString() { return this.cssText; }
        }
        export const unsafeCSS = (value) => new CSSResult(String(value));
        export const css = (strings, ...values) => {
            let out = strings[0];
            for (let i = 0; i < values.length; i++) {
                const v = values[i];
                out += (v && v._$cssResult$ ? v.cssText : String(v)) + strings[i + 1];
            }
            return new CSSResult(out);
        };
        export class LitElement {}
        export const isServer = true;
        export const nothing = Symbol('nothing');
        export const html = () => '';
        export const property = () => () => {};
        export const state = () => () => {};
        export const customElement = () => () => {};
        export const query = () => () => {};
    `

    const build = await rolldown({
        input: virtualEntryId,
        plugins: [
            {
                name: 'cem-virtual-entry',
                resolveId(id) {
                    if (id === virtualEntryId) return id
                    if (id === 'lit' || id.startsWith('lit/')) return virtualLitId
                    return null
                },
                load(id) {
                    if (id === virtualEntryId) return entryCode
                    if (id === virtualLitId) return litStubCode
                    return null
                },
            },
        ],
    })

    const { output } = await build.generate({
        format: 'esm',
        codeSplitting: false,
    })
    await build.close()

    const code = output[0]?.code ?? ''
    const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`
    const bundledModule = await import(dataUrl)

    fileList.forEach((file, idx) => {
        const modExports = bundledModule[`_s${idx}`] ?? {}
        /** @type {Map<string, Map<string, string>>} */
        const exportMap = new Map()
        for (const [exportName, styleVal] of Object.entries(modExports)) {
            const cssText = collectCssText(styleVal)
            const tokens = extractTokensFromCssText(cssText)
            if (tokens.size > 0) {
                exportMap.set(exportName, tokens)
            }
        }
        if (exportMap.size > 0) {
            result.set(resolve(file), exportMap)
        }
    })

    return result
}

/**
 * Synchronous CEM plugin that attaches pre-extracted `cssProperties` from
 * `loadStyleTokens` onto each custom element declaration.
 *
 * @param {{ packageRoot: string, styleTokens: Awaited<ReturnType<typeof loadStyleTokens>> }} options
 */
export function styleDefinitionPlugin({ packageRoot, styleTokens }) {
    /** @type {Map<string, Array<{ file: string, exportName: string }>>} */
    const classToStyleImports = new Map()

    return {
        name: 'mdc-style-definition',

        analyzePhase({ ts, node, moduleDoc }) {
            if (!ts.isClassDeclaration(node) || !node.name) {
                return
            }

            const className = node.name.text
            const sourceFile = node.getSourceFile()
            const sourcePath = resolve(packageRoot, moduleDoc.path)
            const sourceDir = dirname(sourcePath)

            /** @type {Set<string>} */
            const styleIdentifiers = new Set()
            for (const member of node.members) {
                if (
                    ts.isPropertyDeclaration(member) &&
                    ts.isIdentifier(member.name) &&
                    member.name.text === 'styles' &&
                    member.initializer
                ) {
                    const collectIds = (expr) => {
                        if (ts.isIdentifier(expr)) {
                            styleIdentifiers.add(expr.text)
                        } else if (ts.isSpreadElement(expr)) {
                            collectIds(expr.expression)
                        } else if (ts.isArrayLiteralExpression(expr)) {
                            expr.elements.forEach(collectIds)
                        }
                    }
                    collectIds(member.initializer)
                }
            }

            if (styleIdentifiers.size === 0) {
                return
            }

            /** @type {Array<{ file: string, exportName: string }>} */
            const targets = []
            for (const stmt of sourceFile.statements) {
                if (!ts.isImportDeclaration(stmt) || !stmt.importClause?.namedBindings) {
                    continue
                }
                const spec = stmt.moduleSpecifier
                if (!ts.isStringLiteral(spec) || !spec.text.includes('.style')) {
                    continue
                }
                const bindings = stmt.importClause.namedBindings
                if (!ts.isNamedImports(bindings)) {
                    continue
                }
                for (const el of bindings.elements) {
                    const localName = el.name.text
                    const exportName = el.propertyName?.text ?? localName
                    if (styleIdentifiers.has(localName)) {
                        const resolved = resolve(sourceDir, `${spec.text.replace(/\.js$/, '')}.ts`)
                        targets.push({ file: resolved, exportName })
                    }
                }
            }

            if (targets.length > 0) {
                classToStyleImports.set(`${moduleDoc.path}#${className}`, targets)
            }
        },

        packageLinkPhase({ customElementsManifest }) {
            /** @type {Map<string, { modPath: string, decl: any }>} */
            const declByName = new Map()
            for (const mod of customElementsManifest.modules ?? []) {
                for (const decl of mod.declarations ?? []) {
                    if (decl.kind === 'class') {
                        declByName.set(decl.name, { modPath: mod.path, decl })
                    }
                }
            }

            for (const mod of customElementsManifest.modules ?? []) {
                for (const decl of mod.declarations ?? []) {
                    if (decl.kind !== 'class' || !decl.customElement) {
                        continue
                    }

                    /** @type {Map<string, string>} */
                    const mergedTokens = new Map()
                    let cursor = { modPath: mod.path, decl }
                    const visited = new Set()

                    while (cursor && !visited.has(cursor.decl.name)) {
                        visited.add(cursor.decl.name)
                        const targets = classToStyleImports.get(`${cursor.modPath}#${cursor.decl.name}`)
                        if (targets) {
                            for (const { file, exportName } of targets) {
                                const fileTokens = styleTokens.get(resolve(file))?.get(exportName)
                                if (!fileTokens) continue
                                for (const [k, v] of fileTokens) {
                                    if (!mergedTokens.has(k)) {
                                        mergedTokens.set(k, v)
                                    }
                                }
                            }
                        }
                        const superName = cursor.decl.superclass?.name
                        cursor = superName ? declByName.get(superName) : undefined
                    }

                    if (mergedTokens.size === 0) {
                        continue
                    }

                    const existing = new Map(
                        (decl.cssProperties ?? []).map((p) => [p.name, p])
                    )
                    for (const [name, defaultVal] of mergedTokens) {
                        if (!existing.has(name)) {
                            existing.set(name, {
                                name,
                                ...(defaultVal ? { default: defaultVal } : {}),
                            })
                        }
                    }

                    decl.cssProperties = [...existing.values()]
                }
            }
        },
    }
}
