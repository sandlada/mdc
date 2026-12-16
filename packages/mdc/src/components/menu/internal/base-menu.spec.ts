/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from 'vitest'
import type { PropertyValues } from 'lit'
import { BaseMenu } from './base-menu'
import { StandardMenuGroupDefinition } from '../menu-group.definition'
import { MenuStyles } from '../menu.style'

class TestMenu extends BaseMenu {
    public animateCalls: Array<'open' | 'close'> = []
    public reducedMotion = false

    public runWillUpdate(changed: PropertyValues<this> = new Map() as PropertyValues<this>): void {
        this.willUpdate(changed)
    }

    public renderClasses(): Record<string, boolean> {
        return this.getRenderClasses()
    }

    public hostClasses(): Record<string, boolean> {
        return this.getHostClasses()
    }

    protected override async animateSurface(mode: 'open' | 'close'): Promise<void> {
        this.animateCalls.push(mode)
    }

    protected override prefersReducedMotion(): boolean {
        return this.reducedMotion
    }
}

const makeMenu = (): TestMenu => new TestMenu()

const listen = (menu: TestMenu): Record<'showing' | 'hiding' | 'opened' | 'closed' | 'select', Event[]> => {
    const showing: Event[] = []
    const hiding: Event[] = []
    const opened: Event[] = []
    const closed: Event[] = []
    const select: Event[] = []
    menu.addEventListener('showing', (e) => showing.push(e))
    menu.addEventListener('hiding', (e) => hiding.push(e))
    menu.addEventListener('opened', (e) => opened.push(e))
    menu.addEventListener('closed', (e) => closed.push(e))
    menu.addEventListener('select', (e) => select.push(e))
    return { showing, hiding, opened, closed, select }
}

describe('BaseMenu defaults and validation', () => {
    it('has closed defaults with bottom-start placement', () => {
        const menu = makeMenu()
        expect(menu.open).toBe(false)
        expect(menu.quick).toBe(false)
        expect(menu.placement).toBe('bottom-start')
        expect(menu.variant).toBe('standard')
        expect(menu.colorStyle).toBe('standard')
        expect(menu.layout).toBe('standard')
        expect(menu.label).toBe(null)
        expect(menu.items).toEqual([])
    })

    it('preserves initial colorStyle="vibrant" when variant is still at default', () => {
        const menu = makeMenu()
        menu.colorStyle = 'vibrant'
        menu.runWillUpdate(new Map([['variant', undefined], ['colorStyle', undefined]]) as PropertyValues<TestMenu>)
        expect(menu.variant).toBe('vibrant')
        expect(menu.colorStyle).toBe('vibrant')
    })

    it('syncs variant and colorStyle changes after initial update', () => {
        const menu = makeMenu()
        menu.variant = 'vibrant'
        menu.runWillUpdate(new Map([['variant', 'standard']]) as PropertyValues<TestMenu>)
        expect(menu.colorStyle).toBe('vibrant')

        menu.colorStyle = 'standard'
        menu.runWillUpdate(new Map([['colorStyle', 'vibrant']]) as PropertyValues<TestMenu>)
        expect(menu.variant).toBe('standard')
    })

    it('throws on unsupported variant and layout', () => {
        const menu = makeMenu()
        Object.assign(menu, { variant: 'invalid' })
        expect(() => menu.runWillUpdate()).toThrowError(/Unsupported variant/)

        const menu2 = makeMenu()
        Object.assign(menu2, { layout: 'invalid' })
        expect(() => menu2.runWillUpdate()).toThrowError(/Unsupported layout/)
    })

    it('computes render and host classes from state', () => {
        const menu = makeMenu()
        menu.open = true
        menu.quick = true
        menu.variant = 'vibrant'
        menu.layout = 'grouped'
        expect(menu.hostClasses()).toEqual({ open: true, quick: true })
        expect(menu.renderClasses()).toMatchObject({
            container: true,
            open: true,
            quick: true,
            'variant-vibrant': true,
            'layout-grouped': true,
        })
    })
})

