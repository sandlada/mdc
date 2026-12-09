/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { isMenuElementFocused, isMenuRovingFocusable } from './internal/menu-dom'
import { resolveMenuArrowDirection, resolveNextMenuIndex } from './internal/menu-navigation'
import type { MenuRovingTabIndexController } from './menu-roving-tabindex-controller'
import {
    MenuDefaultFocus,
    MenuNavigationDirections,
    type IMenuRovingItem,
    type IMenuTypeaheadCollaborator,
} from './menu-types'

const ValidDefaultFocus: ReadonlySet<string> = new Set(Object.values(MenuDefaultFocus))

export interface IMenuKeyboardControllerOptions<TItem extends IMenuRovingItem = IMenuRovingItem> {
    readonly getItems: () => readonly TItem[]
    readonly isFocusable?: (item: TItem) => boolean
    readonly isFocused?: (item: TItem) => boolean
    readonly getCurrentIndex?: () => number
    readonly isRtl?: () => boolean
    readonly allowHorizontal?: boolean | (() => boolean)
    readonly getDefaultFocus?: () => MenuDefaultFocus
    readonly getRootElement?: () => HTMLElement | null | undefined
    readonly getAnchorElement?: () => HTMLElement | null | undefined
    readonly isOpen?: () => boolean
    readonly shouldHandleEvent?: (event: KeyboardEvent) => boolean
    readonly stopPropagation?: boolean
    readonly focusItem?: (item: TItem, index: number) => void
    readonly roving?: MenuRovingTabIndexController<TItem>
    readonly typeahead?: IMenuTypeaheadCollaborator<TItem>
}

/**
 * Coordinates menu keyboard navigation (Arrow keys with optional horizontal
 * RTL mirroring, Home/End, default-focus application, and optional typeahead
 * collaborator) across `Menu`, `LegacyMenu`, `ContextMenu`, and submenus.
 */
export class MenuKeyboardController<TItem extends IMenuRovingItem = IMenuRovingItem>
implements ReactiveController {
    private readonly options: IMenuKeyboardControllerOptions<TItem>

    public constructor(
        host: ReactiveControllerHost | null,
        options: IMenuKeyboardControllerOptions<TItem>,
    ) {
        this.options = options
        host?.addController(this)
    }

    public hostDisconnected(): void {
        this.options.typeahead?.reset()
    }

    public activateNext(): TItem | undefined {
        return this.moveFocus(MenuNavigationDirections.Next, this.resolveCurrentIndex())
    }

    public activatePrevious(): TItem | undefined {
        return this.moveFocus(MenuNavigationDirections.Previous, this.resolveCurrentIndex())
    }

    public applyDefaultFocus(): void {
        const defaultFocus = this.options.getDefaultFocus?.() ?? MenuDefaultFocus.FirstItem
        if (typeof defaultFocus !== 'string' || !ValidDefaultFocus.has(defaultFocus)) {
            throw new Error(`[MenuKeyboardController] Invalid defaultFocus "${String(defaultFocus)}".`)
        }
        switch (defaultFocus) {
            case MenuDefaultFocus.FirstItem:
                this.moveFocus(MenuNavigationDirections.First, -1)
                break
            case MenuDefaultFocus.LastItem:
                this.moveFocus(MenuNavigationDirections.Last, -1)
                break
            case MenuDefaultFocus.Root:
                this.options.getRootElement?.()?.focus?.()
                break
            case MenuDefaultFocus.None:
                break
        }
    }

    public readonly handleKeydown = (event: KeyboardEvent): boolean => {
        const items = this.options.getItems()
        if (items.length === 0) {
            return false
        }
        if (!this.canHandleTarget(event, items)) {
            return false
        }

        if (event.key === 'Home' || event.key === 'End') {
            event.preventDefault()
            if (this.options.stopPropagation) {
                event.stopPropagation()
            }
            const direction = event.key === 'Home'
                ? MenuNavigationDirections.First
                : MenuNavigationDirections.Last
            this.moveFocus(direction, -1)
            return true
        }

        const allowHorizontal = typeof this.options.allowHorizontal === 'function'
            ? this.options.allowHorizontal()
            : (this.options.allowHorizontal ?? true)
        const arrowDirection = resolveMenuArrowDirection(event.key, {
            isRtl: this.options.isRtl?.() ?? false,
            allowHorizontal,
        })
        if (arrowDirection !== null) {
            event.preventDefault()
            if (this.options.stopPropagation) {
                event.stopPropagation()
            }
            this.moveFocus(arrowDirection, this.resolveCurrentIndex())
            return true
        }

        const isPrintable = event.key.length === 1 &&
            !event.ctrlKey && !event.metaKey && !event.altKey &&
            event.key !== ' '
        if (isPrintable && this.options.typeahead) {
            event.preventDefault()
            if (this.options.stopPropagation) {
                event.stopPropagation()
            }
            const matched = this.options.typeahead.handleCharacter(event.key)
            if (matched !== undefined) {
                const index = items.indexOf(matched)
                if (index !== -1) {
                    this.focusAndPromote(matched, index)
                }
            }
            return true
        }

        return false
    }

    private canHandleTarget(event: KeyboardEvent, items: readonly TItem[]): boolean {
        if (this.options.shouldHandleEvent) {
            return this.options.shouldHandleEvent(event)
        }
        const target = event.target
        if (target === null || target === undefined) {
            return false
        }
        if (items.includes(target as unknown as TItem)) {
            return true
        }
        const root = this.options.getRootElement?.()
        if (root != null && target === root) {
            return true
        }
        const anchor = this.options.getAnchorElement?.()
        const isOpen = this.options.isOpen?.() ?? false
        if (isOpen && anchor != null) {
            if (target === anchor) {
                return true
            }
            if (typeof anchor.contains === 'function' && typeof Node !== 'undefined' && target instanceof Node) {
                return anchor.contains(target)
            }
        }
        return false
    }

    private moveFocus(direction: MenuNavigationDirections, currentIndex: number): TItem | undefined {
        const items = this.options.getItems()
        const isFocusable = this.options.isFocusable ?? isMenuRovingFocusable
        const nextIndex = resolveNextMenuIndex(direction, currentIndex, isFocusable)(items)
        if (nextIndex === -1) {
            return undefined
        }
        const nextItem = items[nextIndex]
        this.focusAndPromote(nextItem, nextIndex)
        return nextItem
    }

    private focusAndPromote(item: TItem, index: number): void {
        if (this.options.focusItem) {
            this.options.focusItem(item, index)
        } else {
            item.focus?.()
        }
        this.options.roving?.promote(item)
    }

    private resolveCurrentIndex(): number {
        if (this.options.getCurrentIndex) {
            return this.options.getCurrentIndex()
        }
        const isFocused = this.options.isFocused ?? isMenuElementFocused
        return this.options.getItems().findIndex((item) => isFocused(item))
    }
}
