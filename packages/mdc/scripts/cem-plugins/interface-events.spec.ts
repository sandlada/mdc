/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { create, ts } from '@custom-elements-manifest/analyzer'
import { describe, expect, it } from 'vitest'
import { interfaceEventsPlugin } from './interface-events.plugin.js'

interface CemEvent {
    name: string
    type?: { text: string }
    description?: string
}

interface CemDeclaration {
    kind: string
    name: string
    customElement?: boolean
    events?: CemEvent[]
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
        plugins: [interfaceEventsPlugin({ packageRoot: '/pkg' })],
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

describe('interfaceEventsPlugin', () => {
    it('merges string-literal and identifier events from *.interface.ts into custom elements in the same directory', () => {
        const manifest = analyze([
            {
                path: 'src/components/widget/widget.interface.ts',
                code: `
                    export interface IMDCWidgetEvents {
                        'widget-open': CustomEvent<{ reason: string }>
                        change: Event
                        untyped
                        methodSignature(): void
                    }
                    export interface IMDCWidgetAttributes {
                        open: boolean
                    }
                `,
            },
            {
                path: 'src/components/widget/widget.ts',
                code: `
                    import { LitElement } from 'lit'
                    import { customElement } from 'lit/decorators.js'

                    export class HelperNonElement {}

                    @customElement('mdc-widget')
                    export class MdcWidget extends LitElement {}
                    customElements.define('mdc-widget', MdcWidget)
                `,
            },
            {
                path: 'src/components/other/other.ts',
                code: `
                    import { LitElement } from 'lit'
                    import { customElement } from 'lit/decorators.js'

                    @customElement('mdc-other')
                    export class MdcOther extends LitElement {}
                    customElements.define('mdc-other', MdcOther)
                `,
            },
        ])

        const widget = findDecl(manifest, 'MdcWidget')
        expect(widget.events).toEqual([
            { name: 'widget-open', type: { text: 'CustomEvent<{ reason: string }>' } },
            { name: 'change', type: { text: 'Event' } },
            { name: 'untyped' },
        ])

        const helper = findDecl(manifest, 'HelperNonElement')
        expect(helper.events).toBeUndefined()

        const other = findDecl(manifest, 'MdcOther')
        expect(other.events).toBeUndefined()
    })

    it('fills missing type on existing @fires events without overwriting existing typed events', () => {
        const manifest = analyze([
            {
                path: 'src/components/chip/chip.interface.ts',
                code: `
                    export interface IChipEvents {
                        'chip-select': CustomEvent<{ selected: boolean }>
                        'chip-remove': CustomEvent<void>
                    }
                `,
            },
            {
                path: 'src/components/chip/chip.ts',
                code: `
                    import { LitElement } from 'lit'
                    import { customElement } from 'lit/decorators.js'

                    /**
                     * @fires chip-select - Selection changed.
                     * @fires {MouseEvent} chip-remove - Explicit JSDoc type preserved.
                     */
                    @customElement('mdc-chip')
                    export class MdcChip extends LitElement {}
                    customElements.define('mdc-chip', MdcChip)
                `,
            },
        ])

        const chip = findDecl(manifest, 'MdcChip')
        expect(chip.events).toEqual([
            {
                name       : 'chip-select',
                description: 'Selection changed.',
                type       : { text: 'CustomEvent<{ selected: boolean }>' },
            },
            {
                name       : 'chip-remove',
                description: 'Explicit JSDoc type preserved.',
                type       : { text: 'MouseEvent' },
            },
        ])
    })

    it('ignores I*Events declarations outside *.interface.ts files', () => {
        const manifest = analyze([
            {
                path: 'src/components/button/button.ts',
                code: `
                    import { LitElement } from 'lit'
                    import { customElement } from 'lit/decorators.js'

                    export interface IMDCButtonEvents {
                        press: Event
                    }

                    @customElement('mdc-button')
                    export class MdcButton extends LitElement {}
                    customElements.define('mdc-button', MdcButton)
                `,
            },
        ])

        const button = findDecl(manifest, 'MdcButton')
        expect(button.events).toBeUndefined()
    })
})
