/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { ts } from '@custom-elements-manifest/analyzer'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
    extractCustomElements,
    extractReferencedMdTokens,
    generateAllMetadata,
    generateJsxTypes,
    generateVscodeCssCustomData,
    generateVscodeHtmlCustomData,
    generateVueTypes,
    generateWebTypes,
    resolveAttributeValues,
    sanitizeEventType,
} from './generate-metadata.js'

const tempDirs: string[] = []

afterEach(() => {
    while (tempDirs.length > 0) {
        const dir = tempDirs.pop()
        if (dir && existsSync(dir)) {
            rmSync(dir, { recursive: true, force: true })
        }
    }
})

function createFixtureManifest(reversed = false) {
    const buttonModule = {
        path: 'src/components/button/button.ts',
        declarations: [
            {
                kind: 'class',
                name: 'BaseButton',
                customElement: true,
                members: [{ kind: 'field', name: 'internalOnly', type: { text: 'string' } }],
            },
            {
                kind: 'class',
                name: 'MDCButton',
                tagName: 'mdc-button',
                customElement: true,
                summary: 'Material Design 3 button component.',
                attributes: [
                    {
                        name: 'variant',
                        fieldName: 'variant',
                        type: { text: 'ButtonVariant' },
                        default: "'filled'",
                        description: 'Visual style variant.',
                    },
                    {
                        name: 'disabled',
                        fieldName: 'disabled',
                        type: { text: 'boolean' },
                        default: 'false',
                        description: 'Disables user interaction.',
                    },
                    {
                        name: 'aria-label-text',
                        fieldName: 'ariaLabelText',
                        type: { text: "'primary' | 'secondary'" },
                    },
                ],
                members: [
                    {
                        kind: 'field',
                        name: 'variant',
                        type: { text: 'ButtonVariant' },
                        privacy: 'public',
                    },
                    {
                        kind: 'field',
                        name: 'disabled',
                        type: { text: 'boolean' },
                        privacy: 'public',
                    },
                    {
                        kind: 'field',
                        name: 'ariaLabelText',
                        type: { text: "'primary' | 'secondary'" },
                        privacy: 'public',
                    },
                    {
                        kind: 'field',
                        name: 'isFocused',
                        type: { text: 'boolean' },
                        readonly: true,
                        privacy: 'public',
                    },
                    {
                        kind: 'field',
                        name: 'complexData',
                        type: { text: 'Record<string, unknown>' },
                        privacy: 'public',
                    },
                    {
                        kind: 'field',
                        name: 'secretState',
                        type: { text: 'string' },
                        privacy: 'private',
                    },
                    {
                        kind: 'field',
                        name: 'shadowRootOptions',
                        type: { text: 'ShadowRootInit' },
                        static: true,
                    },
                ],
                events: [
                    {
                        name: 'button-press',
                        type: { text: 'CustomEvent<IMDCButtonPressDetail>' },
                        description: 'Fired when activated.',
                    },
                    {
                        name: 'change',
                        type: { text: 'Event' },
                    },
                ],
                slots: [
                    { name: 'icon', description: 'Leading or trailing icon.' },
                    { name: '', description: 'Button label content.' },
                ],
                cssParts: [
                    { name: 'container', description: 'Root button container.' },
                    { name: 'label' },
                ],
                cssProperties: [
                    {
                        name: '--mdc-button-container-color',
                        default: 'var(--md-sys-color-primary, light-dark(#006d38, #76f29e))',
                        description: 'Background color.',
                    },
                    {
                        name: '--md-comp-button-shape',
                        default: '9999px',
                    },
                ],
            },
        ],
    }

    const alertModule = {
        path: 'src/components/alert/alert.ts',
        declarations: [
            {
                kind: 'class',
                name: 'MDCAlert',
                tagName: 'mdc-alert',
                customElement: true,
                description: 'Material Design alert banner.',
                attributes: [
                    {
                        name: 'tone',
                        fieldName: 'tone',
                        type: { text: "'info' | 'warning'" },
                    },
                    {
                        name: 'open',
                        fieldName: 'open',
                        type: { text: 'boolean | undefined' },
                    },
                ],
                members: [
                    { kind: 'field', name: 'tone', type: { text: "'info' | 'warning'" }, privacy: 'public' },
                    { kind: 'field', name: 'open', type: { text: 'boolean | undefined' }, privacy: 'public' },
                ],
                events: [
                    {
                        name: 'row-click',
                        type: { text: 'CustomEvent<IMDCDataTableRowClickDetail<T>>' },
                    },
                ],
                slots: [{ name: '', description: 'Alert message.' }],
                cssParts: [{ name: 'container', description: 'Alert container.' }],
                cssProperties: [
                    {
                        name: '--mdc-button-container-color',
                        default: 'var(--md-sys-color-primary, light-dark(#006d38, #76f29e))',
                    },
                ],
            },
        ],
    }

    const modules = reversed ? [alertModule, buttonModule] : [buttonModule, alertModule]
    if (reversed) {
        buttonModule.declarations[1].attributes.reverse()
        buttonModule.declarations[1].events.reverse()
        buttonModule.declarations[1].slots.reverse()
        buttonModule.declarations[1].cssParts.reverse()
        buttonModule.declarations[1].cssProperties.reverse()
    }

    return { schemaVersion: '1.0.0', modules }
}

