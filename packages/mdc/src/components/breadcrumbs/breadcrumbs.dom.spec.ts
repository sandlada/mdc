// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { afterEach, describe, expect, it } from 'vitest'
import './breadcrumb-item'
import './breadcrumbs'
import type { MDCBreadcrumbItem } from './breadcrumb-item'
import type { MDCBreadcrumbs } from './breadcrumbs'

describe('mdc-breadcrumbs (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('marks the last slotted item as current and propagates variant/size/shape', async () => {
        document.body.innerHTML = `
            <mdc-breadcrumbs variant="tonal" size="large" shape="square">
                <mdc-breadcrumb-item href="#home">Home</mdc-breadcrumb-item>
                <mdc-breadcrumb-item href="#docs">Docs</mdc-breadcrumb-item>
                <mdc-breadcrumb-item>Breadcrumbs</mdc-breadcrumb-item>
            </mdc-breadcrumbs>
        `
        const breadcrumbs = document.querySelector('mdc-breadcrumbs') as MDCBreadcrumbs
        await breadcrumbs.updateComplete

        const items = Array.from(breadcrumbs.querySelectorAll('mdc-breadcrumb-item')) as MDCBreadcrumbItem[]
        await Promise.all(items.map((item) => item.updateComplete))

        expect(items[0].current).toBe(false)
        expect(items[1].current).toBe(false)
        expect(items[2].current).toBe(true)
        expect(items[0].variant).toBe('tonal')
        expect(items[0].size).toBe('large')
        expect(items[0].shape).toBe('square')

        const currentEl = items[2].shadowRoot?.querySelector('[aria-current="page"]')
        expect(currentEl).not.toBeNull()

        const iconWithoutAttr = items[1].shadowRoot?.querySelector('.icon')
        expect(iconWithoutAttr?.hasAttribute('hidden')).toBe(true)
    })

    it('dispatches breadcrumb-select when clicking an ancestor item, not current or disabled', async () => {
        document.body.innerHTML = `
            <mdc-breadcrumbs>
                <mdc-breadcrumb-item value="home">Home</mdc-breadcrumb-item>
                <mdc-breadcrumb-item disabled value="locked">Locked</mdc-breadcrumb-item>
                <mdc-breadcrumb-item value="current">Current</mdc-breadcrumb-item>
            </mdc-breadcrumbs>
        `
        const breadcrumbs = document.querySelector('mdc-breadcrumbs') as MDCBreadcrumbs
        await breadcrumbs.updateComplete

        const items = Array.from(breadcrumbs.querySelectorAll('mdc-breadcrumb-item')) as MDCBreadcrumbItem[]
        await Promise.all(items.map((item) => item.updateComplete))

        const events: Array<{ index: number; label: string; value: string | null }> = []
        breadcrumbs.addEventListener('breadcrumb-select', (e: Event) => {
            const detail = (e as CustomEvent).detail
            events.push({ index: detail.index, label: detail.label, value: detail.value })
        })

        items[0].click()
        items[1].click()
        items[2].click()

        expect(events).toEqual([{ index: 0, label: 'Home', value: 'home' }])
    })

    it('collapses middle items and expands inline in expand mode', async () => {
        document.body.innerHTML = `
            <mdc-breadcrumbs max-items="3" items-before-collapse="1" items-after-collapse="1" collapse-mode="expand">
                <mdc-breadcrumb-item>A</mdc-breadcrumb-item>
                <mdc-breadcrumb-item>B</mdc-breadcrumb-item>
                <mdc-breadcrumb-item>C</mdc-breadcrumb-item>
                <mdc-breadcrumb-item>D</mdc-breadcrumb-item>
            </mdc-breadcrumbs>
        `
        const breadcrumbs = document.querySelector('mdc-breadcrumbs') as MDCBreadcrumbs
        await breadcrumbs.updateComplete

        const overflowBtn = breadcrumbs.shadowRoot?.querySelector('.overflow-button') as HTMLButtonElement | null
        expect(overflowBtn).not.toBeNull()

        let expandedCount = 0
        breadcrumbs.addEventListener('breadcrumbs-expand', (e: Event) => {
            expandedCount = (e as CustomEvent).detail.expandedCount
        })

        overflowBtn?.click()
        await breadcrumbs.updateComplete

        expect(expandedCount).toBe(2)
        expect(breadcrumbs.expanded).toBe(true)
        expect(breadcrumbs.shadowRoot?.querySelector('.overflow-button')).toBeNull()
        expect(breadcrumbs.shadowRoot?.querySelectorAll('slot[name^="item-"]').length).toBe(4)
    })

    it('renders overflow menu items in menu collapse mode', async () => {
        document.body.innerHTML = `
            <mdc-breadcrumbs max-items="3" items-before-collapse="1" items-after-collapse="1">
                <mdc-breadcrumb-item>Root</mdc-breadcrumb-item>
                <mdc-breadcrumb-item>Hidden 1</mdc-breadcrumb-item>
                <mdc-breadcrumb-item>Hidden 2</mdc-breadcrumb-item>
                <mdc-breadcrumb-item>Leaf</mdc-breadcrumb-item>
            </mdc-breadcrumbs>
        `
        const breadcrumbs = document.querySelector('mdc-breadcrumbs') as MDCBreadcrumbs
        await breadcrumbs.updateComplete

        const menuItems = breadcrumbs.shadowRoot?.querySelectorAll('mdc-menu-item')
        expect(menuItems?.length).toBe(2)

        const overflowBtn = breadcrumbs.shadowRoot?.querySelector('.overflow-button') as HTMLButtonElement | null
        const menu = breadcrumbs.shadowRoot?.querySelector('mdc-menu') as (HTMLElement & {
            open: boolean
            show(): Promise<void>
            updateComplete: Promise<boolean>
        }) | null
        expect(overflowBtn).not.toBeNull()
        expect(overflowBtn?.getAttribute('slot')).toBe('trigger')
        await menu?.updateComplete
        expect(menu?.open).toBe(false)
        await menu?.show()
        expect(menu?.open).toBe(true)
    })

    it('renders programmatic items array with custom slash separator', async () => {
        const breadcrumbs = document.createElement('mdc-breadcrumbs') as MDCBreadcrumbs
        breadcrumbs.separator = 'slash'
        breadcrumbs.items = [
            { label: 'Home', href: '#home' },
            { label: 'Library', href: '#library' },
            { label: 'Data' },
        ]
        document.body.appendChild(breadcrumbs)
        await breadcrumbs.updateComplete

        const dataItems = breadcrumbs.shadowRoot?.querySelectorAll('.data-item')
        expect(dataItems?.length).toBe(3)
        expect(dataItems?.[2].getAttribute('aria-current')).toBe('page')

        const separators = breadcrumbs.shadowRoot?.querySelectorAll('.separator')
        expect(separators?.length).toBe(2)
        expect(separators?.[0].textContent?.trim()).toBe('/')
    })

    it('supports soft-disabled and disabled-cursor on mdc-breadcrumb-item', async () => {
        document.body.innerHTML = `
            <mdc-breadcrumbs>
                <mdc-breadcrumb-item soft-disabled disabled-cursor>Soft</mdc-breadcrumb-item>
                <mdc-breadcrumb-item current>Current</mdc-breadcrumb-item>
            </mdc-breadcrumbs>
        `
        const breadcrumbs = document.querySelector('mdc-breadcrumbs') as MDCBreadcrumbs
        await breadcrumbs.updateComplete
        const item = breadcrumbs.querySelector('mdc-breadcrumb-item') as HTMLElement & {
            softDisabled: boolean
            disabledCursor: boolean
            updateComplete: Promise<boolean>
        }
        await item.updateComplete

        const button = item.shadowRoot?.querySelector('button') as HTMLButtonElement | null
        expect(item.softDisabled).toBe(true)
        expect(item.disabledCursor).toBe(true)
        expect(button).not.toBeNull()
        expect(button?.disabled).toBe(false)
        expect(button?.getAttribute('aria-disabled')).toBe('true')
        expect(button?.classList.contains('soft-disabled')).toBe(true)
    })

    it('renders nav landmark with aria-label and supports keyboard activation and focus delegation', async () => {
        document.body.innerHTML = `
            <mdc-breadcrumbs label="Page trail">
                <mdc-breadcrumb-item value="root">Root</mdc-breadcrumb-item>
                <mdc-breadcrumb-item value="section">Section</mdc-breadcrumb-item>
                <mdc-breadcrumb-item>Current</mdc-breadcrumb-item>
            </mdc-breadcrumbs>
        `
        const breadcrumbs = document.querySelector('mdc-breadcrumbs') as MDCBreadcrumbs
        await breadcrumbs.updateComplete

        const nav = breadcrumbs.shadowRoot?.querySelector('nav')
        expect(nav).not.toBeNull()
        expect(nav?.getAttribute('aria-label')).toBe('Page trail')

        const items = Array.from(breadcrumbs.querySelectorAll('mdc-breadcrumb-item')) as MDCBreadcrumbItem[]
        await Promise.all(items.map((item) => item.updateComplete))

        const innerBtn = items[0].shadowRoot?.querySelector('button')
        innerBtn?.focus()
        expect(items[0].shadowRoot?.activeElement).toBe(innerBtn)

        const selected: string[] = []
        breadcrumbs.addEventListener('breadcrumb-select', (e: Event) => {
            selected.push((e as CustomEvent).detail.value)
        })

        innerBtn?.click()
        expect(selected).toEqual(['root'])

        // Overflow button ARIA in menu mode
        const collapsed = await fixtureSafeBreadcrumbs()
        const overflowBtn = collapsed.shadowRoot?.querySelector('.overflow-button') as HTMLButtonElement | null
        expect(overflowBtn?.getAttribute('aria-haspopup')).toBe('menu')
    })
})

async function fixtureSafeBreadcrumbs(): Promise<MDCBreadcrumbs> {
    const el = document.createElement('mdc-breadcrumbs') as MDCBreadcrumbs
    el.maxItems = 3
    el.itemsBeforeCollapse = 1
    el.itemsAfterCollapse = 1
    el.innerHTML = `
        <mdc-breadcrumb-item>One</mdc-breadcrumb-item>
        <mdc-breadcrumb-item>Two</mdc-breadcrumb-item>
        <mdc-breadcrumb-item>Three</mdc-breadcrumb-item>
        <mdc-breadcrumb-item>Four</mdc-breadcrumb-item>
    `
    document.body.appendChild(el)
    await el.updateComplete
    return el
}
