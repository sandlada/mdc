/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { isMenuElementFocused, isMenuRovingFocusable } from './internal/menu-dom'
import { MenuDefaultFocus, type IMenuRovingItem } from './menu-types'

export interface IMenuRovingTabIndexControllerOptions<TItem> {
    readonly getItems: () => readonly TItem[]
    readonly isFocusable?: (item: TItem) => boolean
    readonly isFocused?: (item: TItem) => boolean
    readonly getDefaultFocus?: () => MenuDefaultFocus
    readonly setTabIndex?: (item: TItem, value: 0 | -1) => void
}

/**
 * Manages roving `tabindex` (`0 | -1`) across a menu's focusable items.
 * Preserves the F1 discipline for submenu triggers without `listTabIndex`
 * unless a custom `setTabIndex` callback is provided.
 */
export class MenuRovingTabIndexController<TItem extends IMenuRovingItem = IMenuRovingItem>
implements ReactiveController {
    private readonly options: IMenuRovingTabIndexControllerOptions<TItem>

    public constructor(
        host: ReactiveControllerHost | null,
        options: IMenuRovingTabIndexControllerOptions<TItem>,
    ) {
        this.options = options
        host?.addController(this)
    }

    public hostConnected(): void {
        // Sync happens explicitly on slotchange / open / focusin.
    }

    public sync(): void {
        const items = this.options.getItems()
        if (items.length === 0) {
            return
        }

        const isFocusable = this.getIsFocusable()
        const isFocused = this.getIsFocused()
        const focusedItem = items.find((item) => isFocused(item))
        const focusedIsFocusable = focusedItem !== undefined && isFocusable(focusedItem)

        let targetItem: TItem | undefined
        if (focusedIsFocusable) {
            targetItem = focusedItem
        } else if (this.options.getDefaultFocus?.() === MenuDefaultFocus.LastItem) {
            for (let i = items.length - 1; i >= 0; i--) {
                if (isFocusable(items[i])) {
                    targetItem = items[i]
                    break
                }
            }
        } else {
            targetItem = items.find((item) => isFocusable(item))
        }

        for (const item of items) {
            this.assignTabIndex(item, item === targetItem ? 0 : -1)
        }
    }

    public readonly handleFocusIn = (event?: Event): void => {
        if (event) {
            const items = this.options.getItems()
            const isFocusable = this.getIsFocusable()
            const path = typeof event.composedPath === 'function' ? event.composedPath() : []
            const matched = items.find((item) =>
                (item as unknown) === event.target || path.includes(item as unknown as EventTarget),
            )
            if (matched && isFocusable(matched)) {
                this.promote(matched)
                return
            }
        }
        this.sync()
    }

    public promote(item: TItem): void {
        const items = this.options.getItems()
        if (items.length === 0) {
            return
        }
        const isFocusable = this.getIsFocusable()
        if (!items.includes(item) || !isFocusable(item)) {
            return
        }
        for (const candidate of items) {
            this.assignTabIndex(candidate, candidate === item ? 0 : -1)
        }
    }

    private getIsFocusable(): (item: TItem) => boolean {
        return this.options.isFocusable ?? isMenuRovingFocusable
    }

    private getIsFocused(): (item: TItem) => boolean {
        return this.options.isFocused ?? isMenuElementFocused
    }

    private assignTabIndex(item: TItem, value: 0 | -1): void {
        if (this.options.setTabIndex) {
            this.options.setTabIndex(item, value)
            return
        }
        if ('listTabIndex' in (item as object)) {
            item.listTabIndex = value
        }
    }
}
