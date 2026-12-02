/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

/**
 * CEM plugin that resolves `@sandlada/mdc`'s `composeMixin(...mixins)(BaseClass)`
 * heritage expression on class declarations.
 *
 * Without this plugin, `@custom-elements-manifest/analyzer` sees a raw
 * `CallExpression` in `extends` and fails to link `BaseClass` and the
 * composed mixins.
 */
export function composeMixinPlugin() {
    return {
        name: 'mdc-compose-mixin',
        analyzePhase({ ts, node, moduleDoc }) {
            if (!ts.isClassDeclaration(node) || !node.name || !node.heritageClauses) {
                return
            }

            const className = node.name.text
            const classDoc = moduleDoc.declarations?.find(
                (d) => d.kind === 'class' && d.name === className
            )
            if (!classDoc) {
                return
            }

            for (const clause of node.heritageClauses) {
                if (clause.token !== ts.SyntaxKind.ExtendsKeyword) {
                    continue
                }

                for (const typeNode of clause.types) {
                    const expr = typeNode.expression
                    if (!ts.isCallExpression(expr)) {
                        continue
                    }

                    const inner = expr.expression
                    if (!ts.isCallExpression(inner)) {
                        continue
                    }

                    if (!ts.isIdentifier(inner.expression) || inner.expression.text !== 'composeMixin') {
                        continue
                    }

                    const baseArg = expr.arguments[0]
                    if (baseArg && ts.isIdentifier(baseArg)) {
                        classDoc.superclass = {
                            name: baseArg.text,
                        }
                    }

                    const existingMixins = new Set((classDoc.mixins ?? []).map((m) => m.name))
                    const newMixins = [...(classDoc.mixins ?? [])]

                    for (const arg of inner.arguments) {
                        if (ts.isIdentifier(arg) && !existingMixins.has(arg.text)) {
                            existingMixins.add(arg.text)
                            newMixins.push({ name: arg.text })
                        }
                    }

                    if (newMixins.length > 0) {
                        classDoc.mixins = newMixins
                    }
                }
            }
        },
    }
}
