// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MenuSubmenuGroupController } from './menu-submenu-group-controller'
import type { IMenuSubmenuHandle } from './menu-types'

const createHost = (): ReactiveControllerHost => ({
    addController(_controller: ReactiveController) {},
    removeController() {},
    requestUpdate() {},
    updateComplete: Promise.resolve(true),
})

type IFakeDomSubmenu = HTMLElement & IMenuSubmenuHandle & {
    open: boolean
    hide: ReturnType<typeof vi.fn<() => Promise<void>>>
    reposition?: ReturnType<typeof vi.fn<() => Promise<void>>>
    updatePosition?: ReturnType<typeof vi.fn<() => Promise<void>>>
}

const createSubmenuElement = (open = false): IFakeDomSubmenu => {
    const el = document.createElement('mdc-menu-submenu') as unknown as IFakeDomSubmenu
    el.open = open
    el.hide = vi.fn(async () => {
        el.open = false
    })
    return el
}

describe('MenuSubmenuGroupController', () => {
    const mounted: HTMLElement[] = []

    beforeEach(() => {
        vi.useFakeTimers()
    })

    afterEach(() => {
        vi.useRealTimers()
        while (mounted.length > 0) {
            mounted.pop()?.remove()
        }
    })

    it('enforces sibling exclusivity on handleSubmenuOpened while keeping ancestor submenus open', () => {
        const parentMenu = document.createElement('div')
        const subA = createSubmenuElement(true)
        const subA1 = createSubmenuElement(true)
        const subB = createSubmenuElement(true)
        subA.append(subA1)
        parentMenu.append(subA, subB)
        document.body.append(parentMenu)
        mounted.push(parentMenu)

        const submenus = [subA, subA1, subB]
        const group = new MenuSubmenuGroupController(createHost(), {
            getSubmenus: () => submenus,
        })

        // Nested subA1 opened -> sibling subB closes, ancestor subA stays open
        const openedEvent = new CustomEvent('submenu-opened', {
            detail: { submenu: subA1 },
            bubbles: true,
        })
        subA1.dispatchEvent(openedEvent)
        group.handleSubmenuOpened(openedEvent)

        expect(subB.hide).toHaveBeenCalledTimes(1)
        expect(subA.hide).not.toHaveBeenCalled()
        expect(subA1.hide).not.toHaveBeenCalled()
    })

    it('schedules hover-away close when hovering a sibling item and respects Pitfall #13 focus-within guard', () => {
        const hostEl = document.createElement('div')
        const subA = createSubmenuElement(true)
        const subB = createSubmenuElement(true)
        const focusableInsideB = document.createElement('button')
        subB.append(focusableInsideB)
        const siblingItem = document.createElement('mdc-menu-item')
        hostEl.append(subA, subB, siblingItem)
        document.body.append(hostEl)
        mounted.push(hostEl)

        const group = new MenuSubmenuGroupController(createHost(), {
            getSubmenus: () => [subA, subB],
            submenuSelector: 'mdc-menu-submenu',
            itemSelector: 'mdc-menu-item',
            isHostOpen: () => true,
            isOwnedItem: (el) => el === siblingItem,
            getSiblingCloseDelay: () => 250,
        })

        // Focus sits inside subB (Pitfall #13 guard)
        focusableInsideB.focus()

        const overSibling = new Event('pointerover', { bubbles: true })
        Object.defineProperty(overSibling, 'target', { value: siblingItem })
        group.handlePointerOver(overSibling)

        vi.advanceTimersByTime(249)
        expect(subA.hide).not.toHaveBeenCalled()

        vi.advanceTimersByTime(1)
        // subA had no focus within -> closes; subB has focus within -> stays open!
        expect(subA.hide).toHaveBeenCalledTimes(1)
        expect(subB.hide).not.toHaveBeenCalled()
    })

    it('cancels pending sibling close timer when pointer moves back over a submenu or cancelSiblingClose() is called', () => {
        const hostEl = document.createElement('div')
        const subA = createSubmenuElement(true)
        const siblingItem = document.createElement('mdc-menu-item')
        hostEl.append(subA, siblingItem)
        document.body.append(hostEl)
        mounted.push(hostEl)

        const group = new MenuSubmenuGroupController(createHost(), {
            getSubmenus: () => [subA],
            submenuSelector: 'mdc-menu-submenu',
            itemSelector: 'mdc-menu-item',
            getSiblingCloseDelay: () => 250,
        })

        const overSibling = new Event('pointerover', { bubbles: true })
        Object.defineProperty(overSibling, 'target', { value: siblingItem })
        group.handlePointerOver(overSibling)

        vi.advanceTimersByTime(100)
        const overSubmenu = new Event('pointerover', { bubbles: true })
        Object.defineProperty(overSubmenu, 'target', { value: subA })
        group.handlePointerOver(overSubmenu)

        vi.advanceTimersByTime(300)
        expect(subA.hide).not.toHaveBeenCalled()

        group.handlePointerOver(overSibling)
        group.cancelSiblingClose()
        vi.advanceTimersByTime(300)
        expect(subA.hide).not.toHaveBeenCalled()
    })

    it('supports closeAll() and repositionAll() across open submenus only', async () => {
        const openReposition = createSubmenuElement(true)
        openReposition.reposition = vi.fn(async () => {})

        const openUpdateOnly = createSubmenuElement(true)
        openUpdateOnly.updatePosition = vi.fn(async () => {})

        const closedSub = createSubmenuElement(false)
        closedSub.reposition = vi.fn(async () => {})

        const group = new MenuSubmenuGroupController(createHost(), {
            getSubmenus: () => [openReposition, openUpdateOnly, closedSub],
        })

        await group.repositionAll()
        expect(openReposition.reposition).toHaveBeenCalledTimes(1)
        expect(openUpdateOnly.updatePosition).toHaveBeenCalledTimes(1)
        expect(closedSub.reposition).not.toHaveBeenCalled()

        await group.closeAll()
        expect(openReposition.hide).toHaveBeenCalledTimes(1)
        expect(openUpdateOnly.hide).toHaveBeenCalledTimes(1)
        expect(closedSub.hide).not.toHaveBeenCalled()
    })
})
