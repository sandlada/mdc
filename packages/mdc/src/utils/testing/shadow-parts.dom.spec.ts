// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it } from 'vitest'
import { fixture } from './fixture'
import '../../components/button/button'
import '../../components/text-field/text-field'
import '../../components/select/select'
import '../../components/select/select-option'
import '../../components/data-table/data-table'
import '../../components/snackbar/snackbar-host'
import '../../components/popover/popover'
import '../../components/split-button/split-button'
import type { MDCSnackbarHost } from '../../components/snackbar/snackbar-host'

function parseExportParts(attr: string | null): Map<string, string> {
    const mapping = new Map<string, string>()
    if (!attr) return mapping
    for (const entry of attr.split(',')) {
        const trimmed = entry.trim()
        if (!trimmed) continue
        const colon = trimmed.indexOf(':')
        if (colon !== -1) {
            mapping.set(trimmed.slice(colon + 1).trim(), trimmed.slice(0, colon).trim())
        } else {
            mapping.set(trimmed, trimmed)
        }
    }
    return mapping
}

function resolvePartTarget(host: Element, partName: string): Element | null {
    const root = host.shadowRoot
    if (!root) return null

    const direct = root.querySelector(`[part~="${partName}"]`)
    if (direct) return direct

    for (const nested of root.querySelectorAll('[exportparts]')) {
        const map = parseExportParts(nested.getAttribute('exportparts'))
        const innerPart = map.get(partName)
        if (innerPart) {
            const target = resolvePartTarget(nested, innerPart)
            if (target) return target
        }
    }

    return null
}

afterEach(() => {
    document.body.innerHTML = ''
    document.head.querySelectorAll('style[data-part-test]').forEach((el) => el.remove())
})

