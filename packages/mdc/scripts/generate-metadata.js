/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { ts } from '@custom-elements-manifest/analyzer'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const PACKAGE_DOCS_URL = 'https://mdc.sandlada.com'
const VSCODE_HTML_SCHEMA = 'https://raw.githubusercontent.com/microsoft/vscode-html-languageservice/main/docs/customData.schema.json'
const VSCODE_CSS_SCHEMA = 'https://raw.githubusercontent.com/microsoft/vscode-css-languageservice/main/docs/customData.schema.json'
const WEB_TYPES_SCHEMA = 'https://raw.githubusercontent.com/JetBrains/web-types/master/schema/web-types.json'

/**
 * Deterministic ASCII/code-point comparator (locale-independent).
 *
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function compareStrings(a, b) {
    if (a === b) return 0
    return a < b ? -1 : 1
}

/**
 * Capitalizes the first ASCII character of a string.
 *
 * @param {string} value
 * @returns {string}
 */
function capitalize(value) {
    if (!value) return value
    return value[0].toUpperCase() + value.slice(1)
}

/**
 * Normalizes whitespace/newlines in JSDoc descriptions.
 *
 * @param {string | undefined} text
 * @returns {string | undefined}
 */
function cleanDescription(text) {
    if (!text) return undefined
    const trimmed = text.replace(/\r\n/g, '\n').trim()
    return trimmed.length > 0 ? trimmed : undefined
}

/**
 * Formats a TS property key safely (unquoted if valid identifier, single-quoted otherwise).
 *
 * @param {string} name
 * @returns {string}
 */
function formatTsPropKey(name) {
    return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) ? name : `'${name.replace(/'/g, "\\'")}'`
}

/**
 * Strips unbound generic `<T>` parameter references from CEM event types so generated
 * type declarations compile cleanly without introducing undeclared type parameters.
 *
 * @param {string} typeText
 * @returns {string}
 */
export function sanitizeEventType(typeText) {
    if (!typeText || !typeText.trim()) {
        return 'Event'
    }
    return typeText.replace(/<T>/g, '').trim()
}

/**
 * Analyzes `src/**\/*.ts` once using `@custom-elements-manifest/analyzer`'s bundled TypeScript
 * compiler to resolve:
 * 1. String-literal union type aliases (`unionTypeMap`: `TypeName -> string[]`)
 * 2. Public non-private/non-protected property names per class (`classPublicProps`: `ClassName -> Set<string>`)
 *
 * @param {string} packageRoot
 * @returns {{ unionTypeMap: Map<string, string[]>, classPublicProps: Map<string, Set<string>> }}
 */
export function analyzeTypeScriptSources(packageRoot) {
    const srcDir = join(packageRoot, 'src')
    if (!existsSync(srcDir)) {
        return { unionTypeMap: new Map(), classPublicProps: new Map() }
    }

    /** @type {string[]} */
    const files = []
    /** @param {string} dir */
    function walk(dir) {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
            const full = join(dir, entry.name)
            if (entry.isDirectory()) {
                if (entry.name.endsWith('-old') || entry.name === 'demo' || entry.name === 'testing') continue
                walk(full)
            } else if (
                entry.isFile() &&
                entry.name.endsWith('.ts') &&
                !entry.name.endsWith('.spec.ts') &&
                !entry.name.endsWith('.test.ts') &&
                !entry.name.endsWith('fakes.ts')
            ) {
                files.push(full)
            }
        }
    }
    walk(srcDir)

    if (files.length === 0) {
        return { unionTypeMap: new Map(), classPublicProps: new Map() }
    }

    const program = ts.createProgram(files, {
        target: ts.ScriptTarget.ESNext,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        experimentalDecorators: true,
        skipLibCheck: true,
        noEmit: true,
    })
    const checker = program.getTypeChecker()
    /** @type {Map<string, string[]>} */
    const unionTypeMap = new Map()
    /** @type {Map<string, Set<string>>} */
    const classPublicProps = new Map()

    for (const sf of program.getSourceFiles()) {
        if (sf.isDeclarationFile) continue
        ts.forEachChild(sf, (node) => {
            if (ts.isTypeAliasDeclaration(node)) {
                const type = checker.getTypeAtLocation(node)
                if (!type.isUnion()) return
                const literals = type.types
                    .filter((memberType) => memberType.isStringLiteral())
                    .map((memberType) => memberType.value)
                if (literals.length > 0) {
                    unionTypeMap.set(node.name.text, [...new Set(literals)].sort(compareStrings))
                }
            } else if (ts.isClassDeclaration(node) && node.name) {
                const sym = checker.getSymbolAtLocation(node.name)
                if (!sym) return
                const type = checker.getDeclaredTypeOfSymbol(sym)
                /** @type {Set<string>} */
                const pub = new Set()
                for (const prop of checker.getPropertiesOfType(type)) {
                    const decls = prop.declarations ?? []
                    const isNonPublic = decls.some(
                        (d) =>
                            (ts.getCombinedModifierFlags(d) &
                                (ts.ModifierFlags.Private | ts.ModifierFlags.Protected)) !==
                            0,
                    )
                    if (!isNonPublic) {
                        pub.add(prop.name)
                    }
                }
                classPublicProps.set(node.name.text, pub)
            }
        })
    }

    return { unionTypeMap, classPublicProps }
}

/**
 * Extracts all TypeScript string-literal union type aliases from `src/**\/*.ts`.
 *
 * @param {string} packageRoot
 * @returns {Map<string, string[]>}
 */
export function buildUnionTypeMap(packageRoot) {
    return analyzeTypeScriptSources(packageRoot).unionTypeMap
}

/**
 * Maps exported symbol names in `src/components/<dir>/index.ts` (and their re-exported
 * component modules) to barrel import specifiers relative to `src/types/` (e.g. `../components/button/index.js`).
 *
 * @param {string} packageRoot
 * @returns {Map<string, string>}
 */