describe('extractCustomElements', () => {
    it('filters out declarations without tagName and sorts deterministically', () => {
        const elements = extractCustomElements(createFixtureManifest(true))
        expect(elements.map((e) => e.declaration.tagName)).toEqual(['mdc-alert', 'mdc-button'])
    })
})

describe('resolveAttributeValues', () => {
    const unionMap = new Map<string, string[]>([
        ['ButtonVariant', ['elevated', 'filled', 'outlined']],
        ['SeparatorKind', ['chevron', 'slash']],
    ])

    it.each([
        [{ name: 'disabled', type: { text: 'boolean' } }, undefined, { isBoolean: true, values: [], rawType: 'boolean' }],
        [
            { name: 'open', type: { text: 'boolean | undefined' } },
            undefined,
            { isBoolean: true, values: [], rawType: 'boolean | undefined' },
        ],
        [
            { name: 'size', type: { text: "'small' | 'large' | 'medium'" } },
            undefined,
            { isBoolean: false, values: ['large', 'medium', 'small'], rawType: "'small' | 'large' | 'medium'" },
        ],
        [
            { name: 'variant', type: { text: 'ButtonVariant' } },
            undefined,
            { isBoolean: false, values: ['elevated', 'filled', 'outlined'], rawType: 'ButtonVariant' },
        ],
        [
            { name: 'separator', type: { text: 'SeparatorKind | (string & {})' } },
            undefined,
            { isBoolean: false, values: ['chevron', 'slash'], rawType: 'SeparatorKind | (string & {})' },
        ],
        [
            { name: 'label', type: { text: 'string' } },
            undefined,
            { isBoolean: false, values: [], rawType: 'string' },
        ],
    ])('resolves attribute type %j', (attr, member, expected) => {
        expect(resolveAttributeValues(attr, member, unionMap)).toEqual(expected)
    })
})

describe('extractReferencedMdTokens', () => {
    it('preserves balanced nested parentheses inside var() fallbacks', () => {
        const result = extractReferencedMdTokens('var(--md-sys-color-background, light-dark(#f4fbf1, #0e150f))')
        expect(result).toEqual([
            { name: '--md-sys-color-background', fallback: 'light-dark(#f4fbf1, #0e150f)' },
        ])
    })

    it('handles multiple tokens and tokens without fallbacks', () => {
        const result = extractReferencedMdTokens(
            'var(--md-sys-color-primary) var(--md-comp-field-outline, var(--md-sys-color-outline, #727970))',
        )
        expect(result).toEqual([
            { name: '--md-sys-color-primary', fallback: undefined },
            { name: '--md-comp-field-outline', fallback: 'var(--md-sys-color-outline, #727970)' },
            { name: '--md-sys-color-outline', fallback: '#727970' },
        ])
    })
})

describe('sanitizeEventType', () => {
    it.each([
        ['CustomEvent<IMDCDataTableRowClickDetail<T>>', 'CustomEvent<IMDCDataTableRowClickDetail>'],
        ['CustomEvent<void>', 'CustomEvent<void>'],
        ['', 'Event'],
        [undefined, 'Event'],
    ])('sanitizes %j -> %j', (input, expected) => {
        expect(sanitizeEventType(input as string)).toBe(expected)
    })
})

describe('generateVscodeHtmlCustomData', () => {
    it('produces deterministic HTML custom data with valueSets, slots, events, and cssParts', () => {
        const unionTypeMap = new Map([['ButtonVariant', ['elevated', 'filled', 'outlined']]])
        const forward = generateVscodeHtmlCustomData(createFixtureManifest(false), { unionTypeMap })
        const reversed = generateVscodeHtmlCustomData(createFixtureManifest(true), { unionTypeMap })

        expect(forward).toEqual(reversed)
        expect(forward).toMatchObject({
            version: 1.1,
        })

        const typed = forward as {
            tags: Array<{
                name: string
                description?: { value: string }
                attributes: Array<{ name: string; valueSet?: string }>
            }>
            valueSets: Array<{ name: string; values: Array<{ name: string }> }>
        }

        expect(typed.tags.map((t) => t.name)).toEqual(['mdc-alert', 'mdc-button'])

        const buttonTag = typed.tags[1]
        const variantAttr = buttonTag.attributes.find((a) => a.name === 'variant')
        const disabledAttr = buttonTag.attributes.find((a) => a.name === 'disabled')

        expect(disabledAttr?.valueSet).toBe('v')
        expect(variantAttr?.valueSet).toBe('mdc-button-variant')
        expect(typed.valueSets).toContainEqual({
            name: 'mdc-button-variant',
            values: [{ name: 'elevated' }, { name: 'filled' }, { name: 'outlined' }],
        })
        expect(buttonTag.description?.value).toContain('**Slots**')
        expect(buttonTag.description?.value).toContain('**Events**')
        expect(buttonTag.description?.value).toContain('**CSS Shadow Parts**')
        expect(buttonTag.description?.value).toContain('`::part(container)`')
    })
})

