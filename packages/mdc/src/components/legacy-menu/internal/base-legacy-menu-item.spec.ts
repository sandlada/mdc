/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { PropertyValues } from 'lit'
import { describe, expect, it } from 'vitest'
import { BaseLegacyMenuItem } from './base-legacy-menu-item'

class TestLegacyMenuItem extends BaseLegacyMenuItem {
    public runWillUpdate(): void {
        this.willUpdate(new Map() as PropertyValues<this>)
    }

    public hostClassState(): Record<string, boolean> {
        return this.getHostClasses()
    }

    public renderClassState(): Record<string, boolean> {
        return this.getRenderClasses()
    }
}

const makeItem = (): TestLegacyMenuItem => new TestLegacyMenuItem()

describe('BaseLegacyMenuItem defaults', () => {
    it('has button tri-state defaults with roving tabindex support', () => {
        const item = makeItem()
        expect(item.type).toBe('button')
        expect(item.disabled).toBe(false)
        expect(item.href).toBe('')
        expect(item.target).toBe('')
        expect(item.selected).toBe(false)
        expect(item.checkable).toBe(false)
        expect(item.radio).toBe(false)
        expect(item.value).toBe('')
        expect(item.shortcut).toBe('')
        expect(item.badge).toBe(null)
        expect(item.listTabIndex).toBe(0)
        expect(item.keepOpen).toBe(false)
        expect(item.name).toBe('')
        expect(item.label).toBe('')
        expect(item.typeaheadText).toBe('')
        expect(item.isInteractive).toBe(true)
        expect(item.isDisabled).toBe(false)
        expect(item.isDisabledOrSoftDisabled).toBe(false)
        expect(item.itemRole).toBe('menuitem')
    })

    it('exposes text as non-interactive', () => {
        const item = makeItem()
        item.type = 'text'
        expect(item.isInteractive).toBe(false)
    })
})

describe('BaseLegacyMenuItem disabled semantics (links never disabled)', () => {
    it('button with disabled is disabled', () => {
        const item = makeItem()
        item.disabled = true
        expect(item.isDisabled).toBe(true)
    })

    it('link with disabled is never disabled', () => {
        const item = makeItem()
        item.type = 'link'
        item.href = 'https://example.com'
        item.disabled = true
        item.runWillUpdate()
        expect(item.type).toBe('link')
        expect(item.isDisabled).toBe(false)
    })

    it('supports softDisabled and disabledCursor without setting isDisabled', () => {
        const item = makeItem()
        item.softDisabled = true
        item.disabledCursor = true
        expect(item.isDisabled).toBe(false)
        expect(item.isDisabledOrSoftDisabled).toBe(true)
    })
})

describe('BaseLegacyMenuItem href forces link & validates type', () => {
    it('forces type to link when href is set', () => {
        const item = makeItem()
        item.type = 'button'
        item.href = 'https://example.com'
        item.runWillUpdate()
        expect(item.type).toBe('link')
    })

    it('throws on unsupported type', () => {
        const item = makeItem()
        Reflect.set(item, 'type', 'invalid')
        expect(() => item.runWillUpdate()).toThrowError(/Unsupported type/)
    })
})

describe('BaseLegacyMenuItem roles and state classes', () => {
    it('maps checkable to menuitemcheckbox and radio to menuitemradio', () => {
        const item = makeItem()
        item.checkable = true
        expect(item.itemRole).toBe('menuitemcheckbox')
        item.checkable = false
        item.radio = true
        expect(item.itemRole).toBe('menuitemradio')
    })

    it('keeps value, shortcut, badge, name, label, typeaheadText, and keepOpen properties', () => {
        const item = makeItem()
        item.value = 'open'
        item.shortcut = 'Control+O'
        item.badge = 3
        item.keepOpen = true
        item.name = 'radio-group-1'
        item.label = 'Cut'
        item.typeaheadText = 'cut action'

        expect(item.value).toBe('open')
        expect(item.shortcut).toBe('Control+O')
        expect(item.badge).toBe(3)
        expect(item.keepOpen).toBe(true)
        expect(item.name).toBe('radio-group-1')
        expect(item.label).toBe('Cut')
        expect(item.typeaheadText).toBe('cut action')
    })

    it('reflects state in host and render classes', () => {
        const item = makeItem()
        item.selected = true
        item.shortcut = 'Control+S'
        const host = item.hostClassState()
        const render = item.renderClassState()
        expect(host['selected']).toBe(true)
        expect(host['has-end']).toBe(true)
        expect(render['selected']).toBe(true)
        expect(render['container']).toBe(true)
    })
})