export function collectComponentExports(packageRoot) {
    const componentsDir = join(packageRoot, 'src', 'components')
    /** @type {Map<string, string>} */
    const symbolToImport = new Map()
    if (!existsSync(componentsDir)) {
        return symbolToImport
    }

    const dirs = readdirSync(componentsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && !d.name.endsWith('-old'))
        .map((d) => d.name)
        .sort(compareStrings)

    for (const dirName of dirs) {
        const compDir = join(componentsDir, dirName)
        const indexPath = join(compDir, 'index.ts')
        if (!existsSync(indexPath)) continue

        const importSpecifier = `../components/${dirName}/index.js`
        const indexContent = readFileSync(indexPath, 'utf8')
        const exportedStems = new Set()

        for (const match of indexContent.matchAll(/export\s+(?:\*|\{[^}]*\})\s+from\s+['"]\.\/([^'"]+)['"]/g)) {
            exportedStems.add(match[1].replace(/\.js$/, ''))
        }

        for (const stem of exportedStems) {
            const candidate = join(compDir, `${stem}.ts`)
            if (!existsSync(candidate)) continue
            const source = readFileSync(candidate, 'utf8')
            for (const declMatch of source.matchAll(
                /\bexport\s+(?:abstract\s+)?(?:class|interface|type|const|enum)\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/g,
            )) {
                if (!symbolToImport.has(declMatch[1])) {
                    symbolToImport.set(declMatch[1], importSpecifier)
                }
            }
        }
    }

    return symbolToImport
}

/**
 * Extracts and deterministically sorts all custom element declarations (`tagName` defined)
 * from a Custom Elements Manifest.
 *
 * @param {any} manifest
 * @returns {Array<{ modulePath: string, declaration: any }>}
 */
export function extractCustomElements(manifest) {
    /** @type {Map<string, { modulePath: string, declaration: any }>} */
    const byTag = new Map()

    for (const mod of manifest?.modules ?? []) {
        const modulePath = mod.path ?? ''
        for (const decl of mod.declarations ?? []) {
            if (!decl?.tagName || typeof decl.tagName !== 'string') continue
            if (!byTag.has(decl.tagName)) {
                byTag.set(decl.tagName, { modulePath, declaration: decl })
            }
        }
    }

    return [...byTag.entries()]
        .sort(([tagA], [tagB]) => compareStrings(tagA, tagB))
        .map(([, entry]) => entry)
}

/**
 * Resolves the possible string literal values and normalized type kind for a CEM attribute.
 *
 * @param {any} attr
 * @param {any} member
 * @param {Map<string, string[]>} [unionTypeMap]
 * @returns {{ isBoolean: boolean, values: string[], rawType: string | undefined }}
 */
