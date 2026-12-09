// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MenuRovingTabIndexController } from './menu-roving-tabindex-controller'
import { MenuDefaultFocus, type IMenuRovingItem } from './menu-types'

type IRovingTestItem = HTMLButtonElement & IMenuRovingItem & {
    listTabIndex: number
    isInteractive: boolean
    isDisabled: boolean
}

const createHost = (): ReactiveControllerHost => ({
    addController(_controller: ReactiveController) {},
    removeController() {},
    requestUpdate() {},
    updateComplete: Promise.resolve(true),
})

const makeItem = (opts: { interactive?: boolean; disabled?: boolean } = {}): IRovingTestItem => {
    const el = document.createElement('button') as unknown as IRovingTestItem
    el.isInteractive = opts.interactive ?? true
    el.isDisabled = opts.disabled ?? false
    let value = 0
    Object.defineProperty(el, 'listTabIndex', {
        get: () => value,
        set: (next: number) => {
            value = next
        },
        configurable: true,
    })
    return el
}

describe('MenuRovingTabIndexController', () => {
    const mounted: HTMLElement[] = []

    afterEach(() => {
        while (mounted.length > 0) {
            mounted.pop()?.remove()
        }
    })

    it('assigns 0 to the first focusable item and -1 to all others on sync()', () => {
        const items = [
            makeItem({ interactive: false }),
            makeItem({ disabled: true }),
            makeItem(),
            makeItem(),
        ]
        document.body.append(...items)
        mounted.push(...items)

        const controller = new MenuRovingTabIndexController(createHost(), {
            getItems: () => items,
        })
        controller.sync()

        expect(items.map((item) => item.listTabIndex)).toEqual([-1, -1, 0, -1])
    })

    it('picks the last focusable item on sync() when defaultFocus is last-item and none is focused', () => {
        const items = [makeItem(), makeItem(), makeItem({ disabled: true })]
        document.body.append(...items)
        mounted.push(...items)

        const controller = new MenuRovingTabIndexController(createHost(), {
            getItems: () => items,
            getDefaultFocus: () => MenuDefaultFocus.LastItem,
        })
        controller.sync()

        expect(items.map((item) => item.listTabIndex)).toEqual([-1, 0, -1])
    })

    it('preserves currently focused item on sync() and handleFocusIn()', () => {
        const items = [makeItem(), makeItem(), makeItem()]
        document.body.append(...items)
        mounted.push(...items)

        const controller = new MenuRovingTabIndexController(createHost(), {
            getItems: () => items,
        })

        items[1].focus()
        controller.handleFocusIn()
        expect(items.map((item) => item.listTabIndex)).toEqual([-1, 0, -1])

        const focusinEvent = new FocusEvent('focusin', { bubbles: true })
        Object.defineProperty(focusinEvent, 'target', { value: items[2] })
        controller.handleFocusIn(focusinEvent)
        expect(items.map((item) => item.listTabIndex)).toEqual([-1, -1, 0])
    })

    it('promote(item) assigns 0 to target and -1 to others, ignoring disabled or foreign items', () => {
        const items = [makeItem(), makeItem({ disabled: true }), makeItem()]
        const foreign = makeItem()
        document.body.append(...items, foreign)
        mounted.push(...items, foreign)

        const controller = new MenuRovingTabIndexController(createHost(), {
            getItems: () => items,
        })
        controller.sync()
        expect(items.map((item) => item.listTabIndex)).toEqual([0, -1, -1])

        controller.promote(items[2])
        expect(items.map((item) => item.listTabIndex)).toEqual([-1, -1, 0])

        // Disabled item cannot be promoted
        controller.promote(items[1])
        expect(items.map((item) => item.listTabIndex)).toEqual([-1, -1, 0])

        // Foreign item cannot alter items
        controller.promote(foreign)
        expect(items.map((item) => item.listTabIndex)).toEqual([-1, -1, 0])
    })

    it('preserves submenu triggers without listTabIndex and supports custom setTabIndex', () => {
        const item = makeItem()
        const submenuTriggerWithoutProp: IMenuRovingItem = {
            focus: vi.fn(),
        }
        const items: IMenuRovingItem[] = [submenuTriggerWithoutProp, item]
        document.body.append(item)
        mounted.push(item)

        const controller = new MenuRovingTabIndexController(createHost(), {
            getItems: () => items,
        })
        controller.sync()
        // submenuTriggerWithoutProp is first focusable, so item gets -1 and submenuTriggerWithoutProp is untouched
        expect('listTabIndex' in submenuTriggerWithoutProp).toBe(false)
        expect(item.listTabIndex).toBe(-1)

        const customSet = vi.fn()
        const customController = new MenuRovingTabIndexController(createHost(), {
            getItems: () => items,
            setTabIndex: customSet,
        })
        customController.promote(item)
        expect(customSet).toHaveBeenCalledWith(submenuTriggerWithoutProp, -1)
        expect(customSet).toHaveBeenCalledWith(item, 0)
    })
})