describe('Shadow Parts and exportparts DOM verification', () => {
    it('exposes canonical and mixin-exported parts on mdc-button', async () => {
        const el = await fixture('<mdc-button variant="filled">Save</mdc-button>')

        expect(resolvePartTarget(el, 'container')?.tagName.toLowerCase()).toBe('button')
        expect(resolvePartTarget(el, 'label')).not.toBeNull()
        expect(resolvePartTarget(el, 'icon')).not.toBeNull()
        expect(resolvePartTarget(el, 'ripple')?.tagName.toLowerCase()).toBe('mdc-ripple')
        expect(resolvePartTarget(el, 'focus-ring')?.tagName.toLowerCase()).toBe('mdc-focus-ring')
        expect(resolvePartTarget(el, 'elevation')?.tagName.toLowerCase()).toBe('mdc-elevation')
        expect(resolvePartTarget(el, 'elevation-surface')).not.toBeNull()
        expect(resolvePartTarget(el, 'ripple-surface')).not.toBeNull()
        expect(resolvePartTarget(el, 'hover-state-layer')).not.toBeNull()
        expect(resolvePartTarget(el, 'focus-state-layer')).not.toBeNull()
        expect(resolvePartTarget(el, 'press-state-layer')).not.toBeNull()
    })

    it('forwards nested mdc-field parts through exportparts on mdc-text-field and mdc-select', async () => {
        const tf = await fixture('<mdc-text-field label="Email" supporting-text="Work email" clearable value="a@b.c"></mdc-text-field>')
        expect(resolvePartTarget(tf, 'field')?.tagName.toLowerCase()).toBe('mdc-field')
        expect(resolvePartTarget(tf, 'input')?.tagName.toLowerCase()).toBe('input')
        expect(resolvePartTarget(tf, 'clear-button')).not.toBeNull()
        expect(resolvePartTarget(tf, 'field-container')).not.toBeNull()
        expect(resolvePartTarget(tf, 'field-input')).not.toBeNull()
        expect(resolvePartTarget(tf, 'label')?.textContent).toContain('Email')
        expect(resolvePartTarget(tf, 'supporting-text')).not.toBeNull()

        const select = await fixture(`
            <mdc-select label="Color">
                <mdc-select-option value="red">Red</mdc-select-option>
            </mdc-select>
        `)
        expect(resolvePartTarget(select, 'field')?.tagName.toLowerCase()).toBe('mdc-field')
        expect(resolvePartTarget(select, 'trigger')).not.toBeNull()
        expect(resolvePartTarget(select, 'menu')).not.toBeNull()
        expect(resolvePartTarget(select, 'listbox')).not.toBeNull()
        expect(resolvePartTarget(select, 'value')).not.toBeNull()
        expect(resolvePartTarget(select, 'field-container')).not.toBeNull()
        expect(resolvePartTarget(select, 'elevation-surface')).not.toBeNull()
    })

    it('forwards multi-level nested parts on mdc-data-table and mdc-snackbar-host', async () => {
        const table = await fixture('<mdc-data-table selection-mode="multiple" paginated></mdc-data-table>') as HTMLElement & {
            columns: Array<{ key: string; label: string }>
            rows: Array<{ id: string; name: string }>
        }
        table.columns = [{ key: 'name', label: 'Name' }]
        table.rows = [{ id: '1', name: 'Alpha' }]
        await table.updateComplete

        expect(resolvePartTarget(table, 'container')).not.toBeNull()
        expect(resolvePartTarget(table, 'table')).not.toBeNull()
        expect(resolvePartTarget(table, 'checkbox')?.tagName.toLowerCase()).toBe('mdc-checkbox')
        expect(resolvePartTarget(table, 'checkbox-input')?.tagName.toLowerCase()).toBe('input')
        expect(resolvePartTarget(table, 'pagination')?.tagName.toLowerCase()).toBe('mdc-pagination')
        expect(resolvePartTarget(table, 'pagination-nav')?.tagName.toLowerCase()).toBe('nav')
        expect(resolvePartTarget(table, 'pagination-list')).not.toBeNull()

        const host = await fixture('<mdc-snackbar-host></mdc-snackbar-host>') as MDCSnackbarHost
        void host.show({ message: 'Saved', hasCloseIcon: true })
        await host.updateComplete

        expect(resolvePartTarget(host, 'container')).not.toBeNull()
        expect(resolvePartTarget(host, 'snackbar')?.tagName.toLowerCase()).toBe('mdc-snackbar')
        expect(resolvePartTarget(host, 'snackbar-container')).not.toBeNull()
        expect(resolvePartTarget(host, 'snackbar-label')).not.toBeNull()
        expect(resolvePartTarget(host, 'snackbar-close-button')).not.toBeNull()
    })

    it('preserves backward-compatible parts on mdc-popover and mdc-split-button', async () => {
        const btn = await fixture('<mdc-button id="styled-btn">Click</mdc-button>')
        const tf = await fixture('<mdc-text-field id="styled-tf" label="Name"></mdc-text-field>')
        const popover = await fixture('<mdc-popover arrow closable><button slot="trigger">Open</button>Body</mdc-popover>')
        const split = await fixture('<mdc-split-button>Save</mdc-split-button>')

        expect(resolvePartTarget(popover, 'anchor')).not.toBeNull()
        expect(resolvePartTarget(popover, 'surface')).not.toBeNull()
        expect(resolvePartTarget(popover, 'arrow')).not.toBeNull()
        expect(resolvePartTarget(popover, 'close-button')).not.toBeNull()

        expect(resolvePartTarget(split, 'leading-button')).not.toBeNull()
        expect(resolvePartTarget(split, 'trailing-button')).not.toBeNull()
        expect(resolvePartTarget(split, 'leading-ripple-surface')).not.toBeNull()
        expect(resolvePartTarget(split, 'trailing-elevation-surface')).not.toBeNull()

        const btnContainer = resolvePartTarget(btn, 'container')!
        const tfFieldContainer = resolvePartTarget(tf, 'field-container')!
        expect(btnContainer.getAttribute('part')?.split(/\s+/)).toContain('container')
        expect(tfFieldContainer.getAttribute('part')?.split(/\s+/)).toContain('container')
    })
})
