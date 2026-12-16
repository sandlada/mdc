/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from 'vitest'
import type { PropertyValues } from 'lit'
import { BaseMenuItem } from './base-menu-item'
import { MenuItemStyles } from '../menu-item.style'

class TestMenuItem extends BaseMenuItem {
    public runWillUpdate(): void {
        this.willUpdate(new Map() as PropertyValues<this>)
    }

    public hostClasses(): Record<string, boolean> {
        return this.getHostClasses()
    }

    public renderClasses(): Record<string, boolean> {
        return this.getRenderClasses()
    }
}

const makeItem = (): TestMenuItem => new TestMenuItem()

describe('BaseMenuItem defaults', () => {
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
        expect(item.shortcut).toBe(null)
        expect(item.badge).toBe(null)
        expect(item.listTabIndex).toBe(0)
        expect(item.variant).toBe('standard')
        expect(item.isInteractive).toBe(true)
        expect(item.isDisabled).toBe(false)
        expect(item.itemRole).toBe('menuitem')
    })

    it('exposes text as non-interactive', () => {
        const item = makeItem()
        item.type = 'text'
        expect(item.isInteractive).toBe(false)
    })
})

describe('BaseMenuItem disabled and link semantics', () => {
    it('button with disabled is disabled, while link with disabled is never disabled', () => {
        const buttonItem = makeItem()
        buttonItem.disabled = true
        expect(buttonItem.isDisabled).toBe(true)

        const linkItem = makeItem()
        linkItem.type = 'link'
        linkItem.href = 'https://example.com'
        linkItem.disabled = true
        linkItem.runWillUpdate()
        expect(linkItem.type).toBe('link')
        expect(linkItem.isDisabled).toBe(false)
    })

    it('forces type to link when href is set', () => {
        const item = makeItem()
        item.type = 'button'
        item.href = 'https://example.com'
        item.runWillUpdate()
        expect(item.type).toBe('link')
    })

    it('supports softDisabled without disabling native button', () => {
        const item = makeItem()
        item.softDisabled = true
        item.disabledCursor = true
        expect(item.isDisabled).toBe(false)
        expect(item.isDisabledOrSoftDisabled).toBe(true)
    })
})

describe('BaseMenuItem illegal inputs throw', () => {
    it('throws on unsupported type', () => {
        const item = makeItem()
        Object.assign(item, { type: 'invalid' })
        expect(() => item.runWillUpdate()).toThrowError(/Unsupported type/)
    })

    it('throws on unsupported variant', () => {
        const item = makeItem()
        Object.assign(item, { variant: 'invalid' })
        expect(() => item.runWillUpdate()).toThrowError(/Unsupported variant/)
    })
})

describe('BaseMenuItem roles and class computation', () => {
    it('maps checkable to menuitemcheckbox and radio to menuitemradio', () => {
        const checkbox = makeItem()
        checkbox.checkable = true
        expect(checkbox.itemRole).toBe('menuitemcheckbox')

        const radio = makeItem()
        radio.radio = true
        expect(radio.itemRole).toBe('menuitemradio')
    })

    it('treats empty or undefined badge as absent for has-trailing and zero as present', () => {
        const item = makeItem()
        item.badge = ''
        expect(item.renderClasses()['has-trailing']).toBe(false)
        Object.assign(item, { badge: undefined })
        expect(item.renderClasses()['has-trailing']).toBe(false)
        item.badge = 0
        expect(item.renderClasses()['has-trailing']).toBe(true)
    })

    it('reflects state in host and render classes including has-leading for selected checkable', () => {
        const item = makeItem()
        item.checkable = true
        expect(item.renderClasses()['has-leading']).toBe(false)

        item.selected = true
        expect(item.hostClasses()['selected']).toBe(true)
        expect(item.renderClasses()['selected']).toBe(true)
        expect(item.renderClasses()['container']).toBe(true)
        expect(item.renderClasses()['has-leading']).toBe(true)
    })
})

describe('MenuItemStyles token bridges and state selectors', () => {
    const cssText = MenuItemStyles.map((s) => s.cssText).join('\n')

    it('bridges ripple tokens without an enabled- prefix and icon size via --mdc-icon-size', () => {
        expect(cssText).toContain('--mdc-ripple-hovered-color')
        expect(cssText).toContain('--mdc-ripple-focused-color')
        expect(cssText).toContain('--mdc-ripple-pressed-color')
        expect(cssText).toContain('--mdc-ripple-hovered-opacity')
        expect(cssText).not.toContain('--mdc-ripple-enabled-')
        expect(cssText).toContain('--mdc-icon-size')
        expect(cssText).not.toContain('--mdc-icon-enabled-size')
    })

    it('excludes text and disabled items from hover/active shape morphing', () => {
        expect(cssText).toContain('.container:not(.text):not(.disabled, .soft-disabled):hover')
        expect(cssText).toContain('.container:not(.text):not(.disabled, .soft-disabled):active')
        expect(cssText).toContain(':host([disabled-cursor])')
    })
})
