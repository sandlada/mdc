/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { PropertyValues } from 'lit'
import { describe, expect, it } from 'vitest'
import { assertLegacyMenuLayout, assertLegacyMenuVariant } from '../legacy-menu.definition'
import { BaseLegacyMenu } from './base-legacy-menu'

class TestLegacyMenu extends BaseLegacyMenu {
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

const makeMenu = (): TestLegacyMenu => new TestLegacyMenu()

const listen = (menu: TestLegacyMenu): Record<'showing' | 'hiding' | 'opened' | 'closed', Event[]> => {
    const showing: Event[] = []
    const hiding: Event[] = []
    const opened: Event[] = []
    const closed: Event[] = []
    menu.addEventListener('showing', (e) => showing.push(e))
    menu.addEventListener('hiding', (e) => hiding.push(e))
    menu.addEventListener('opened', (e) => opened.push(e))
    menu.addEventListener('closed', (e) => closed.push(e))
    return { showing, hiding, opened, closed }
}

describe('BaseLegacyMenu defaults and assertions', () => {
    it('has closed baseline defaults with bottom-start placement', () => {
        const menu = makeMenu()
        expect(menu.open).toBe(false)
        expect(menu.quick).toBe(false)
        expect(menu.placement).toBe('bottom-start')
        expect(menu.colorStyle).toBe('standard')
        expect(menu.layout).toBe('standard')
        expect(menu.label).toBe(null)
        expect(menu.items).toEqual([])
    })

    it('validates color-style and layout assertions', () => {
        expect(() => assertLegacyMenuVariant('standard')).not.toThrow()
        expect(() => assertLegacyMenuVariant('vibrant')).toThrowError(/Unsupported color-style/)
        expect(() => assertLegacyMenuLayout('standard')).not.toThrow()
        expect(() => assertLegacyMenuLayout('grouped')).toThrowError(/Unsupported layout/)

        const menu = makeMenu()
        Reflect.set(menu, 'colorStyle', 'vibrant')
        expect(() => menu.runWillUpdate()).toThrowError(/color-style/)

        const grouped = makeMenu()
        Reflect.set(grouped, 'layout', 'grouped')
        expect(() => grouped.runWillUpdate()).toThrowError(/layout/)
    })

    it('reflects hasOverflow in host and render classes', () => {
        const menu = makeMenu()
        expect(menu.hostClassState()['has-overflow']).toBe(false)
        expect(menu.renderClassState()['has-overflow']).toBe(false)
        menu.hasOverflow = true
        expect(menu.hostClassState()['has-overflow']).toBe(true)
        expect(menu.renderClassState()['has-overflow']).toBe(true)
    })
})

describe('BaseLegacyMenu open/close/toggle lifecycle (Node)', () => {
    it('show dispatches showing then opened and is a no-op when already open', async () => {
        const menu = makeMenu()
        const events = listen(menu)
        await menu.show()
        expect(menu.open).toBe(true)
        expect(events.showing).toHaveLength(1)
        expect(events.opened).toHaveLength(1)
        expect(events.showing[0].cancelable).toBe(true)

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

    it('hide/close dispatches hiding then closed and respects cancelable hiding', async () => {
        const menu = makeMenu()
        const events = listen(menu)
        await menu.hide()
        expect(events.hiding).toHaveLength(0)
        expect(events.closed).toHaveLength(0)

        await menu.show()
        menu.addEventListener('hiding', (e) => e.preventDefault(), { once: true })
        await menu.hide()
        expect(menu.open).toBe(true)
        expect(events.hiding).toHaveLength(1)
        expect(events.closed).toHaveLength(0)

        await menu.close()
        expect(menu.open).toBe(false)
        expect(events.hiding).toHaveLength(2)
        expect(events.closed).toHaveLength(1)
    })

    it('toggle opens and closes and reposition is safe without DOM elements', async () => {
        const menu = makeMenu()
        expect(menu.open).toBe(false)
        await menu.toggle()
        expect(menu.open).toBe(true)
        await menu.toggle()
        expect(menu.open).toBe(false)
        await expect(menu.reposition()).resolves.toBeUndefined()
        await expect(menu.updatePosition()).resolves.toBeUndefined()
    })
})
