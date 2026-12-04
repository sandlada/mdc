/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

interface CemDeclaration {
    kind: string
    name: string
    customElement?: boolean
    tagName?: string
    attributes?: Array<{ name: string }>
    members?: Array<{ name: string }>
    events?: Array<{ name: string }>
    slots?: Array<{ name: string }>
    cssProperties?: Array<{ name: string; default?: string }>
    cssParts?: Array<{ name: string; description?: string }>
}

interface CemManifest {
    schemaVersion: string
    modules: Array<{
        path: string
        declarations?: CemDeclaration[]
    }>
}

const PackageRoot = resolve(import.meta.dirname, '../../..')
const ManifestPath = join(PackageRoot, 'custom-elements.json')

function collectCustomElementTags(dir: string): string[] {
    const tags: string[] = []
    for (const entry of readdirSync(dir)) {
        const full = join(dir, entry)
        const st = statSync(full)
        if (st.isDirectory()) {
            if (entry.endsWith('-old') || entry === 'demo') continue
            tags.push(...collectCustomElementTags(full))
        } else if (
            entry.endsWith('.ts') &&
            !entry.endsWith('.spec.ts') &&
            !entry.endsWith('.test.ts') &&
            !entry.endsWith('fakes.ts')
        ) {
            const content = readFileSync(full, 'utf8')
            const regex = /@customElement\(\s*['"](mdc-[^'"]+)['"]\s*\)/g
            let match: RegExpExecArray | null
            while ((match = regex.exec(content)) !== null) {
                tags.push(match[1])
            }
        }
    }
    return tags
}

describe('custom-elements.json', () => {
    let manifest: CemManifest
    const tagMap = new Map<string, CemDeclaration>()

    beforeAll(() => {
        const cemBin = join(PackageRoot, 'node_modules', '@custom-elements-manifest', 'analyzer', 'cem.js')
        execFileSync(process.execPath, [cemBin, 'analyze', '--config', 'custom-elements-manifest.config.js'], {
            cwd: PackageRoot,
            stdio: 'pipe',
        })
        manifest = JSON.parse(readFileSync(ManifestPath, 'utf8')) as CemManifest
        for (const mod of manifest.modules) {
            for (const decl of mod.declarations ?? []) {
                if (decl.customElement && decl.tagName) {
                    tagMap.set(decl.tagName, decl)
                }
            }
        }
    }, 30_000)

    it('uses CEM schemaVersion 1.0.0 and contains modules', () => {
        expect(manifest.schemaVersion).toBe('1.0.0')
        expect(manifest.modules.length).toBeGreaterThan(0)
        expect(tagMap.size).toBeGreaterThan(0)
    })

    it('includes every @customElement tag from src/components (including legacy-*)', () => {
        const sourceTags = collectCustomElementTags(join(PackageRoot, 'src', 'components'))
        expect(sourceTags.length).toBeGreaterThan(0)

        const missing = sourceTags.filter((tag) => !tagMap.has(tag))
        expect(missing).toEqual([])
        expect(tagMap.has('mdc-legacy-menu')).toBe(true)
        expect(tagMap.has('mdc-legacy-slider')).toBe(true)
    })

    it('populates attributes, slots, events, and --mdc-* cssProperties on representative components', () => {
        const button = tagMap.get('mdc-button')
        expect(button).toBeDefined()
        expect(button!.attributes?.length).toBeGreaterThan(0)
        expect(button!.slots?.length).toBeGreaterThan(0)
        expect(button!.cssProperties?.some((p) => p.name.startsWith('--mdc-button-'))).toBe(true)

        const bottomSheet = tagMap.get('mdc-bottom-sheet')
        expect(bottomSheet).toBeDefined()
        expect(bottomSheet!.events?.length).toBeGreaterThan(0)
        expect(bottomSheet!.slots?.map((s) => s.name)).toContain('header')
        expect(bottomSheet!.cssProperties?.some((p) => p.name.startsWith('--mdc-bottom-sheet-'))).toBe(true)

        const textField = tagMap.get('mdc-text-field')
        expect(textField).toBeDefined()
        expect(textField!.attributes?.length).toBeGreaterThan(0)
        expect(textField!.cssProperties?.some((p) => p.name.startsWith('--mdc-text-field-'))).toBe(true)
    })

    it('emits cssParts including backward-compatible parts and composite exportparts', () => {
        const buttonParts = tagMap.get('mdc-button')?.cssParts?.map((p) => p.name) ?? []
        expect(buttonParts).toEqual(expect.arrayContaining([
            'container',
            'label',
            'icon',
            'elevation',
            'elevation-surface',
            'ripple',
            'ripple-surface',
            'hover-state-layer',
            'focus-state-layer',
            'press-state-layer',
            'focus-ring',
        ]))

        const textFieldParts = tagMap.get('mdc-text-field')?.cssParts?.map((p) => p.name) ?? []
        expect(textFieldParts).toEqual(expect.arrayContaining([
            'field',
            'input',
            'clear-button',
            'field-container',
            'field-input',
            'label',
            'supporting-text',
        ]))

        const selectParts = tagMap.get('mdc-select')?.cssParts?.map((p) => p.name) ?? []
        expect(selectParts).toEqual(expect.arrayContaining([
            'field',
            'trigger',
            'menu',
            'listbox',
            'value',
            'field-container',
            'label',
            'elevation',
            'elevation-surface',
        ]))

        const datePickerParts = tagMap.get('mdc-date-picker')?.cssParts?.map((p) => p.name) ?? []
        expect(datePickerParts).toEqual(expect.arrayContaining([
            'scrim',
            'dialog',
            'surface',
            'header',
            'headline',
            'actions',
            'action-button',
            'action-button-container',
            'close-button',
            'close-button-container',
        ]))

        const dataTableParts = tagMap.get('mdc-data-table')?.cssParts?.map((p) => p.name) ?? []
        expect(dataTableParts).toEqual(expect.arrayContaining([
            'container',
            'toolbar',
            'table',
            'checkbox',
            'checkbox-container',
            'checkbox-input',
            'pagination',
            'pagination-nav',
            'pagination-list',
        ]))

        const snackbarHostParts = tagMap.get('mdc-snackbar-host')?.cssParts?.map((p) => p.name) ?? []
        expect(snackbarHostParts).toEqual(expect.arrayContaining([
            'container',
            'snackbar',
            'snackbar-container',
            'snackbar-label',
            'snackbar-action-button',
            'snackbar-close-button',
        ]))

        const popoverParts = tagMap.get('mdc-popover')?.cssParts ?? []
        const popoverPartNames = popoverParts.map((p) => p.name)
        expect(popoverPartNames).toEqual(expect.arrayContaining([
            'anchor',
            'scrim',
            'surface',
            'arrow',
            'elevation',
            'elevation-surface',
            'body',
            'header',
            'footer',
        ]))
        expect(popoverParts.find((p) => p.name === 'surface')?.description).toBeTruthy()

        const paneScaffoldParts = tagMap.get('mdc-pane-scaffold')?.cssParts?.map((p) => p.name) ?? []
        expect(paneScaffoldParts).toEqual(expect.arrayContaining([
            'pane',
            'pane-scrim',
            'pane-spacer',
            'splitter',
            'resize-grip',
            'levitated-pane',
            'levitated-resize-handle',
        ]))
    })
})