describe('generateVscodeCssCustomData', () => {
    it('emits deduplicated CSS properties, referenced --md-sys tokens, and ::part() pseudo-elements', () => {
        const forward = generateVscodeCssCustomData(createFixtureManifest(false)) as {
            version: number
            properties: Array<{ name: string; description: { value: string } }>
            pseudoElements: Array<{ name: string; description: { value: string } }>
        }
        const reversed = generateVscodeCssCustomData(createFixtureManifest(true))

        expect(forward).toEqual(reversed)
        expect(forward.version).toBe(1.1)
        expect(forward.properties.map((p) => p.name)).toEqual([
            '--md-comp-button-shape',
            '--md-sys-color-primary',
            '--mdc-button-container-color',
        ])
        expect(forward.properties[1].description.value).toContain('light-dark(#006d38, #76f29e)')
        expect(forward.pseudoElements.map((p) => p.name)).toEqual(['::part(container)', '::part(label)'])
        expect(forward.pseudoElements[0].description.value).toContain('mdc-alert, mdc-button')
    })
})

describe('generateWebTypes', () => {
    it('emits JetBrains web-types v2 with html elements, attributes, js properties/events, slots, and css', () => {
        const unionTypeMap = new Map([['ButtonVariant', ['elevated', 'filled', 'outlined']]])
        const webTypes = generateWebTypes(createFixtureManifest(false), {
            packageName: '@sandlada/mdc',
            version: '0.3.0',
            unionTypeMap,
        }) as {
            name: string
            version: string
            contributions: {
                html: { elements: Array<Record<string, any>> }
                css: { parts: Array<{ name: string }>; properties: Array<{ name: string }> }
            }
        }

        expect(webTypes.name).toBe('@sandlada/mdc')
        expect(webTypes.version).toBe('0.3.0')
        const button = webTypes.contributions.html.elements.find((e) => e.name === 'mdc-button')!
        expect(button.source).toEqual({ module: '@sandlada/mdc/components/button', symbol: 'MDCButton' })
        expect(button.attributes.find((a: any) => a.name === 'variant').value).toEqual({
            kind: 'plain',
            type: "'elevated' | 'filled' | 'outlined'",
        })
        expect(button.js.properties.find((p: any) => p.name === 'isFocused')['read-only']).toBe(true)
        expect(button.js.properties.some((p: any) => p.name === 'secretState')).toBe(false)
        expect(button.js.properties.some((p: any) => p.name === 'shadowRootOptions')).toBe(false)
        expect(button.js.events.map((e: any) => e.name)).toEqual(['button-press', 'change'])
        expect(button.slots.map((s: any) => s.name)).toEqual(['', 'icon'])
        expect(button.css.parts.map((p: any) => p.name)).toEqual(['container', 'label'])
        expect(webTypes.contributions.css.parts.map((p) => p.name)).toEqual(['container', 'label'])
        expect(webTypes.contributions.css.properties.map((p) => p.name)).toEqual([
            '--md-comp-button-shape',
            '--mdc-button-container-color',
        ])
    })
})