export function resolveAttributeValues(attr, member, unionTypeMap = new Map()) {
    const rawType = attr?.type?.text ?? member?.type?.text
    if (!rawType) {
        return { isBoolean: false, values: [], rawType: undefined }
    }

    const normalized = rawType.replace(/\s+/g, ' ').trim()
    if (/^boolean(?:\s*\|\s*undefined)?$/i.test(normalized)) {
        return { isBoolean: true, values: [], rawType: normalized }
    }

    /** @type {Set<string>} */
    const values = new Set()

    // Extract inline string literals such as `'filled' | 'outlined'`
    for (const litMatch of normalized.matchAll(/'([^'\\]*(?:\\.[^'\\]*)*)'|"([^"\\]*(?:\\.[^"\\]*)*)"/g)) {
        const val = litMatch[1] ?? litMatch[2]
        if (val !== undefined) {
            values.add(val)
        }
    }

    // Resolve named union aliases referenced in type text
    const stripped = normalized.replace(/'[^']*'|"[^"]*"/g, ' ')
    for (const idMatch of stripped.matchAll(/\b([A-Za-z_$][A-Za-z0-9_$]*)\b/g)) {
        const typeName = idMatch[1]
        if (['string', 'number', 'boolean', 'undefined', 'null', 'Record', 'Array'].includes(typeName)) continue
        const resolved = unionTypeMap.get(typeName)
        if (resolved) {
            for (const v of resolved) {
                values.add(v)
            }
        }
    }

    return {
        isBoolean: false,
        values: [...values].sort(compareStrings),
        rawType: normalized,
    }
}

/**
 * Builds markdown description text for a custom element in VS Code HTML custom data,
 * summarizing its overview, slots, events, and CSS shadow parts.
 *
 * @param {any} decl
 * @returns {string | undefined}
 */
function buildHtmlTagDescription(decl) {
    /** @type {string[]} */
    const sections = []
    const baseDesc = cleanDescription(decl.summary ?? decl.description)
    if (baseDesc) {
        sections.push(baseDesc)
    }

    const slots = [...(decl.slots ?? [])].sort((a, b) => compareStrings(a.name ?? '', b.name ?? ''))
    if (slots.length > 0) {
        const lines = slots.map((s) => {
            const label = s.name ? `\`${s.name}\`` : '*(default)*'
            const desc = cleanDescription(s.description)
            return desc ? `- ${label}: ${desc}` : `- ${label}`
        })
        sections.push(`**Slots**\n${lines.join('\n')}`)
    }

    const events = [...(decl.events ?? [])].sort((a, b) => compareStrings(a.name ?? '', b.name ?? ''))
    if (events.length > 0) {
        const lines = events.map((e) => {
            const typeSuffix = e.type?.text ? ` (\`${e.type.text}\`)` : ''
            const desc = cleanDescription(e.description)
            return desc ? `- \`${e.name}\`${typeSuffix}: ${desc}` : `- \`${e.name}\`${typeSuffix}`
        })
        sections.push(`**Events**\n${lines.join('\n')}`)
    }

    const cssParts = [...(decl.cssParts ?? [])].sort((a, b) => compareStrings(a.name ?? '', b.name ?? ''))
    if (cssParts.length > 0) {
        const lines = cssParts.map((p) => {
            const desc = cleanDescription(p.description)
            return desc ? `- \`::part(${p.name})\`: ${desc}` : `- \`::part(${p.name})\``
        })
        sections.push(`**CSS Shadow Parts**\n${lines.join('\n')}`)
    }

    return sections.length > 0 ? sections.join('\n\n') : undefined
}

/**
 * Generates VS Code HTML Custom Data v1.1 JSON from a Custom Elements Manifest.
 *
 * @param {any} manifest
 * @param {{ unionTypeMap?: Map<string, string[]> }} [options]
 * @returns {object}
 */
export function generateVscodeHtmlCustomData(manifest, options = {}) {
    const unionTypeMap = options.unionTypeMap ?? new Map()
    const classPublicProps = options.classPublicProps ?? new Map()
    const elements = extractCustomElements(manifest)

    /** @type {Map<string, { name: string, values: Array<{ name: string }> }>} */
    const valueSetsBySignature = new Map()
    /** @type {Set<string>} */
    const usedValueSetNames = new Set()

    const tags = elements.map(({ declaration: decl }) => {
        const publicProps = classPublicProps.get(decl.name)
        const memberByName = new Map((decl.members ?? []).map((m) => [m.name, m]))
        const attrs = [...(decl.attributes ?? [])]
            .filter((attr) => !publicProps || publicProps.has(attr.fieldName ?? attr.name))
            .sort((a, b) => compareStrings(a.name ?? '', b.name ?? ''))

        const formattedAttrs = attrs.map((attr) => {
            const member = memberByName.get(attr.fieldName ?? attr.name)
            const resolved = resolveAttributeValues(attr, member, unionTypeMap)
            const attrDescParts = []
            const rawDesc = cleanDescription(attr.description ?? member?.description)
            if (rawDesc) attrDescParts.push(rawDesc)
            if (resolved.rawType && !resolved.isBoolean && resolved.values.length === 0) {
                attrDescParts.push(`Type: \`${resolved.rawType}\``)
            }
            if (attr.default !== undefined && attr.default !== '') {
                attrDescParts.push(`Default: \`${attr.default}\``)
            }

            /** @type {Record<string, any>} */
            const entry = {
                name: attr.name,
            }
            if (attrDescParts.length > 0) {
                entry.description = {
                    kind: 'markdown',
                    value: attrDescParts.join('\n\n'),
                }
            }

            if (resolved.isBoolean) {
                entry.valueSet = 'v'
            } else if (resolved.values.length > 0) {
                const signature = resolved.values.join('\0')
                let valueSetEntry = valueSetsBySignature.get(signature)
                if (!valueSetEntry) {
                    let candidateName = `${decl.tagName}-${attr.name}`
                    let suffix = 2
                    while (usedValueSetNames.has(candidateName) || candidateName === 'v') {
                        candidateName = `${decl.tagName}-${attr.name}-${suffix++}`
                    }
                    usedValueSetNames.add(candidateName)
                    valueSetEntry = {
                        name: candidateName,
                        values: resolved.values.map((v) => ({ name: v })),
                    }
                    valueSetsBySignature.set(signature, valueSetEntry)
                }
                entry.valueSet = valueSetEntry.name
            }

            return entry
        })

        const tagDescription = buildHtmlTagDescription(decl)
        /** @type {Record<string, any>} */
        const tag = {
            name: decl.tagName,
            attributes: formattedAttrs,
            references: [
                {
                    name: 'MDC Documentation',
                    url: PACKAGE_DOCS_URL,
                },
            ],
        }
        if (tagDescription) {
            tag.description = {
                kind: 'markdown',
                value: tagDescription,
            }
        }
        return tag
    })

    const valueSets = [...valueSetsBySignature.values()].sort((a, b) => compareStrings(a.name, b.name))

    return {
        $schema: VSCODE_HTML_SCHEMA,
        version: 1.1,
        tags,
        valueSets,
    }
}

/**
 * Extracts `--md-(sys|comp|ref)-*` token names and balanced fallback values from a CSS `var(...)` default string.
 *
 * @param {string} cssDefault
 * @returns {Array<{ name: string, fallback?: string }>}
 */
export function extractReferencedMdTokens(cssDefault) {
    /** @type {Array<{ name: string, fallback?: string }>} */
    const tokens = []
    if (!cssDefault || typeof cssDefault !== 'string') {
        return tokens
    }

    const varRegex = /var\(\s*(--md-(?:sys|comp|ref)-[a-z0-9-]+)/g
    for (const match of cssDefault.matchAll(varRegex)) {
        const tokenName = match[1]
        const afterNameIdx = (match.index ?? 0) + match[0].length
        // Walk balanced parentheses until matching ')' of this var(...)
        let depth = 1
        let idx = afterNameIdx
        let commaIdx = -1
        while (idx < cssDefault.length && depth > 0) {
            const ch = cssDefault[idx]
            if (ch === '(') depth++
            else if (ch === ')') depth--
            else if (ch === ',' && depth === 1 && commaIdx === -1) commaIdx = idx
            idx++
        }
        let fallback
        if (depth === 0 && commaIdx !== -1) {
            const rawFallback = cssDefault.slice(commaIdx + 1, idx - 1).trim()
            if (rawFallback) fallback = rawFallback
        }
        tokens.push({ name: tokenName, fallback })
    }

    return tokens
}

/**
 * Generates VS Code CSS Custom Data v1.1 JSON covering CSS custom properties
 * (`--mdc-*`, `--md-comp-*`, `--md-sys-*`, `--md-ref-*`) and `::part(...)` pseudo-elements.
 *
 * @param {any} manifest
 * @returns {object}
 */
export function generateVscodeCssCustomData(manifest) {
    const elements = extractCustomElements(manifest)

    /** @type {Map<string, { tags: Set<string>, descriptions: Set<string>, defaults: Set<string>, referencedBy: Set<string> }>} */
    const propertiesMap = new Map()
    /** @type {Map<string, { tags: Set<string>, descriptions: Set<string> }>} */
    const partsMap = new Map()

    /**
     * @param {string} name
     * @param {string} tagName
     * @param {string | undefined} description
     * @param {string | undefined} defaultValue
     * @param {string | undefined} referencedByProp
     */
    function recordCssProperty(name, tagName, description, defaultValue, referencedByProp) {
        let entry = propertiesMap.get(name)
        if (!entry) {
            entry = { tags: new Set(), descriptions: new Set(), defaults: new Set(), referencedBy: new Set() }
            propertiesMap.set(name, entry)
        }
        entry.tags.add(tagName)
        const desc = cleanDescription(description)
        if (desc) entry.descriptions.add(desc)
        if (defaultValue !== undefined && defaultValue !== '') entry.defaults.add(String(defaultValue))
        if (referencedByProp) entry.referencedBy.add(referencedByProp)
    }

    for (const { declaration: decl } of elements) {
        for (const prop of decl.cssProperties ?? []) {
            if (!prop?.name) continue
            recordCssProperty(prop.name, decl.tagName, prop.description, prop.default, undefined)

            // Also surface referenced `--md-sys-*` / `--md-comp-*` / `--md-ref-*` design tokens
            if (typeof prop.default === 'string') {
                for (const refToken of extractReferencedMdTokens(prop.default)) {
                    recordCssProperty(refToken.name, decl.tagName, undefined, refToken.fallback, prop.name)
                }
            }
        }

        for (const part of decl.cssParts ?? []) {
            if (!part?.name) continue
            let entry = partsMap.get(part.name)
            if (!entry) {
                entry = { tags: new Set(), descriptions: new Set() }
                partsMap.set(part.name, entry)
            }
            entry.tags.add(decl.tagName)
            const desc = cleanDescription(part.description)
            if (desc) entry.descriptions.add(desc)
        }
    }

    const properties = [...propertiesMap.entries()]
        .sort(([a], [b]) => compareStrings(a, b))
        .map(([name, info]) => {
            const tagsList = [...info.tags].sort(compareStrings)
            const descParts = [...info.descriptions].sort(compareStrings)
            const defaultsList = [...info.defaults].sort(compareStrings)
            const refsList = [...info.referencedBy].sort(compareStrings)

            const lines = []
            if (descParts.length > 0) {
                lines.push(descParts.join(' '))
            } else if (refsList.length > 0) {
                const refPreview =
                    refsList.length <= 5
                        ? refsList.map((r) => `\`${r}\``).join(', ')
                        : `${refsList.slice(0, 5).map((r) => `\`${r}\``).join(', ')} (+${refsList.length - 5} more)`
                lines.push(`Material Design token referenced by ${refPreview}.`)
            }
            if (defaultsList.length === 1) {
                lines.push(`Default: \`${defaultsList[0]}\``)
            } else if (defaultsList.length > 1) {
                lines.push(`Defaults: ${defaultsList.slice(0, 3).map((d) => `\`${d}\``).join(', ')}`)
            }
            const tagPreview = tagsList.length <= 4 ? tagsList.join(', ') : `${tagsList.slice(0, 4).join(', ')} (+${tagsList.length - 4} more)`
            lines.push(`Used by: ${tagPreview}`)

            return {
                name,
                description: {
                    kind: 'markdown',
                    value: lines.join('\n\n'),
                },
            }
        })

    const pseudoElements = [...partsMap.entries()]
        .sort(([a], [b]) => compareStrings(a, b))
        .map(([partName, info]) => {
            const tagsList = [...info.tags].sort(compareStrings)
            const descParts = [...info.descriptions].sort(compareStrings)
            const lines = []
            if (descParts.length > 0) {
                lines.push(descParts.join(' '))
            } else {
                lines.push(`CSS shadow part \`${partName}\`.`)
            }
            const tagPreview = tagsList.length <= 6 ? tagsList.join(', ') : `${tagsList.slice(0, 6).join(', ')} (+${tagsList.length - 6} more)`
            lines.push(`Exposed by: ${tagPreview}`)

            return {
                name: `::part(${partName})`,
                description: {
                    kind: 'markdown',
                    value: lines.join('\n\n'),
                },
            }
        })

    return {
        $schema: VSCODE_CSS_SCHEMA,
        version: 1.1,
        properties,
        pseudoElements,
    }
}

