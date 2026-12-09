/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { hasMenuFocusWithin } from './internal/menu-dom'
import type { IMenuSubmenuHandle } from './menu-types'

const DefaultSiblingCloseDelayMs = 250

export interface IMenuSubmenuGroupControllerOptions {
    readonly getSubmenus: () => readonly IMenuSubmenuHandle[]
    readonly submenuSelector?: string
    readonly itemSelector?: string
    readonly isHostOpen?: () => boolean
    readonly isHostHiding?: () => boolean
    readonly isOwnedItem?: (item: EventTarget) => boolean
    readonly isSubmenuTarget?: (target: EventTarget, event: Event) => boolean
    readonly isSiblingItemTarget?: (target: EventTarget, event: Event) => boolean
    readonly containsTarget?: (submenu: IMenuSubmenuHandle, target: unknown) => boolean
    readonly hasSubmenuFocusWithin?: (submenu: IMenuSubmenuHandle) => boolean
    readonly getSiblingCloseDelay?: () => number
}

/**
 * Coordinates a group of submenus inside a parent menu: enforces sibling
 * exclusivity on `submenu-opened`, schedules focus-within-guarded hover-away
 * closure when hovering sibling items, and supports batch close/reposition.
 */
export class MenuSubmenuGroupController implements ReactiveController {
    private readonly options: IMenuSubmenuGroupControllerOptions
    private siblingCloseTimer: ReturnType<typeof setTimeout> | null = null

    public constructor(
        host: ReactiveControllerHost | null,
        options: IMenuSubmenuGroupControllerOptions,
    ) {
        this.options = options
        host?.addController(this)
    }

    public hostDisconnected(): void {
        this.cancelSiblingClose()
    }

    public readonly handleSubmenuOpened = (eventOrSubmenu: Event | IMenuSubmenuHandle): void => {
        const target = this.extractOpenedTarget(eventOrSubmenu)
        if (!target) {
            return
        }
        this.cancelSiblingClose()
        for (const submenu of this.options.getSubmenus()) {
            if (submenu === target || !submenu.open || this.isAncestorOf(submenu, target)) {
                continue
            }
            void submenu.hide()
        }
    }

    public readonly handlePointerOver = (event: Event): void => {
        if (this.options.isHostOpen && !this.options.isHostOpen()) {
            return
        }
        if (this.options.isHostHiding?.()) {
            return
        }
        const target = event.target
        if (!target) {
            return
        }
        if (this.isSubmenuTarget(target, event)) {
            this.cancelSiblingClose()
            return
        }
        if (!this.isSiblingItemTarget(target, event)) {
            return
        }

        this.cancelSiblingClose()
        if (!this.options.getSubmenus().some((submenu) => submenu.open)) {
            return
        }

        const delay = this.options.getSiblingCloseDelay?.() ?? DefaultSiblingCloseDelayMs
        if (!Number.isFinite(delay) || delay < 0) {
            throw new Error(`[MenuSubmenuGroupController] siblingCloseDelay must be a non-negative finite number, received ${delay}.`)
        }
        this.siblingCloseTimer = setTimeout(() => {
            this.siblingCloseTimer = null
            for (const submenu of this.options.getSubmenus()) {
                if (submenu.open && !this.hasSubmenuFocusWithin(submenu)) {
                    void submenu.hide()
                }
            }
        }, delay)
    }

    public closeAll(): Promise<void> {
        this.cancelSiblingClose()
        const closing: Promise<void>[] = []
        for (const submenu of this.options.getSubmenus()) {
            if (submenu.open) {
                closing.push(submenu.hide())
            }
        }
        if (closing.length === 0) {
            return Promise.resolve()
        }
        return Promise.all(closing).then(() => undefined)
    }

    public repositionAll(): Promise<void> {
        const pending: Promise<void>[] = []
        for (const submenu of this.options.getSubmenus()) {
            if (!submenu.open) {
                continue
            }
            const task = submenu.reposition?.() ?? submenu.updatePosition?.()
            if (task) {
                pending.push(task)
            }
        }
        if (pending.length === 0) {
            return Promise.resolve()
        }
        return Promise.all(pending).then(() => undefined)
    }

    public cancelSiblingClose(): void {
        if (this.siblingCloseTimer !== null) {
            clearTimeout(this.siblingCloseTimer)
            this.siblingCloseTimer = null
        }
    }

    private extractOpenedTarget(eventOrSubmenu: Event | IMenuSubmenuHandle): unknown {
        if (typeof (eventOrSubmenu as Event).type === 'string' && 'target' in (eventOrSubmenu as object)) {
            const event = eventOrSubmenu as CustomEvent<{ submenu?: IMenuSubmenuHandle }>
            return event.detail?.submenu ?? event.target
        }
        return eventOrSubmenu
    }

    private isAncestorOf(submenu: IMenuSubmenuHandle, target: unknown): boolean {
        if (this.options.containsTarget) {
            return this.options.containsTarget(submenu, target)
        }
        return typeof submenu.contains === 'function' && submenu.contains(target)
    }

    private isSubmenuTarget(target: EventTarget, event: Event): boolean {
        if (this.options.isSubmenuTarget) {
            return this.options.isSubmenuTarget(target, event)
        }
        if (this.options.submenuSelector && typeof (target as Element).closest === 'function') {
            return (target as Element).closest(this.options.submenuSelector) !== null
        }
        return false
    }

    private isSiblingItemTarget(target: EventTarget, event: Event): boolean {
        if (this.options.isSiblingItemTarget) {
            return this.options.isSiblingItemTarget(target, event)
        }
        if (this.options.itemSelector && typeof (target as Element).closest === 'function') {
            const item = (target as Element).closest(this.options.itemSelector)
            if (!item) {
                return false
            }
            return this.options.isOwnedItem ? this.options.isOwnedItem(item) : true
        }
        return false
    }

    private hasSubmenuFocusWithin(submenu: IMenuSubmenuHandle): boolean {
        if (this.options.hasSubmenuFocusWithin) {
            return this.options.hasSubmenuFocusWithin(submenu)
        }
        return hasMenuFocusWithin(submenu)
    }
}
