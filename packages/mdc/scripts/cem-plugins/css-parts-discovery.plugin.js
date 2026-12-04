/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

const ExprSentinel = '__CEM_EXPR__'
const ValidPartNamePattern = /^[a-zA-Z_-][a-zA-Z0-9_-]*$/

/**
 * Extracts static string literal values from simple conditional / logical
 * expressions used inside Lit `part=${...}` or `exportparts=${...}` bindings.
 *
 * @param {import('typescript')} ts
 * @param {import('typescript').Expression} expr
 * @returns {string[]}
 */
function extractStringLiteralsFromExpression(ts, expr) {
    if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
        return [expr.text]
    }
    if (ts.isParenthesizedExpression(expr)) {
        return extractStringLiteralsFromExpression(ts, expr.expression)
    }
    if (ts.isConditionalExpression(expr)) {
        return [
            ...extractStringLiteralsFromExpression(ts, expr.whenTrue),
            ...extractStringLiteralsFromExpression(ts, expr.whenFalse),
        ]
    }
    if (ts.isBinaryExpression(expr)) {
        const op = expr.operatorToken.kind
        if (
            op === ts.SyntaxKind.BarBarToken ||
            op === ts.SyntaxKind.AmpersandAmpersandToken ||
            op === ts.SyntaxKind.QuestionQuestionToken
        ) {
            return [
                ...extractStringLiteralsFromExpression(ts, expr.left),
                ...extractStringLiteralsFromExpression(ts, expr.right),
            ]
        }
    }
    return []
}

/**
 * Parses a `part="..."` attribute value into valid CSS shadow part names.
 *
 * @param {string} raw
 * @param {Set<string>} target
 */
export function collectPartTokens(raw, target) {
    for (const token of raw.split(/\s+/)) {
        const trimmed = token.trim()
        if (!trimmed || trimmed.includes(ExprSentinel)) continue
        if (ValidPartNamePattern.test(trimmed)) {
            target.add(trimmed)
        }
    }
}

/**
 * Parses an `exportparts="..."` attribute value into exported (aliased/mapped)
 * CSS shadow part names exposed on the host element.
 *
 * Supports both `partA, partB` and aliased `innerPart: outerPart` forms.
 *
 * @param {string} raw
 * @param {Set<string>} target
 */
export function collectExportPartTokens(raw, target) {
    for (const entry of raw.split(',')) {
        const trimmed = entry.trim()
        if (!trimmed || trimmed.includes(ExprSentinel)) continue
        const colonIndex = trimmed.indexOf(':')
        const exported = (colonIndex !== -1 ? trimmed.slice(colonIndex + 1) : trimmed).trim()
        if (exported && ValidPartNamePattern.test(exported)) {
            target.add(exported)
        }
    }
}

/**
 * Extracts `part` and `exportparts` names from a Lit `html\`...\`` or
 * `svg\`...\`` tagged template expression AST node.
 *
 * @param {import('typescript')} ts
 * @param {import('typescript').TaggedTemplateExpression} taggedTemplate
 * @param {Set<string>} target
 */
