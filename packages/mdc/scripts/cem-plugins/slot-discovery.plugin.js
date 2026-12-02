/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

/**
 * CEM plugin that discovers `<slot>` and `<slot name="...">` tags inside Lit
 * `html\`...\`` template literals on a component class and its superclass chain,
 * adding any slots not already documented via `@slot` JSDoc tags.
 */
export function slotDiscoveryPlugin() {
    /** @type {Map<string, Set<string>>} */
    const classSlots = new Map()

    return {
        name: 'mdc-slot-discovery',

        analyzePhase({ ts, node, moduleDoc }) {
            if (!ts.isClassDeclaration(node) || !node.name) {
                return
            }

            const key = `${moduleDoc.path}#${node.name.text}`
            const found = new Set()

            const visit = (n) => {
                if (ts.isTaggedTemplateExpression(n) && ts.isIdentifier(n.tag) && n.tag.text === 'html') {
                    let rawText = ''
                    if (ts.isNoSubstitutionTemplateLiteral(n.template)) {
                        rawText = n.template.text
                    } else if (ts.isTemplateExpression(n.template)) {
                        rawText =
                            n.template.head.text +
                            n.template.templateSpans.map((s) => s.literal.text).join(' ')
                    }

                    const slotRegex = /<slot(?:\s+[^>]*?name\s*=\s*["']([^"']+)["'])?[^>]*>/gi
                    let m
                    while ((m = slotRegex.exec(rawText)) !== null) {
                        found.add(m[1] ?? '')
                    }
                }
                ts.forEachChild(n, visit)
            }

            ts.forEachChild(node, visit)

            if (found.size > 0) {
                classSlots.set(key, found)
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
                        const slots = classSlots.get(`${cursor.modPath}#${cursor.decl.name}`)
                        if (slots) {
                            for (const s of slots) discovered.add(s)
                        }
                        const superName = cursor.decl.superclass?.name
                        cursor = superName ? declByName.get(superName) : undefined
                    }

                    if (discovered.size === 0) continue

                    const existing = new Map((decl.slots ?? []).map((s) => [s.name ?? '', s]))
                    for (const slotName of discovered) {
                        if (!existing.has(slotName)) {
                            existing.set(slotName, { name: slotName })
                        }
                    }

                    decl.slots = [...existing.values()].sort((a, b) =>
                        (a.name ?? '').localeCompare(b.name ?? '')
                    )
                }
            }
        },
    }
}