describe('generateJsxTypes & generateVueTypes', () => {
    const symbolToImport = new Map<string, string>([
        ['MDCButton', '../components/button/index.js'],
        ['MDCAlert', '../components/alert/index.js'],
        ['IMDCButtonPressDetail', '../components/button/index.js'],
        ['IMDCDataTableRowClickDetail', '../components/data-table/index.js'],
    ])

    it('generates valid JSX TypeScript declarations without trailing semicolons', () => {
        const jsx = generateJsxTypes(createFixtureManifest(false), { symbolToImport })
        expect(jsx).toEqual(generateJsxTypes(createFixtureManifest(true), { symbolToImport }))

        // No trailing semicolons per repo TS convention
        const semicolonLines = jsx
            .split('\n')
            .filter((line) => line.trimEnd().endsWith(';') && !line.trimStart().startsWith('*'))
        expect(semicolonLines).toEqual([])

        expect(jsx).toContain("declare module 'react'")
        expect(jsx).toContain("declare module 'react/jsx-runtime'")
        expect(jsx).toContain("declare module 'preact'")
        expect(jsx).toContain("declare module 'solid-js'")
        expect(jsx).toContain("'mdc-button': MDCJSXElementProps<MDCButtonJSXOwnProps>")
        expect(jsx).toContain("'aria-label-text'?: MDCButton['ariaLabelText']")
        expect(jsx).toContain("ariaLabelText?: MDCButton['ariaLabelText']")
        expect(jsx).toContain("'onButton-press'?: (event: CustomEvent<IMDCButtonPressDetail>) => void")
        expect(jsx).toContain("'on:button-press'?: (event: CustomEvent<IMDCButtonPressDetail>) => void")
        expect(jsx).toContain('CustomEvent<IMDCDataTableRowClickDetail>')
        expect(jsx).not.toContain('<T>')
        expect(jsx).not.toContain('isFocused?:')
        expect(jsx).not.toContain('secretState?:')

        // Parse AST with TypeScript compiler to guarantee zero syntax errors
        const sf = ts.createSourceFile('jsx.ts', jsx, ts.ScriptTarget.Latest, true)
        expect((sf as unknown as { parseDiagnostics: unknown[] }).parseDiagnostics).toEqual([])
    })

    it('generates valid Vue 3 GlobalComponents declarations without trailing semicolons', () => {
        const vue = generateVueTypes(createFixtureManifest(false), { symbolToImport })
        expect(vue).toEqual(generateVueTypes(createFixtureManifest(true), { symbolToImport }))

        const semicolonLines = vue
            .split('\n')
            .filter((line) => line.trimEnd().endsWith(';') && !line.trimStart().startsWith('*'))
        expect(semicolonLines).toEqual([])

        expect(vue).toContain("declare module 'vue'")
        expect(vue).toContain("declare module '@vue/runtime-core'")
        expect(vue).toContain('export interface GlobalComponents extends MDCVueGlobalComponents {}')
        expect(vue).toContain("'mdc-button': MDCVueComponent<MDCButtonVueOwnProps>")
        expect(vue).toContain("'onButton-press'?: (event: CustomEvent<IMDCButtonPressDetail>) => void")

        const sf = ts.createSourceFile('vue.ts', vue, ts.ScriptTarget.Latest, true)
        expect((sf as unknown as { parseDiagnostics: unknown[] }).parseDiagnostics).toEqual([])
    })
})

describe('generateAllMetadata', () => {
    it('throws when custom-elements.json does not exist', () => {
        const dir = mkdtempSync(join(tmpdir(), 'mdc-meta-missing-'))
        tempDirs.push(dir)
        expect(() => generateAllMetadata({ packageRoot: dir })).toThrow(/custom-elements\.json not found/)
    })

    it('writes all 5 metadata and type files deterministically', () => {
        const dir = mkdtempSync(join(tmpdir(), 'mdc-meta-ok-'))
        tempDirs.push(dir)
        writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: '@sandlada/mdc', version: '1.2.3' }))
        writeFileSync(join(dir, 'custom-elements.json'), JSON.stringify(createFixtureManifest(false)))

        const summary = generateAllMetadata({ packageRoot: dir })
        expect(summary).toEqual({
            elementsCount: 2,
            valueSetsCount: 2,
            cssPropertiesCount: 3,
            cssPartsCount: 2,
        })

        const firstHtml = readFileSync(join(dir, 'vscode.html-custom-data.json'), 'utf8')
        const firstCss = readFileSync(join(dir, 'vscode.css-custom-data.json'), 'utf8')
        const firstWebTypes = readFileSync(join(dir, 'web-types.json'), 'utf8')
        const firstJsx = readFileSync(join(dir, 'src', 'types', 'jsx.ts'), 'utf8')
        const firstVue = readFileSync(join(dir, 'src', 'types', 'vue.ts'), 'utf8')

        // Run a second time with reversed module order and assert identical output
        writeFileSync(join(dir, 'custom-elements.json'), JSON.stringify(createFixtureManifest(true)))
        generateAllMetadata({ packageRoot: dir })

        expect(readFileSync(join(dir, 'vscode.html-custom-data.json'), 'utf8')).toBe(firstHtml)
        expect(readFileSync(join(dir, 'vscode.css-custom-data.json'), 'utf8')).toBe(firstCss)
        expect(readFileSync(join(dir, 'web-types.json'), 'utf8')).toBe(firstWebTypes)
        expect(readFileSync(join(dir, 'src', 'types', 'jsx.ts'), 'utf8')).toBe(firstJsx)
        expect(readFileSync(join(dir, 'src', 'types', 'vue.ts'), 'utf8')).toBe(firstVue)
    })
})