function collectPartsFromTemplate(ts, taggedTemplate, target) {
    const tpl = taggedTemplate.template
    let combined = ''

    if (ts.isNoSubstitutionTemplateLiteral(tpl)) {
        combined = tpl.text
    } else if (ts.isTemplateExpression(tpl)) {
        combined = tpl.head.text
        for (const span of tpl.templateSpans) {
            const trimmedHead = combined.trimEnd()
            const attrMatch = /(?:^|\s)(part|exportparts)\s*=\s*(?:(["'])[^"']*)?$/.exec(trimmedHead)

            if (attrMatch) {
                const attrName = attrMatch[1]
                const values = extractStringLiteralsFromExpression(ts, span.expression)
                for (const val of values) {
                    if (attrName === 'exportparts') {
                        collectExportPartTokens(val, target)
                    } else {
                        collectPartTokens(val, target)
                    }
                }
            }

            combined += ExprSentinel + span.literal.text
        }
    }

    const attrPattern = /(?:^|\s)(part|exportparts)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
    let match
    while ((match = attrPattern.exec(combined)) !== null) {
        const attrName = match[1]
        const rawValue = match[2] ?? match[3] ?? ''
        if (attrName === 'exportparts') {
            collectExportPartTokens(rawValue, target)
        } else {
            collectPartTokens(rawValue, target)
        }
    }
}

/**
 * Walks an AST subtree collecting all `part` and `exportparts` names inside
 * Lit `html\`...\`` and `svg\`...\`` tagged templates.
 *
 * @param {import('typescript')} ts
 * @param {import('typescript').Node} rootNode
 * @returns {Set<string>}
 */
function scanNodeForParts(ts, rootNode) {
    /** @type {Set<string>} */
    const found = new Set()

    const visit = (n) => {
        if (
            ts.isTaggedTemplateExpression(n) &&
            ts.isIdentifier(n.tag) &&
            (n.tag.text === 'html' || n.tag.text === 'svg')
        ) {
            collectPartsFromTemplate(ts, n, found)
        }
        ts.forEachChild(n, visit)
    }

    ts.forEachChild(rootNode, visit)
    return found
}

/**
 * CEM plugin that discovers `part="..."` and `exportparts="..."` attributes inside
 * Lit `html\`...\`` / `svg\`...\`` templates on component classes, their
 * superclass chains, and composed mixins, emitting them into `cssParts` in
 * `custom-elements.json` while preserving any existing `@csspart` descriptions.
 */
export function cssPartsDiscoveryPlugin() {
    /** @type {Map<string, Set<string>>} */
    const classParts = new Map()
    /** @type {Map<string, Set<string>>} */
    const mixinPartsByName = new Map()

    return {
        name: 'mdc-css-parts-discovery',

        analyzePhase({ ts, node, moduleDoc }) {
            if (ts.isClassDeclaration(node) && node.name) {
                const found = scanNodeForParts(ts, node)
                if (found.size > 0) {
                    classParts.set(`${moduleDoc.path}#${node.name.text}`, found)
                }
                return
            }

            if (ts.isFunctionDeclaration(node) && node.name) {
                const found = scanNodeForParts(ts, node)
                if (found.size > 0) {
                    const existing = mixinPartsByName.get(node.name.text) ?? new Set()
                    for (const p of found) existing.add(p)
                    mixinPartsByName.set(node.name.text, existing)
                }
                return
            }

            if (ts.isVariableStatement(node)) {
                for (const decl of node.declarationList.declarations) {
                    if (
                        ts.isIdentifier(decl.name) &&
                        decl.initializer &&
                        (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer))
                    ) {
                        const found = scanNodeForParts(ts, decl.initializer)
                        if (found.size > 0) {
                            const existing = mixinPartsByName.get(decl.name.text) ?? new Set()
                            for (const p of found) existing.add(p)
                            mixinPartsByName.set(decl.name.text, existing)
                        }
                    }
                }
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
                    if (decl.kind !== 'class' || !decl.customElement) continue

                    /** @type {Set<string>} */
                    const discovered = new Set()
                    let cursor = { modPath: mod.path, decl }
                    const visited = new Set()

                    while (cursor && !visited.has(cursor.decl.name)) {
                        visited.add(cursor.decl.name)

                        const parts = classParts.get(`${cursor.modPath}#${cursor.decl.name}`)
                        if (parts) {
                            for (const p of parts) discovered.add(p)
                        }

                        for (const mixinRef of cursor.decl.mixins ?? []) {
                            const mixinParts = mixinRef?.name ? mixinPartsByName.get(mixinRef.name) : undefined
                            if (mixinParts) {
                                for (const p of mixinParts) discovered.add(p)
                            }
                        }

                        const superName = cursor.decl.superclass?.name
                        cursor = superName ? declByName.get(superName) : undefined
                    }

                    if (discovered.size === 0) continue

                    const existing = new Map((decl.cssParts ?? []).map((p) => [p.name, p]))
                    for (const partName of discovered) {
                        if (!existing.has(partName)) {
                            existing.set(partName, { name: partName })
                        }
                    }

                    decl.cssParts = [...existing.values()].sort((a, b) =>
                        a.name.localeCompare(b.name)
                    )
                }
            }
        },
    }
}