/**
 * Resolves the package export subpath for a component module path
 * (e.g. `src/components/button/button.ts` -> `@sandlada/mdc/components/button`).
 *
 * @param {string} modulePath
 * @param {string} packageName
 * @returns {string | undefined}
 */
function resolveComponentPackageSubpath(modulePath, packageName) {
    const match = modulePath.replace(/\\/g, '/').match(/^src\/components\/([^/]+)\//)
    if (!match) return undefined
    return `${packageName}/components/${match[1]}`
}

/**
 * Generates JetBrains WebStorm / IDEA `web-types.json` (v2) from a Custom Elements Manifest.
 *
 * @param {any} manifest
 * @param {{ packageName?: string, version?: string, unionTypeMap?: Map<string, string[]> }} [options]
 * @returns {object}
 */
export function generateWebTypes(manifest, options = {}) {
    const packageName = options.packageName ?? '@sandlada/mdc'
    const version = options.version ?? '0.0.0'
    const unionTypeMap = options.unionTypeMap ?? new Map()
    const classPublicProps = options.classPublicProps ?? new Map()
    const elements = extractCustomElements(manifest)

    /** @type {Map<string, Set<string>>} */
    const globalCssParts = new Map()
    /** @type {Map<string, { descriptions: Set<string>, default?: string }>} */
    const globalCssProps = new Map()

    const htmlElements = elements.map(({ modulePath, declaration: decl }) => {
        const publicProps = classPublicProps.get(decl.name)
        const memberByName = new Map((decl.members ?? []).map((m) => [m.name, m]))

        const attributes = [...(decl.attributes ?? [])]
            .filter((attr) => !publicProps || publicProps.has(attr.fieldName ?? attr.name))
            .sort((a, b) => compareStrings(a.name ?? '', b.name ?? ''))
            .map((attr) => {
                const member = memberByName.get(attr.fieldName ?? attr.name)
                const resolved = resolveAttributeValues(attr, member, unionTypeMap)
                const desc = cleanDescription(attr.description ?? member?.description)

                /** @type {Record<string, any>} */
                const item = {
                    name: attr.name,
                }
                if (desc) item.description = desc
                if (attr.default !== undefined && attr.default !== '') {
                    item.default = String(attr.default)
                }

                if (resolved.isBoolean) {
                    item.value = { kind: 'no-value', type: 'boolean' }
                } else if (resolved.values.length > 0) {
                    item.value = {
                        kind: 'plain',
                        type: resolved.values.map((v) => `'${v}'`).join(' | '),
                    }
                } else if (resolved.rawType) {
                    item.value = {
                        kind: 'plain',
                        type: resolved.rawType,
                    }
                }
                return item
            })

        const jsProperties = [...(decl.members ?? [])]
            .filter(
                (m) =>
                    m.kind === 'field' &&
                    !m.static &&
                    (!m.privacy || m.privacy === 'public') &&
                    m.name !== 'shadowRootOptions' &&
                    m.name !== 'formAssociated' &&
                    (!publicProps || publicProps.has(m.name)),
            )
            .sort((a, b) => compareStrings(a.name ?? '', b.name ?? ''))
            .map((m) => {
                /** @type {Record<string, any>} */
                const prop = { name: m.name }
                const desc = cleanDescription(m.description)
                if (desc) prop.description = desc
                if (m.type?.text) prop.type = m.type.text
                if (m.readonly) prop['read-only'] = true
                if (m.default !== undefined && m.default !== '') prop.default = String(m.default)
                return prop
            })

        const jsEvents = [...(decl.events ?? [])]
            .sort((a, b) => compareStrings(a.name ?? '', b.name ?? ''))
            .map((ev) => {
                /** @type {Record<string, any>} */
                const item = { name: ev.name }
                const desc = cleanDescription(ev.description)
                if (desc) item.description = desc
                if (ev.type?.text) {
                    item.type = sanitizeEventType(ev.type.text)
                }
                return item
            })

        const slots = [...(decl.slots ?? [])]
            .sort((a, b) => compareStrings(a.name ?? '', b.name ?? ''))
            .map((slot) => {
                /** @type {Record<string, any>} */
                const item = { name: slot.name ?? '' }
                const desc = cleanDescription(slot.description)
                if (desc) item.description = desc
                return item
            })

        const cssParts = [...(decl.cssParts ?? [])]
            .sort((a, b) => compareStrings(a.name ?? '', b.name ?? ''))
            .map((part) => {
                let set = globalCssParts.get(part.name)
                if (!set) {
                    set = new Set()
                    globalCssParts.set(part.name, set)
                }
                const desc = cleanDescription(part.description)
                if (desc) set.add(desc)

                /** @type {Record<string, any>} */
                const item = { name: part.name }
                if (desc) item.description = desc
                return item
            })

        const cssProperties = [...(decl.cssProperties ?? [])]
            .sort((a, b) => compareStrings(a.name ?? '', b.name ?? ''))
            .map((prop) => {
                let globalEntry = globalCssProps.get(prop.name)
                if (!globalEntry) {
                    globalEntry = { descriptions: new Set(), default: prop.default }
                    globalCssProps.set(prop.name, globalEntry)
                }
                const desc = cleanDescription(prop.description)
                if (desc) globalEntry.descriptions.add(desc)

                /** @type {Record<string, any>} */
                const item = { name: prop.name }
                if (desc) item.description = desc
                if (prop.default !== undefined && prop.default !== '') item.default = String(prop.default)
                return item
            })

        const elementDesc = cleanDescription(decl.summary ?? decl.description)
        const sourceModule = resolveComponentPackageSubpath(modulePath, packageName)

        /** @type {Record<string, any>} */
        const htmlEl = {
            name: decl.tagName,
        }
        if (elementDesc) htmlEl.description = elementDesc
        if (sourceModule && decl.name) {
            htmlEl.source = {
                module: sourceModule,
                symbol: decl.name,
            }
        }
        if (attributes.length > 0) htmlEl.attributes = attributes
        if (jsProperties.length > 0 || jsEvents.length > 0) {
            htmlEl.js = {}
            if (jsProperties.length > 0) htmlEl.js.properties = jsProperties
            if (jsEvents.length > 0) htmlEl.js.events = jsEvents
        }
        if (slots.length > 0) htmlEl.slots = slots
        if (cssParts.length > 0 || cssProperties.length > 0) {
            htmlEl.css = {}
            if (cssParts.length > 0) htmlEl.css.parts = cssParts
            if (cssProperties.length > 0) htmlEl.css.properties = cssProperties
        }

        return htmlEl
    })

    const cssContributions = {
        parts: [...globalCssParts.entries()]
            .sort(([a], [b]) => compareStrings(a, b))
            .map(([name, descs]) => {
                const desc = [...descs].sort(compareStrings).join(' ')
                return desc ? { name, description: desc } : { name }
            }),
        properties: [...globalCssProps.entries()]
            .sort(([a], [b]) => compareStrings(a, b))
            .map(([name, info]) => {
                const desc = [...info.descriptions].sort(compareStrings).join(' ')
                /** @type {Record<string, any>} */
                const item = { name }
                if (desc) item.description = desc
                if (info.default !== undefined && info.default !== '') item.default = String(info.default)
                return item
            }),
    }

    return {
        $schema: WEB_TYPES_SCHEMA,
        name: packageName,
        version,
        'js-types-syntax': 'typescript',
        'description-markup': 'markdown',
        contributions: {
            html: {
                elements: htmlElements,
            },
            css: cssContributions,
        },
    }
}

/**
 * Collects property & event metadata for a single custom element, tracking which
 * symbols need `import type` statements from component barrels.
 *
 * @param {string} modulePath
 * @param {any} decl
 * @param {Map<string, string>} symbolToImport
 * @param {Map<string, Set<string>>} importsByModule
 */
function buildElementTypeSpec(modulePath, decl, symbolToImport, importsByModule, classPublicProps = new Map()) {
    /**
     * @param {string} symbol
     */
    function trackSymbolImport(symbol) {
        const specifier = symbolToImport.get(symbol)
        if (!specifier) return false
        let set = importsByModule.get(specifier)
        if (!set) {
            set = new Set()
            importsByModule.set(specifier, set)
        }
        set.add(symbol)
        return true
    }

    const hasClassImport = decl.name ? trackSymbolImport(decl.name) : false
    const publicProps = classPublicProps.get(decl.name)
    const memberByName = new Map((decl.members ?? []).map((m) => [m.name, m]))

    /** @type {Map<string, { type: string, description?: string }>} */
    const props = new Map()

    const attrs = [...(decl.attributes ?? [])].sort((a, b) => compareStrings(a.name ?? '', b.name ?? ''))
    for (const attr of attrs) {
        const fieldName = attr.fieldName ?? attr.name
        if (publicProps && !publicProps.has(fieldName)) continue
        const member = memberByName.get(fieldName)
        const desc = cleanDescription(attr.description ?? member?.description)
        const typeExpr = hasClassImport
            ? `${decl.name}['${fieldName}']`
            : (attr.type?.text ?? member?.type?.text ?? 'unknown')

        if (!props.has(attr.name)) {
            props.set(attr.name, { type: typeExpr, description: desc })
        }
        if (fieldName && fieldName !== attr.name && !props.has(fieldName)) {
            props.set(fieldName, { type: typeExpr, description: desc })
        }
    }

    const writableMembers = [...(decl.members ?? [])]
        .filter(
            (m) =>
                m.kind === 'field' &&
                !m.static &&
                !m.readonly &&
                (!m.privacy || m.privacy === 'public') &&
                m.name !== 'shadowRootOptions' &&
                m.name !== 'formAssociated' &&
                (!publicProps || publicProps.has(m.name)),
        )
        .sort((a, b) => compareStrings(a.name ?? '', b.name ?? ''))

    for (const mem of writableMembers) {
        if (props.has(mem.name)) continue
        const typeExpr = hasClassImport ? `${decl.name}['${mem.name}']` : (mem.type?.text ?? 'unknown')
        props.set(mem.name, { type: typeExpr, description: cleanDescription(mem.description) })
    }

    /** @type {Array<{ name: string, type: string, description?: string }>} */
    const events = []
    const seenEvents = new Set()
    for (const ev of [...(decl.events ?? [])].sort((a, b) => compareStrings(a.name ?? '', b.name ?? ''))) {
        if (!ev?.name || seenEvents.has(ev.name)) continue
        seenEvents.add(ev.name)
        let evType = sanitizeEventType(ev.type?.text ?? 'Event')

        // Ensure any referenced detail interface/type symbols are imported; otherwise fall back to CustomEvent<unknown>
        const referencedIds = evType.match(/\b[A-Z][A-Za-z0-9_]*\b/g) ?? []
        let missingSymbol = false
        for (const id of referencedIds) {
            if (['Event', 'CustomEvent', 'Record', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'InputEvent'].includes(id)) {
                continue
            }
            if (!trackSymbolImport(id)) {
                missingSymbol = true
            }
        }
        if (missingSymbol) {
            evType = evType.startsWith('CustomEvent') ? 'CustomEvent<unknown>' : 'Event'
        }

        events.push({
            name: ev.name,
            type: evType,
            description: cleanDescription(ev.description),
        })
    }

    return {
        tagName: decl.tagName,
        className: decl.name,
        description: cleanDescription(decl.summary ?? decl.description),
        props: [...props.entries()].sort(([a], [b]) => compareStrings(a, b)),
        events,
    }
}

/**
 * Formats sorted `import type { ... } from '...'` lines.
 *
 * @param {Map<string, Set<string>>} importsByModule
 * @returns {string[]}
 */
function formatTypeImportLines(importsByModule) {
    return [...importsByModule.entries()]
        .sort(([a], [b]) => compareStrings(a, b))
        .map(([specifier, symbols]) => {
            const sorted = [...symbols].sort(compareStrings)
            return `import type { ${sorted.join(', ')} } from '${specifier}'`
        })
}

/**
 * Generates `packages/mdc/src/types/jsx.ts` supporting React 19+, Preact, Solid,
 * and global `JSX.IntrinsicElements` augmentation.
 *
 * @param {any} manifest
 * @param {{ symbolToImport?: Map<string, string> }} [options]
 * @returns {string}
 */
export function generateJsxTypes(manifest, options = {}) {
    const symbolToImport = options.symbolToImport ?? new Map()
    const classPublicProps = options.classPublicProps ?? new Map()
    const elements = extractCustomElements(manifest)
    /** @type {Map<string, Set<string>>} */
    const importsByModule = new Map()

    const specs = elements.map(({ modulePath, declaration }) =>
        buildElementTypeSpec(modulePath, declaration, symbolToImport, importsByModule, classPublicProps),
    )

    const lines = [
        '/**',
        ' * @license',
        ' * Copyright 2026 Kai-Orion & Sandlada',
        ' * SPDX-License-Identifier: MIT',
        ' *',
        ' * @generated Generated from `custom-elements.json` by `scripts/generate-metadata.js`.',
        ' * Do not edit manually.',
        ' */',
        '',
        ...formatTypeImportLines(importsByModule),
    ]

    if (importsByModule.size > 0) {
        lines.push('')
    }

    lines.push(
        'export interface MDCJSXBaseAttributes {',
        '    id?: string',
        '    class?: string',
        '    className?: string',
        '    style?: string | Record<string, string | number | undefined>',
        '    slot?: string',
        '    part?: string',
        '    exportparts?: string',
        '    title?: string',
        '    tabIndex?: number',
        '    tabindex?: number | string',
        '    hidden?: boolean',
        "    dir?: 'ltr' | 'rtl' | 'auto'",
        '    lang?: string',
        '    role?: string',
        '    ref?: unknown',
        '    key?: string | number',
        '    children?: unknown',
        '    [key: `data-${string}`]: unknown',
        '    [key: `aria-${string}`]: unknown',
        '}',
        '',
        'export type MDCJSXElementProps<Own> = Omit<MDCJSXBaseAttributes, keyof Own> & Own',
        '',
    )

    for (const spec of specs) {
        const ownInterfaceName = `${spec.className ?? capitalize(spec.tagName.replace(/-([a-z])/g, (_, c) => c.toUpperCase()))}JSXOwnProps`
        lines.push(`export interface ${ownInterfaceName} {`)
        for (const [propName, info] of spec.props) {
            if (info.description) {
                lines.push(`    /** ${info.description.replace(/\*\//g, '* /').replace(/\n+/g, ' ')} */`)
            }
            lines.push(`    ${formatTsPropKey(propName)}?: ${info.type}`)
        }
        for (const ev of spec.events) {
            const handlerType = `(event: ${ev.type}) => void`
            const capKey = `on${capitalize(ev.name)}`
            const lowerKey = `on${ev.name}`
            const solidKey = `on:${ev.name}`
            const emittedKeys = new Set([capKey, lowerKey, solidKey])
            for (const key of [...emittedKeys].sort(compareStrings)) {
                if (ev.description) {
                    lines.push(`    /** ${ev.description.replace(/\*\//g, '* /').replace(/\n+/g, ' ')} */`)
                }
                lines.push(`    ${formatTsPropKey(key)}?: ${handlerType}`)
            }
        }
        lines.push('}', '')
    }

    lines.push('export interface MDCIntrinsicElements {')
    for (const spec of specs) {
        const ownInterfaceName = `${spec.className ?? capitalize(spec.tagName.replace(/-([a-z])/g, (_, c) => c.toUpperCase()))}JSXOwnProps`
        lines.push(`    '${spec.tagName}': MDCJSXElementProps<${ownInterfaceName}>`)
    }
    lines.push('}', '')

    lines.push(
        'declare global {',
        '    namespace JSX {',
        '        interface IntrinsicElements extends MDCIntrinsicElements {}',
        '    }',
        '}',
        '',
        '// @ts-ignore -- react is an optional consumer peer dependency',
        "declare module 'react' {",
        '    namespace JSX {',
        '        interface IntrinsicElements extends MDCIntrinsicElements {}',
        '    }',
        '}',
        '',
        '// @ts-ignore -- react/jsx-runtime is an optional consumer peer dependency',
        "declare module 'react/jsx-runtime' {",
        '    namespace JSX {',
        '        interface IntrinsicElements extends MDCIntrinsicElements {}',
        '    }',
        '}',
        '',
        '// @ts-ignore -- preact is an optional consumer peer dependency',
        "declare module 'preact' {",
        '    namespace JSX {',
        '        interface IntrinsicElements extends MDCIntrinsicElements {}',
        '    }',
        '}',
        '',
        '// @ts-ignore -- preact/jsx-runtime is an optional consumer peer dependency',
        "declare module 'preact/jsx-runtime' {",
        '    namespace JSX {',
        '        interface IntrinsicElements extends MDCIntrinsicElements {}',
        '    }',
        '}',
        '',
        '// @ts-ignore -- solid-js is an optional consumer peer dependency',
        "declare module 'solid-js' {",
        '    namespace JSX {',
        '        interface IntrinsicElements extends MDCIntrinsicElements {}',
        '    }',
        '}',
        '',
        '// @ts-ignore -- solid-js/jsx-runtime is an optional consumer peer dependency',
        "declare module 'solid-js/jsx-runtime' {",
        '    namespace JSX {',
        '        interface IntrinsicElements extends MDCIntrinsicElements {}',
        '    }',
        '}',
        '',
    )

    return lines.join('\n')
}

/**
 * Generates `packages/mdc/src/types/vue.ts` for Vue 3 `GlobalComponents` module augmentation
 * (Volar / vue-tsc IDE completion).
 *
 * @param {any} manifest
 * @param {{ symbolToImport?: Map<string, string> }} [options]
 * @returns {string}
 */
export function generateVueTypes(manifest, options = {}) {
    const symbolToImport = options.symbolToImport ?? new Map()
    const classPublicProps = options.classPublicProps ?? new Map()
    const elements = extractCustomElements(manifest)
    /** @type {Map<string, Set<string>>} */
    const importsByModule = new Map()

    const specs = elements.map(({ modulePath, declaration }) =>
        buildElementTypeSpec(modulePath, declaration, symbolToImport, importsByModule, classPublicProps),
    )

    const lines = [
        '/**',
        ' * @license',
        ' * Copyright 2026 Kai-Orion & Sandlada',
        ' * SPDX-License-Identifier: MIT',
        ' *',
        ' * @generated Generated from `custom-elements.json` by `scripts/generate-metadata.js`.',
        ' * Do not edit manually.',
        ' */',
        '',
        ...formatTypeImportLines(importsByModule),
    ]

    if (importsByModule.size > 0) {
        lines.push('')
    }

    lines.push(
        'export interface MDCVueBaseProps {',
        '    id?: string',
        '    class?: unknown',
        '    style?: unknown',
        '    slot?: string',
        '    part?: string',
        '    exportparts?: string',
        '    ref?: unknown',
        '    key?: string | number',
        '    [key: `data-${string}`]: unknown',
        '    [key: `aria-${string}`]: unknown',
        '}',
        '',
        'export type MDCVueComponent<Own> = new () => {',
        '    $props: Omit<MDCVueBaseProps, keyof Own> & Own',
        '}',
        '',
    )

    for (const spec of specs) {
        const ownInterfaceName = `${spec.className ?? capitalize(spec.tagName.replace(/-([a-z])/g, (_, c) => c.toUpperCase()))}VueOwnProps`
        lines.push(`export interface ${ownInterfaceName} {`)
        for (const [propName, info] of spec.props) {
            if (info.description) {
                lines.push(`    /** ${info.description.replace(/\*\//g, '* /').replace(/\n+/g, ' ')} */`)
            }
            lines.push(`    ${formatTsPropKey(propName)}?: ${info.type}`)
        }
        for (const ev of spec.events) {
            const handlerType = `(event: ${ev.type}) => void`
            const capKey = `on${capitalize(ev.name)}`
            const lowerKey = `on${ev.name}`
            const emittedKeys = new Set([capKey, lowerKey])
            for (const key of [...emittedKeys].sort(compareStrings)) {
                if (ev.description) {
                    lines.push(`    /** ${ev.description.replace(/\*\//g, '* /').replace(/\n+/g, ' ')} */`)
                }
                lines.push(`    ${formatTsPropKey(key)}?: ${handlerType}`)
            }
        }
        lines.push('}', '')
    }

    lines.push('export interface MDCVueGlobalComponents {')
    for (const spec of specs) {
        const ownInterfaceName = `${spec.className ?? capitalize(spec.tagName.replace(/-([a-z])/g, (_, c) => c.toUpperCase()))}VueOwnProps`
        lines.push(`    '${spec.tagName}': MDCVueComponent<${ownInterfaceName}>`)
    }
    lines.push('}', '')

    lines.push(
        '// @ts-ignore -- vue is an optional consumer peer dependency',
        "declare module 'vue' {",
        '    export interface GlobalComponents extends MDCVueGlobalComponents {}',
        '}',
        '',
        '// @ts-ignore -- @vue/runtime-core is an optional consumer peer dependency',
        "declare module '@vue/runtime-core' {",
        '    export interface GlobalComponents extends MDCVueGlobalComponents {}',
        '}',
        '',
    )

    return lines.join('\n')
}

/**
 * Writes text only if contents changed (or file does not exist) using LF newlines.
 *
 * @param {string} filePath
 * @param {string} content
 */
function writeDeterministic(filePath, content) {
    mkdirSync(dirname(filePath), { recursive: true })
    const normalized = content.replace(/\r\n/g, '\n')
    writeFileSync(filePath, normalized, 'utf8')
}

/**
 * Generates all IDE metadata JSON files and framework type declarations from `custom-elements.json`.
 *
 * @param {{ packageRoot?: string, manifestPath?: string }} [options]
 */
export function generateAllMetadata(options = {}) {
    const packageRoot = options.packageRoot ?? resolve(dirname(fileURLToPath(import.meta.url)), '..')
    const manifestPath = options.manifestPath ?? join(packageRoot, 'custom-elements.json')

    if (!existsSync(manifestPath)) {
        throw new Error(`custom-elements.json not found at ${manifestPath}. Run build:cem first.`)
    }

    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
    const pkgPath = join(packageRoot, 'package.json')
    const pkg = existsSync(pkgPath) ? JSON.parse(readFileSync(pkgPath, 'utf8')) : { name: '@sandlada/mdc', version: '0.0.0' }

    const { unionTypeMap, classPublicProps } = analyzeTypeScriptSources(packageRoot)
    const symbolToImport = collectComponentExports(packageRoot)

    const vscodeHtml = generateVscodeHtmlCustomData(manifest, { unionTypeMap, classPublicProps })
    const vscodeCss = generateVscodeCssCustomData(manifest)
    const webTypes = generateWebTypes(manifest, {
        packageName: pkg.name ?? '@sandlada/mdc',
        version: pkg.version ?? '0.0.0',
        unionTypeMap,
        classPublicProps,
    })
    const jsxSource = generateJsxTypes(manifest, { symbolToImport, classPublicProps })
    const vueSource = generateVueTypes(manifest, { symbolToImport, classPublicProps })

    writeDeterministic(join(packageRoot, 'vscode.html-custom-data.json'), `${JSON.stringify(vscodeHtml, null, 4)}\n`)
    writeDeterministic(join(packageRoot, 'vscode.css-custom-data.json'), `${JSON.stringify(vscodeCss, null, 4)}\n`)
    writeDeterministic(join(packageRoot, 'web-types.json'), `${JSON.stringify(webTypes, null, 4)}\n`)
    writeDeterministic(join(packageRoot, 'src', 'types', 'jsx.ts'), jsxSource)
    writeDeterministic(join(packageRoot, 'src', 'types', 'vue.ts'), vueSource)

    return {
        elementsCount: vscodeHtml.tags.length,
        valueSetsCount: vscodeHtml.valueSets.length,
        cssPropertiesCount: vscodeCss.properties.length,
        cssPartsCount: vscodeCss.pseudoElements.length,
    }
}

const isDirectExecution =
    typeof process !== 'undefined' &&
    Array.isArray(process.argv) &&
    process.argv[1] &&
    resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()

if (isDirectExecution) {
    const summary = generateAllMetadata()
    console.log(
        `Generated IDE metadata and JSX/Vue types: ${summary.elementsCount} elements, ${summary.valueSetsCount} valueSets, ${summary.cssPropertiesCount} CSS properties, ${summary.cssPartsCount} CSS parts.`,
    )
}
