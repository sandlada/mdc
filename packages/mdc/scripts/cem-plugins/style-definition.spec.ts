/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { create, ts } from '@custom-elements-manifest/analyzer'
import { afterEach, describe, expect, it } from 'vitest'
import { loadStyleTokens, styleDefinitionPlugin } from './style-definition.plugin.js'

interface CemCssProperty {
    name: string
    default?: string
    description?: string
}

interface CemDeclaration {
    kind: string
    name: string
    customElement?: boolean
    cssProperties?: CemCssProperty[]
}

interface CemManifest {
    modules: Array<{
        path: string
        declarations?: CemDeclaration[]
    }>
}

describe('loadStyleTokens & styleDefinitionPlugin', () => {
    const tempDirs: string[] = []

    afterEach(() => {
        while (tempDirs.length > 0) {
            rmSync(tempDirs.pop()!, { recursive: true, force: true })
        }
    })

    function makeTempPkg(): string {
        const root = mkdtempSync(join(tmpdir(), 'mdc-cem-style-'))
        tempDirs.push(root)
        mkdirSync(join(root, 'src', 'components'), { recursive: true })
        return root
    }

    it('returns empty map when no *.style.ts files exist', async () => {
        const root = makeTempPkg()
        const tokens = await loadStyleTokens(root)
        expect(tokens.size).toBe(0)
    })

    it('bundles *.style.ts via rolldown, skips demo/*-old, and extracts nested var/rgb defaults', async () => {
        const root = makeTempPkg()
        const widgetDir = join(root, 'src', 'components', 'widget')
        const demoDir = join(widgetDir, 'demo')
        const oldDir = join(root, 'src', 'components', 'widget-old')
        mkdirSync(demoDir, { recursive: true })
        mkdirSync(oldDir, { recursive: true })

        writeFileSync(
            join(widgetDir, 'widget.style.ts'),
            `
                import { css, unsafeCSS } from 'lit'
                const fallbackColor = unsafeCSS('rgb(10, 20, 30)')
                export const baseStyles = css\`
                    :host {
                        --_container-color: var(--mdc-widget-container-color, var(--md-sys-color-primary, \${fallbackColor}));
                        --_elevation: var(--mdc-widget-elevation, 0);
                    }
                \`
                export const arrayStyles = [
                    css\`:host { --_gap: var(--mdc-widget-gap, 8px); }\`,
                ]
            `,
            'utf8',
        )
        writeFileSync(
            join(demoDir, 'ignored.style.ts'),
            `export const demoStyle = ':host { --_x: var(--mdc-demo-ignored, 1px); }'`,
            'utf8',
        )
        writeFileSync(
            join(oldDir, 'ignored.style.ts'),
            `export const oldStyle = ':host { --_y: var(--mdc-old-ignored, 1px); }'`,
            'utf8',
        )

        const tokens = await loadStyleTokens(root)
        const widgetStyleFile = join(widgetDir, 'widget.style.ts')
        expect(tokens.size).toBe(1)
        const exportMap = tokens.get(widgetStyleFile)
        expect(exportMap?.get('baseStyles')).toEqual(
            new Map([
                ['--mdc-widget-container-color', 'var(--md-sys-color-primary, rgb(10, 20, 30))'],
                ['--mdc-widget-elevation', '0'],
            ]),
        )
        expect(exportMap?.get('arrayStyles')).toEqual(
            new Map([['--mdc-widget-gap', '8px']]),
        )
    })

    it('attaches cssProperties across inheritance, aliased imports, spread arrays, and preserves @cssprop descriptions', async () => {
        const root = makeTempPkg()
        const widgetDir = join(root, 'src', 'components', 'widget')
        mkdirSync(widgetDir, { recursive: true })

        writeFileSync(
            join(widgetDir, 'base.style.ts'),
            `
                import { css } from 'lit'
                export const sharedStyle = css\`
                    :host {
                        --_bg: var(--mdc-widget-bg, white);
                        --_fg: var(--mdc-widget-fg, black);
                    }
                \`
            `,
            'utf8',
        )
        writeFileSync(
            join(widgetDir, 'widget.style.ts'),
            `
                import { css } from 'lit'
                export const widgetStyles = css\`
                    :host {
                        --_bg: var(--mdc-widget-bg, blue);
                        --_radius: var(--mdc-widget-radius, 12px);
                    }
                \`
            `,
            'utf8',
        )

        const styleTokens = await loadStyleTokens(root)
        const modules = [
            ts.createSourceFile(
                'src/components/widget/base.ts',
                `
                    import { LitElement } from 'lit'
                    import { sharedStyle as parentCss } from './base.style.js'
                    export class BaseWidget extends LitElement {
                        static styles = parentCss
                    }
                `,
                ts.ScriptTarget.Latest,
                true,
            ),
            ts.createSourceFile(
                'src/components/widget/widget.ts',
                `
                    import { customElement } from 'lit/decorators.js'
                    import { BaseWidget } from './base.js'
                    import { widgetStyles } from './widget.style.js'
                    import './ignored.js'

                    /**
                     * @cssprop --mdc-widget-radius - Custom documented radius.
                     */
                    @customElement('mdc-widget')
                    export class MdcWidget extends BaseWidget {
                        static styles = [...super.styles, widgetStyles]
                    }
                    customElements.define('mdc-widget', MdcWidget)

                    export class UnstyledHelper {}
                `,
                ts.ScriptTarget.Latest,
                true,
            ),
        ]

        const manifest = create({
            modules,
            plugins: [styleDefinitionPlugin({ packageRoot: root, styleTokens })],
        }) as CemManifest

        const widgetDecl = manifest.modules[1].declarations?.find((d) => d.name === 'MdcWidget')
        expect(widgetDecl?.cssProperties).toEqual([
            {
                name       : '--mdc-widget-radius',
                description: 'Custom documented radius.',
            },
            {
                name   : '--mdc-widget-bg',
                default: 'blue',
            },
            {
                name   : '--mdc-widget-fg',
                default: 'black',
            },
        ])
    })
})
