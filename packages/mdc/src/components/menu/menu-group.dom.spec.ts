// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './menu'
import './menu-group'
import './menu-item'
import './menu-submenu'
import '../divider/divider'
import type { MDCMenu } from './menu'
import type { MDCMenuGroup } from './menu-group'
import type { MDCMenuItem } from './menu-item'
import type { MDCMenuSubmenu } from './menu-submenu'

describe('mdc-menu-group (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('assigns role="group" by default and preserves a consumer-supplied role', async () => {
        const defaultGroup = await fixture<MDCMenuGroup>(html`
            <mdc-menu-group>
                <mdc-menu-item value="one">One</mdc-menu-item>
            </mdc-menu-group>
        `)
        expect(defaultGroup.getAttribute('role')).toBe('group')

        const customGroup = document.createElement('mdc-menu-group') as MDCMenuGroup
        customGroup.setAttribute('role', 'region')
        document.body.appendChild(customGroup)
        await customGroup.updateComplete
        expect(customGroup.getAttribute('role')).toBe('region')
    })

    it('syncs aria-label and .group-label visibility from the label property', async () => {
        const group = await fixture<MDCMenuGroup>(html`
            <mdc-menu-group label="File actions">
                <mdc-menu-item value="new">New</mdc-menu-item>
            </mdc-menu-group>
        `)

        expect(group.getAttribute('aria-label')).toBe('File actions')
        const labelContainer = group.shadowRoot!.querySelector('.group-label')
        expect(labelContainer).not.toBeNull()
        expect(labelContainer!.textContent).toContain('File actions')

        group.label = null
        await group.updateComplete
        expect(group.hasAttribute('aria-label')).toBe(false)
        expect(group.shadowRoot!.querySelector('.group-label')).toBeNull()
        const hiddenSlot = group.shadowRoot!.querySelector('slot[name="label"]')
        expect(hiddenSlot?.hasAttribute('hidden')).toBe(true)
    })

    it('renders .group-label when a label slot element is mounted or dynamically added/removed', async () => {
        const group = await fixture<MDCMenuGroup>(html`
            <mdc-menu-group>
                <span slot="label">Custom Header</span>
                <mdc-menu-item value="a">A</mdc-menu-item>
            </mdc-menu-group>
        `)
        expect(group.shadowRoot!.querySelector('.group-label')).not.toBeNull()

        const slottedLabel = group.querySelector('[slot="label"]')!
        group.removeChild(slottedLabel)
        await group.updateComplete
        expect(group.shadowRoot!.querySelector('.group-label')).toBeNull()

        const newLabel = document.createElement('span')
        newLabel.slot = 'label'
        newLabel.textContent = 'Restored Header'
        group.appendChild(newLabel)
        await group.updateComplete
        expect(group.shadowRoot!.querySelector('.group-label')).not.toBeNull()
    })

    it('propagates variant to mdc-menu-item and mdc-menu-submenu children while ignoring dividers', async () => {
        const group = await fixture<MDCMenuGroup>(html`
            <mdc-menu-group variant="vibrant">
                <mdc-menu-item value="cut">Cut</mdc-menu-item>
                <mdc-divider></mdc-divider>
                <mdc-menu-submenu label="More">
                    <mdc-menu-item slot="menu" value="sub">Sub</mdc-menu-item>
                </mdc-menu-submenu>
            </mdc-menu-group>
        `)
        const item = group.querySelector('mdc-menu-item') as MDCMenuItem
        const submenu = group.querySelector('mdc-menu-submenu') as MDCMenuSubmenu
        await Promise.all([item.updateComplete, submenu.updateComplete])

        expect(group.classList.contains('variant-vibrant')).toBe(true)
        expect(group.classList.contains('variant-standard')).toBe(false)
        expect(item.variant).toBe('vibrant')
        expect(submenu.variant).toBe('vibrant')

        group.variant = 'standard'
        await group.updateComplete
        expect(group.classList.contains('variant-standard')).toBe(true)
        expect(item.variant).toBe('standard')
        expect(submenu.variant).toBe('standard')

        // Dynamically appended item inherits current group variant
        const appended = document.createElement('mdc-menu-item') as MDCMenuItem
        appended.value = 'paste'
        appended.textContent = 'Paste'
        group.appendChild(appended)
        await group.updateComplete
        await appended.updateComplete
        expect(appended.variant).toBe('standard')
    })

    it('throws an explicit error on an unsupported variant', async () => {
        const group = document.createElement('mdc-menu-group') as MDCMenuGroup
        group.setAttribute('variant', 'invalid')
        document.body.appendChild(group)
        await expect(group.updateComplete).rejects.toThrow(/Unsupported variant/)
    })

    it('integrates with grouped mdc-menu for navigation, radio scoping, variant inheritance, and dynamic child updates', async () => {
        const menu = await fixture<MDCMenu>(html`
            <mdc-menu quick layout="grouped" variant="vibrant">
                <button slot="trigger">Grouped</button>
                <mdc-menu-group label="Group 1">
                    <mdc-menu-item value="r1" radio selected>Radio 1</mdc-menu-item>
                    <mdc-menu-item value="r2" radio>Radio 2</mdc-menu-item>
                </mdc-menu-group>
                <mdc-divider></mdc-divider>
                <mdc-menu-group label="Group 2">
                    <mdc-menu-item value="r3" radio selected>Radio 3</mdc-menu-item>
                    <mdc-menu-item value="plain">Plain</mdc-menu-item>
                </mdc-menu-group>
            </mdc-menu>
        `)
        await menu.updateComplete

        const groups = Array.from(menu.querySelectorAll('mdc-menu-group')) as MDCMenuGroup[]
        await Promise.all(groups.map((g) => g.updateComplete))
        const items = Array.from(menu.querySelectorAll('mdc-menu-item')) as MDCMenuItem[]
        await Promise.all(items.map((i) => i.updateComplete))

        expect(menu.items).toHaveLength(4)
        expect(groups[0].variant).toBe('vibrant')
        expect(groups[1].variant).toBe('vibrant')
        expect(items[0].variant).toBe('vibrant')
        expect(items[3].variant).toBe('vibrant')

        // Radio selection is scoped per mdc-menu-group
        await menu.show()
        await menu.updateComplete
        items[1].click()
        await menu.updateComplete
        expect(items[1].selected).toBe(true)
        expect(items[0].selected).toBe(false)
        expect(items[2].selected).toBe(true)

        // ArrowDown navigates across group boundaries
        items[1].focus()
        items[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        expect(document.activeElement).toBe(items[2])

        // Appending an item inside a group updates menu.items via menu-group-slotchange
        const added = document.createElement('mdc-menu-item') as MDCMenuItem
        added.value = 'added'
        added.textContent = 'Added'
        groups[1].appendChild(added)
        await groups[1].updateComplete
        await menu.updateComplete
        expect(menu.items).toHaveLength(5)
    })
})
