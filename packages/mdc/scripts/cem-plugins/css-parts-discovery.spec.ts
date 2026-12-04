/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { create, ts } from '@custom-elements-manifest/analyzer'
import { describe, expect, it } from 'vitest'
import { composeMixinPlugin } from './compose-mixin.plugin.js'
import {
    collectExportPartTokens,
    collectPartTokens,
    cssPartsDiscoveryPlugin,
} from './css-parts-discovery.plugin.js'

interface CemCssPart {
    name: string
    description?: string
}

interface CemDeclaration {
    kind: string
    name: string
    customElement?: boolean
    tagName?: string
    cssParts?: CemCssPart[]
}

interface CemManifest {
    modules: Array<{
        path: string
        declarations?: CemDeclaration[]
    }>
}

function analyzeModules(files: Array<{ path: string; code: string }>): CemManifest {
    const modules = files.map((file) =>
        ts.createSourceFile(file.path, file.code, ts.ScriptTarget.Latest, true),
    )
    return create({
        modules,
        plugins: [composeMixinPlugin(), cssPartsDiscoveryPlugin()],
    }) as CemManifest
}

function findDeclaration(manifest: CemManifest, name: string): CemDeclaration {
    for (const mod of manifest.modules) {
        for (const decl of mod.declarations ?? []) {
            if (decl.name === name) {
                return decl
            }
        }
    }
    throw new Error(`Declaration "${name}" not found in manifest`)
}

describe('collectPartTokens', () => {
    it.each([
        ['container', ['container']],
        ['drag-handle handle', ['drag-handle', 'handle']],
        ['pane pane-__CEM_EXPR__', ['pane']],
        ['  leading-icon   trailing-icon  ', ['leading-icon', 'trailing-icon']],
        ['', []],
        ['123invalid valid-part', ['valid-part']],
    ])('parses part="%s" into %j', (input, expected) => {
        const set = new Set<string>()
        collectPartTokens(input, set)
        expect([...set]).toEqual(expected)
    })
})

describe('collectExportPartTokens', () => {
    it.each([
        ['container', ['container']],
        ['container, label, input', ['container', 'label', 'input']],
        ['surface: elevation-surface', ['elevation-surface']],
        [
            'surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer',
            ['ripple-surface', 'hover-state-layer', 'focus-state-layer', 'press-state-layer'],
        ],
        ['container: field-container,\n  input: field-input', ['field-container', 'field-input']],
        ['__CEM_EXPR__, valid', ['valid']],
        ['', []],
    ])('parses exportparts="%s" into %j', (input, expected) => {
        const set = new Set<string>()
        collectExportPartTokens(input, set)
        expect([...set]).toEqual(expected)
    })
})

describe('cssPartsDiscoveryPlugin', () => {
    it('discovers part attributes across html and svg templates', () => {
        const manifest = analyzeModules([
            {
                path: 'src/simple.ts',
                code: `
                    import { LitElement, html, svg } from 'lit'
                    import { customElement } from 'lit/decorators.js'

                    @customElement('test-simple')
                    export class TestSimple extends LitElement {
                        render() {
                            return html\`
                                <div part="container">
                                    <span part="label">Hello</span>
                                    \${svg\`<svg part="icon"><circle part="indicator" /></svg>\`}
                                </div>
                            \`
                        }
                    }
                `,
            },
        ])

        const decl = findDeclaration(manifest, 'TestSimple')
        expect(decl.cssParts?.map((p) => p.name)).toEqual([
            'container',
            'icon',
            'indicator',
            'label',
        ])
    })

    it('discovers aliased and unaliased exportparts on composite components', () => {
        const manifest = analyzeModules([
            {
                path: 'src/composite.ts',
                code: `
                    import { LitElement, html } from 'lit'
                    import { customElement } from 'lit/decorators.js'

                    @customElement('test-composite')
                    export class TestComposite extends LitElement {
                        render() {
                            return html\`
                                <test-field
                                    part="field"
                                    exportparts="container: field-container, label, input: field-input"
                                >
                                    <input part="input" />
                                </test-field>
                            \`
                        }
                    }
                `,
            },
        ])

        const decl = findDeclaration(manifest, 'TestComposite')
        expect(decl.cssParts?.map((p) => p.name)).toEqual([
            'field',
            'field-container',
            'field-input',
            'input',
            'label',
        ])
    })

    it('merges parts from superclass chain and composeMixin mixins', () => {
        const manifest = analyzeModules([
            {
                path: 'src/ripple.mixin.ts',
                code: `
                    import { html } from 'lit'
                    export function mixinTestRipple(base) {
                        return class extends base {
                            renderRipple() {
                                return html\`<test-ripple part="ripple" exportparts="surface: ripple-surface, hover-state-layer"></test-ripple>\`
                            }
                        }
                    }
                `,
            },
            {
                path: 'src/base.ts',
                code: `
                    import { LitElement, html } from 'lit'
                    import { mixinTestRipple } from './ripple.mixin.js'
                    export class BaseWidget extends composeMixin(mixinTestRipple)(LitElement) {
                        render() {
                            return html\`<div part="container">\${this.renderRipple()}<span part="body"></span></div>\`
                        }
                    }
                `,
            },
            {
                path: 'src/widget.ts',
                code: `
                    import { customElement } from 'lit/decorators.js'
                    import { BaseWidget } from './base.js'
                    @customElement('test-widget')
                    export class TestWidget extends BaseWidget {}
                    customElements.define('test-widget', TestWidget)
                `,
            },
        ])

        const decl = findDeclaration(manifest, 'TestWidget')
        expect(decl.cssParts?.map((p) => p.name)).toEqual([
            'body',
            'container',
            'hover-state-layer',
            'ripple',
            'ripple-surface',
        ])
    })

    it('handles dynamic part expressions and preserves existing @csspart descriptions', () => {
        const manifest = analyzeModules([
            {
                path: 'src/dynamic.ts',
                code: `
                    import { LitElement, html } from 'lit'
                    import { customElement } from 'lit/decorators.js'

                    /**
                     * @csspart surface - Documented surface description.
                     */
                    @customElement('test-dynamic')
                    export class TestDynamic extends LitElement {
                        render() {
                            const role = 'list'
                            const active = true
                            return html\`
                                <div part="surface">
                                    <div part="pane pane-\${role}\${active ? ' levitated-pane' : ''}"></div>
                                    <button part=\${active ? 'page-button selected' : 'page-button'}></button>
                                </div>
                            \`
                        }
                    }
                `,
            },
        ])

        const decl = findDeclaration(manifest, 'TestDynamic')
        expect(decl.cssParts).toEqual([
            { name: 'levitated-pane' },
            { name: 'page-button' },
            { name: 'pane' },
            { name: 'selected' },
            { name: 'surface', description: 'Documented surface description.' },
        ])
    })
})