describe('BaseMenu open/close events', () => {
    it('show dispatches showing then opened and sets open', async () => {
        const menu = makeMenu()
        const events = listen(menu)
        await menu.show()
        expect(menu.open).toBe(true)
        expect(events.showing).toHaveLength(1)
        expect(events.opened).toHaveLength(1)
        expect((events.opened[0] as CustomEvent).detail.menu).toBe(menu)
        expect(events.showing[0].cancelable).toBe(true)
    })

    it('show is a no-op when already open', async () => {
        const menu = makeMenu()
        const events = listen(menu)
        await menu.show()
        await menu.show()
        expect(events.showing).toHaveLength(1)
        expect(events.opened).toHaveLength(1)
    })

    it('canceling showing keeps the menu closed', async () => {
        const menu = makeMenu()
        const events = listen(menu)
        menu.addEventListener('showing', (e) => e.preventDefault())
        await menu.show()
        expect(menu.open).toBe(false)
        expect(events.opened).toHaveLength(0)
    })

    it('hide and close dispatch hiding then closed and clear open', async () => {
        const menu = makeMenu()
        const events = listen(menu)
        await menu.show()
        await menu.close()
        expect(menu.open).toBe(false)
        expect(events.hiding).toHaveLength(1)
        expect(events.closed).toHaveLength(1)
    })

    it('hide is a no-op when already closed', async () => {
        const menu = makeMenu()
        const events = listen(menu)
        await menu.hide()
        expect(events.hiding).toHaveLength(0)
        expect(events.closed).toHaveLength(0)
    })

    it('canceling hiding keeps the menu open with no closed event', async () => {
        const menu = makeMenu()
        const events = listen(menu)
        await menu.show()
        menu.addEventListener('hiding', (e) => e.preventDefault())
        await menu.hide()
        expect(menu.open).toBe(true)
        expect(events.hiding).toHaveLength(1)
        expect(events.closed).toHaveLength(0)
    })

    it('toggle switches between closed and open', async () => {
        const menu = makeMenu()
        await menu.toggle()
        expect(menu.open).toBe(true)
        await menu.toggle()
        expect(menu.open).toBe(false)
    })
})

describe('BaseMenu quick and reduced motion', () => {
    it('quick skips the animation hook', async () => {
        const menu = makeMenu()
        menu.quick = true
        await menu.show()
        await menu.hide()
        expect(menu.animateCalls).toEqual([])
    })

    it('animates when neither quick nor reduced motion applies', async () => {
        const menu = makeMenu()
        await menu.show()
        await menu.hide()
        expect(menu.animateCalls).toEqual(['open', 'close'])
    })

    it('prefers-reduced-motion skips the animation hook at logic level', async () => {
        const menu = makeMenu()
        menu.reducedMotion = true
        await menu.show()
        await menu.hide()
        expect(menu.animateCalls).toEqual([])
    })

    it('updatePosition is a no-op without an anchor or surface', async () => {
        const menu = makeMenu()
        await expect(menu.updatePosition()).resolves.toBeUndefined()
    })
})

describe('MenuStyles & StandardMenuGroupDefinition regressions', () => {
    it('defines outer container shape tokens on StandardMenuGroupDefinition', () => {
        expect(StandardMenuGroupDefinition['enabled-outer-container-shape-start-start']).toBe('16px')
        expect(StandardMenuGroupDefinition['enabled-outer-container-shape-start-end']).toBe('16px')
        expect(StandardMenuGroupDefinition['enabled-outer-container-shape-end-end']).toBe('16px')
        expect(StandardMenuGroupDefinition['enabled-outer-container-shape-end-start']).toBe('16px')
    })

    it('positions the floating menu container absolutely over content', () => {
        const cssText = MenuStyles.map((s) => s.cssText).join('\n')
        expect(cssText).toMatch(/\.container\s*\{[^}]*position:\s*absolute/)
    })
})
