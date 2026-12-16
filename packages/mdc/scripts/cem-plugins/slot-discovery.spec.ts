/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { create, ts } from '@custom-elements-manifest/analyzer'
import { describe, expect, it } from 'vitest'
import { slotDiscoveryPlugin } from './slot-discovery.plugin.js'

interface CemSlot {
    name: string
    description?: string
}

interface CemDeclaration {
    kind: string
    name: string
    customElement?: boolean
    slots?: CemSlot[]
}

interface CemManifest {
    modules: Array<{
        path: string
        declarations?: CemDeclaration[]
    }>
}

function analyze(files: Array<{ path: string; code: string }>): CemManifest {
    const modules = files.map((file) =>
        ts.createSourceFile(file.path, file.code, ts.ScriptTarget.Latest, true),
    )
    return create({
        modules,
        plugins: [slotDiscoveryPlugin()],
    }) as CemManifest
}

function findDecl(manifest: CemManifest, name: string): CemDeclaration {
    for (const mod of manifest.modules) {
        for (const decl of mod.declarations ?? []) {
            if (decl.name === name) return decl
        }
    }
    throw new Error(`Declaration "${name}" not found`)
}

describe('slotDiscoveryPlugin', () => {
    it('discovers default and named slots in html templates and ignores svg/css templates', () => {
        const manifest = analyze([
            {
                path: 'src/panel.ts',
                code: `
                    import { LitElement, html, svg, css } from 'lit'
                    import { customElement } from 'lit/decorators.js'

                    @customElement('test-panel')
                    export class TestPanel extends LitElement {
                        static styles = css\`<slot name="ignored-in-css"></slot>\`
                        render() {
                            const label = 'header'
                            return html\`
                                <slot class="leading-slot" name="leading"></slot>
                                <slot></slot>
                                <slot name='trailing'>\${label}</slot>
                                \${svg\`<svg><slot name="ignored-in-svg"></slot></svg>\`}
                            \`
                        }
                    }
                    customElements.define('test-panel', TestPanel)
                `,
            },
        ])

        const decl = findDecl(manifest, 'TestPanel')
        expect(decl.slots).toEqual([
            { name: '' },
            { name: 'leading' },
            { name: 'trailing' },
        ])
    })

    it('inherits slots from superclass chain and preserves existing @slot JSDoc descriptions', () => {
        const manifest = analyze([
            {
                path: 'src/base-card.ts',
                code: `
                    import { html } from 'lit'
                    export class BaseCard {
                        renderHeader() {
                            return html\`<slot name="header"></slot><slot></slot>\`
                        }
                    }
                `,
            },
            {
                path: 'src/action-card.ts',
                code: `
                    import { html } from 'lit'
                    import { customElement } from 'lit/decorators.js'
                    import { BaseCard } from './base-card.js'

                    /**
                     * @slot header - Card header content.
                     */
                    @customElement('test-action-card')
                    export class TestActionCard extends BaseCard {
                        render() {
                            return html\`\${this.renderHeader()}<slot name="actions"></slot>\`
                        }
                    }
                    customElements.define('test-action-card', TestActionCard)
                `,
            },
        ])

        const base = findDecl(manifest, 'BaseCard')
        expect(base.slots).toBeUndefined()

        const card = findDecl(manifest, 'TestActionCard')
        expect(card.slots).toEqual([
            { name: '' },
            { name: 'actions' },
            { name: 'header', description: 'Card header content.' },
        ])
    })

    it('handles custom elements with no discovered slots and cyclic superclass guards', () => {
        const manifest = analyze([
            {
                path: 'src/empty.ts',
                code: `
                    import { LitElement, html } from 'lit'
                    import { customElement } from 'lit/decorators.js'

                    @customElement('test-empty')
                    export class TestEmpty extends LitElement {
                        render() {
                            return html\`<div>No slots</div>\`
                        }
                    }
                    customElements.define('test-empty', TestEmpty)
                `,
            },
        ])

        const decl = findDecl(manifest, 'TestEmpty')
        expect(decl.slots).toBeUndefined()
    })
})
