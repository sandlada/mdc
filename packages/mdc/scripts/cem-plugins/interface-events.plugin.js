/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { dirname, resolve } from 'node:path'

/**
 * CEM plugin that reads `I*Events` / `IMDC*Events` interfaces from
 * `*.interface.ts` files during `analyzePhase` and merges their event
 * contracts into the custom element declarations in that component directory.
 *
 * @param {{ packageRoot: string }} options
 */
export function interfaceEventsPlugin({ packageRoot }) {
    /** @type {Map<string, Array<{ name: string, type?: { text: string } }>>} */
    const dirEvents = new Map()

    return {
        name: 'mdc-interface-events',

        analyzePhase({ ts, node, moduleDoc }) {
            if (!moduleDoc.path.endsWith('.interface.ts')) {
                return
            }
            if (!ts.isInterfaceDeclaration(node) || !/^I(MDC)?.*Events$/.test(node.name.text)) {
                return
            }

            const dirPath = dirname(resolve(packageRoot, moduleDoc.path))
            const sf = node.getSourceFile()
            const list = dirEvents.get(dirPath) ?? []

            for (const member of node.members) {
                if (!ts.isPropertySignature(member) || !member.name) continue
                let eventName = ''
                if (ts.isStringLiteral(member.name)) {
                    eventName = member.name.text
                } else if (ts.isIdentifier(member.name)) {
                    eventName = member.name.text
                }
                if (!eventName) continue

                const typeText = member.type ? member.type.getText(sf).trim() : undefined
                list.push({
                    name: eventName,
                    ...(typeText ? { type: { text: typeText } } : {}),
                })
            }

            if (list.length > 0) {
                dirEvents.set(dirPath, list)
            }
        },

        packageLinkPhase({ customElementsManifest }) {
            for (const mod of customElementsManifest.modules ?? []) {
                const fullDir = dirname(resolve(packageRoot, mod.path))
                const events = dirEvents.get(fullDir)
                if (!events || events.length === 0) continue

                for (const decl of mod.declarations ?? []) {
                    if (decl.kind !== 'class' || !decl.customElement) continue

                    const existing = new Map((decl.events ?? []).map((e) => [e.name, e]))
                    for (const ev of events) {
                        const prev = existing.get(ev.name)
                        if (!prev) {
                            existing.set(ev.name, { ...ev })
                        } else if (!prev.type && ev.type) {
                            prev.type = ev.type
                        }
                    }
                    if (existing.size > 0) {
                        decl.events = [...existing.values()]
                    }
                }
            }
        },
    }
}
