/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import { Color } from '../../utils/color'
import { Tab } from './tab'
import { Tabs } from './tabs'
import { TabVariant } from './tab.interface'
import { TabsMode } from './tabs.interface'
import {
    FloatingTabDefinition,
    PrimaryTabDefinition,
    SecondaryTabDefinition,
} from './tab.definition'
import { TabsDefinition } from './tabs.definition'

describe('Tab', () => {
    it('has correct default properties', () => {
        const tab = new Tab()
        expect(tab.isTab).toBe(true)
        expect(tab.active).toBe(false)
        expect(tab.disabled).toBe(false)
        expect(tab.alwaysFocusable).toBe(false)
        expect(tab.variant).toBe('primary')
        expect(tab.index).toBe(0)
        expect(tab.hasIcon).toBe(false)
        expect(tab.iconOnly).toBe(false)
        expect(tab.hasBadge).toBe(false)
        expect(tab.label).toBe('')
    })

    it('allows updating properties', () => {
        const tab = new Tab()
        tab.active = true
        tab.disabled = true
        tab.alwaysFocusable = true
        tab.variant = TabVariant.Secondary
        tab.index = 2
        tab.hasIcon = true
        tab.iconOnly = true
        tab.hasBadge = true
        tab.label = 'Home'

        expect(tab.active).toBe(true)
        expect(tab.disabled).toBe(true)
        expect(tab.alwaysFocusable).toBe(true)
        expect(tab.variant).toBe('secondary')
        expect(tab.index).toBe(2)
        expect(tab.hasIcon).toBe(true)
        expect(tab.iconOnly).toBe(true)
        expect(tab.hasBadge).toBe(true)
        expect(tab.label).toBe('Home')
    })
})

describe('Tabs', () => {
    it('has correct default properties', () => {
        const tabs = new Tabs()
        expect(tabs.activeTabIndex).toBe(0)
        expect(tabs.autoActivate).toBe(true)
        expect(tabs.mode).toBe(TabsMode.Fixed)
        expect(tabs.variant).toBeUndefined()
        expect(tabs.noDivider).toBe(false)
        expect(tabs.label).toBe('')
        expect(tabs.activeTab).toBe(null)
    })

    it('allows updating bar properties', () => {
        const tabs = new Tabs()
        tabs.activeTabIndex = 2
        tabs.autoActivate = false
        tabs.mode = TabsMode.Scrollable
        tabs.variant = TabVariant.Secondary
        tabs.noDivider = true
        tabs.label = 'Main'

        expect(tabs.activeTabIndex).toBe(2)
        expect(tabs.autoActivate).toBe(false)
        expect(tabs.mode).toBe(TabsMode.Scrollable)
        expect(tabs.variant).toBe(TabVariant.Secondary)
        expect(tabs.noDivider).toBe(true)
        expect(tabs.label).toBe('Main')
    })
})

describe('Tabs & Tab Definitions (Figma / Android MD3 specs)', () => {
    it('defines MD3 Primary tab tokens accurately', () => {
        expect(PrimaryTabDefinition['container-height']).toBe('48px')
        expect(PrimaryTabDefinition['with-icon-and-label-text-container-height']).toBe('64px')
        expect(PrimaryTabDefinition['active-indicator-height']).toBe('3px')
        expect(PrimaryTabDefinition['active-indicator-min-width']).toBe('24px')
        expect(PrimaryTabDefinition['active-indicator-shape-start-start']).toBe('3px')
        expect(PrimaryTabDefinition['active-indicator-shape-start-end']).toBe('3px')
        expect(PrimaryTabDefinition['enabled-label-color-selected']).toBe(Color.Primary)
        expect(PrimaryTabDefinition['label-leading']).toBeDefined()
    })

    it('defines MD3 Secondary tab tokens accurately', () => {
        expect(SecondaryTabDefinition['container-height']).toBe('48px')
        expect(SecondaryTabDefinition['with-icon-and-label-text-container-height']).toBe('48px')
        expect(SecondaryTabDefinition['active-indicator-height']).toBe('2px')
        expect(SecondaryTabDefinition['enabled-active-indicator-color']).toBe(Color.Primary)
        expect(SecondaryTabDefinition['enabled-label-color-selected']).toBe(Color.OnSurface)
        expect(SecondaryTabDefinition['enabled-icon-color-selected']).toBe(Color.OnSurface)
    })

    it('defines MD3E Floating tab and Tabs container tokens accurately', () => {
        expect(FloatingTabDefinition['container-height']).toBe('56px')
        expect(FloatingTabDefinition['enabled-active-indicator-color']).toBe(Color.SecondaryContainer)
        expect(TabsDefinition['divider-height']).toBe('1px')
        expect(TabsDefinition['scrollable-edge-padding']).toBe('52px')
    })
})
