// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { calculateWindowAdaptiveInfo } from '../../utils/adaptive'
import { fixture, getActiveElement, oneEvent } from '../../utils/testing/fixture'
import './navigation-suite'
import type { MDCNavigationSuite } from './navigation-suite'
import type { IMDCNavigationSuiteItem } from './navigation-suite.interface'

const SuiteItems: IMDCNavigationSuiteItem[] = [
    { value: '/home', label: 'Home', icon: 'home' },
    { value: '/search', label: 'Search', icon: 'search', badge: '3' },
    { value: '/settings', label: 'Settings', icon: 'settings', badgeDot: true },
]

const CompactInfo = calculateWindowAdaptiveInfo({ width: 360, height: 800 })
const MediumInfo = calculateWindowAdaptiveInfo({ width: 1024, height: 800 })
const LargeInfo = calculateWindowAdaptiveInfo({ width: 1440, height: 800 })

const createSuite = async (): Promise<MDCNavigationSuite> => fixture<MDCNavigationSuite>(html`
    <mdc-navigation-suite
        navigation-scope="suite-dom-scope"
        .items=${SuiteItems}
        .adaptiveInfo=${CompactInfo}
        .activeValue=${'/home'}
    ></mdc-navigation-suite>
`)

const findFocusedTab = (): Element | null => {
    let current: Element | null = getActiveElement(document)
    while (current) {
        if (current.matches('mdc-navigation-tab')) return current
        const root = current.getRootNode()
        current = root instanceof ShadowRoot ? root.host : current.parentElement
    }
    return null
}

afterEach(() => {
    document.body.innerHTML = ''
})

describe('mdc-navigation-suite (DOM)', () => {
    it('renders compact destinations in a navigation bar and syncs selection', async () => {
        const el = await createSuite()
        await el.updateComplete

        expect(el.effectiveNavigationType).toBe('navigation-bar')
        const bar = el.shadowRoot!.querySelector('mdc-navigation-bar')
        expect(bar).not.toBeNull()
        expect(el.shadowRoot!.querySelectorAll('mdc-navigation-tab')).toHaveLength(3)

        const tabs = Array.from(el.shadowRoot!.querySelectorAll('mdc-navigation-tab'))
        expect(tabs[0]?.getAttribute('aria-label')).toBe('Home')
        expect(tabs[1]?.querySelector('[slot="inactive-icon"]')?.textContent).toContain('search')
        expect(tabs[1]?.getAttribute('badge')).toBe('3')
        expect(tabs[2]?.hasAttribute('badge-dot')).toBe(true)

        const changePromise = oneEvent(el, 'change')
        tabs[1]?.click()
        await changePromise
        await el.updateComplete

        expect(el.activeValue).toBe('/search')
        expect(tabs[1]?.hasAttribute('checked')).toBe(true)
    })

    it('switches bar → rail → drawer and preserves selection and focus', async () => {
        const el = await createSuite()
        await el.updateComplete
        const firstTab = el.shadowRoot!.querySelector<HTMLElement>('mdc-navigation-tab')!
        firstTab.focus()
        expect(findFocusedTab()).toBe(firstTab)

        const railTypePromise = oneEvent<CustomEvent>(el, 'navigation-suite-type-change')
        el.adaptiveInfo = MediumInfo
        const railEvent = await railTypePromise
        await el.updateComplete
        await new Promise((resolve) => setTimeout(resolve, 0))

        expect(railEvent.detail.navigationType).toBe('navigation-rail')
        expect(el.effectiveNavigationType).toBe('navigation-rail')
        const rail = el.shadowRoot!.querySelector('mdc-navigation-rail')
        expect(rail).not.toBeNull()
        const railTabs = Array.from(el.shadowRoot!.querySelectorAll('mdc-navigation-tab'))
        expect(railTabs[1]?.hasAttribute('checked')).toBe(true)
        expect(findFocusedTab()?.getAttribute('value')).toBe('/home')

        const drawerTypePromise = oneEvent<CustomEvent>(el, 'navigation-suite-type-change')
        el.adaptiveInfo = LargeInfo
        const drawerEvent = await drawerTypePromise
        await el.updateComplete
        await new Promise((resolve) => setTimeout(resolve, 0))

        expect(drawerEvent.detail.navigationType).toBe('navigation-drawer')
        expect(el.effectiveNavigationType).toBe('navigation-drawer')
        const drawer = el.shadowRoot!.querySelector('mdc-navigation-drawer')
        expect(drawer?.getAttribute('variant')).toBe('permanent')
        const drawerTabs = Array.from(el.shadowRoot!.querySelectorAll('mdc-navigation-tab'))
        expect(drawerTabs[1]?.hasAttribute('checked')).toBe(true)
        expect(findFocusedTab()?.getAttribute('value')).toBe('/home')
    })

    it('renders no navigation chrome when the effective type is none', async () => {
        const el = await createSuite()
        el.navigationType = 'none'
        await el.updateComplete

        expect(el.effectiveNavigationType).toBe('none')
        expect(el.shadowRoot!.querySelector('mdc-navigation-bar, mdc-navigation-rail, mdc-navigation-drawer')).toBeNull()
        expect(el.hasAttribute('hidden')).toBe(true)
    })

    it('binds kebab-case rail-variant and drawer-variant attributes and forwards aria-label', async () => {
        const el = await fixture<MDCNavigationSuite>(html`
            <mdc-navigation-suite
                navigation-scope="suite-attr-scope"
                navigation-type="navigation-rail"
                rail-variant="expanded-docked"
                drawer-variant="standard"
                aria-label="Workspace navigation"
                .items=${SuiteItems}
            ></mdc-navigation-suite>
        `)
        await el.updateComplete

        expect(el.railVariant).toBe('expanded-docked')
        expect(el.drawerVariant).toBe('standard')
        const rail = el.shadowRoot!.querySelector('mdc-navigation-rail')
        expect(rail?.getAttribute('variant')).toBe('expanded-docked')
        expect(rail?.getAttribute('aria-label')).toBe('Workspace navigation')

        el.navigationType = 'navigation-drawer'
        await el.updateComplete
        const drawer = el.shadowRoot!.querySelector('mdc-navigation-drawer')
        expect(drawer?.getAttribute('variant')).toBe('standard')
        expect(drawer?.getAttribute('aria-label')).toBe('Workspace navigation')
    })
})
