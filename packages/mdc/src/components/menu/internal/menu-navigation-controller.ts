/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import type {
    IMDCMenuItem,
    IMDCMenuItemRequestActivationDetail,
    IMDCMenuSubmenu,
} from '../menu.interface'

/** Idle time in ms after which the typeahead buffer resets. */
const TypeaheadResetMs = 500

/**
 * Structural roving member: an `mdc-menu-item` or an `mdc-menu-submenu`
 * trigger, coordinated via `focus()` / `isInteractive` duck-typing (the
 * submenu files are owned by another track and are never imported here).
 * Submenu triggers expose `disabled` instead of `isDisabled` and do not
 * expose `isInteractive` / `listTabIndex`; see the roving helpers below.
 */
export type MenuRovingChild = (IMDCMenuItem | IMDCMenuSubmenu) & {
    readonly isInteractive?: boolean
    readonly isDisabled?: boolean
    readonly disabled?: boolean
    focus(): void
    listTabIndex?: number
}

export interface IMenuNavigationHost extends ReactiveControllerHost, HTMLElement {
    readonly open: boolean
}

export interface IMenuNavigationOptions {
    getItems: () => readonly MenuRovingChild[]
    getAnchorElement: () => HTMLElement | null
    isRtlContext: () => boolean
}

/**
 * Coordinates keyboard navigation (`ArrowUp` / `ArrowDown` / `ArrowLeft` /
 * `ArrowRight` / `Home` / `End`), typeahead prefix matching, and roving
 * `tabindex` management across menu items and submenu triggers.
 */
export class MenuNavigationController implements ReactiveController {
    private readonly host: IMenuNavigationHost
    private readonly options: IMenuNavigationOptions

    private typeaheadBuffer = ''
    private typeaheadTimer: ReturnType<typeof setTimeout> | null = null

    public constructor(host: IMenuNavigationHost, options: IMenuNavigationOptions) {
        this.host = host
        this.options = options
        host.addController(this)
    }

    public hostDisconnected(): void {
        this.clearTypeaheadTimer()
    }

    public activateNextItem(): void {
        const target = this.activateRelativeItem(1)
        if (target) {
            target.focus()
            this.updateTabIndices()
        }
    }

    public activatePreviousItem(): void {
        const target = this.activateRelativeItem(-1)
        if (target) {
            target.focus()
            this.updateTabIndices()
        }
    }

    public readonly handleFocusIn = (): void => {
        this.updateTabIndices()
    }

    public readonly handleRequestActivation = (event: Event): void => {
        const item = (event as CustomEvent<IMDCMenuItemRequestActivationDetail>).detail?.item as unknown as MenuRovingChild | undefined
        if (!item || !this.options.getItems().includes(item)) {
            return
        }
        // Promote the activating item (or submenu trigger) to the roving tabindex slot.
        item.focus()
        this.updateTabIndices()
    }

    public handleKeydown(event: KeyboardEvent): void {
        const items = this.options.getItems()
        if (items.length === 0) {
            return
        }
        const target = event.target as MenuRovingChild | null
        const anchor = this.options.getAnchorElement()
        const isFromTrigger = target !== null && anchor !== null &&
            (target === (anchor as unknown) || (typeof anchor.contains === 'function' && anchor.contains(target as unknown as Node)))
        if (target === null || (!items.includes(target) && !(this.host.open && isFromTrigger))) {
            return
        }

        const isUp = event.key === 'ArrowUp'
        const isDown = event.key === 'ArrowDown'
        const isLeft = event.key === 'ArrowLeft'
        const isRight = event.key === 'ArrowRight'
        const isHome = event.key === 'Home'
        const isEnd = event.key === 'End'
        const isPrintable = event.key.length === 1 &&
            !event.ctrlKey && !event.metaKey && !event.altKey &&
            event.key !== ' '
        if (!isUp && !isDown && !isLeft && !isRight && !isHome && !isEnd && !isPrintable) {
            return
        }
        event.preventDefault()

        if (isPrintable) {
            this.handleTypeahead(event.key)
            return
        }

        const isRtl = this.options.isRtlContext()
        let nextItem: MenuRovingChild | undefined
        if (isHome || isEnd) {
            nextItem = this.findNextFocusableItem(
                isHome ? 0 : items.length - 1,
                isHome ? 1 : -1,
            )
        } else {
            let delta: 1 | -1 = 1
            if (isUp) {
                delta = -1
            } else if (isDown) {
                delta = 1
            } else if (isLeft) {
                // ArrowLeft moves backwards in LTR, forwards in RTL.
                delta = isRtl ? 1 : -1
            } else {
                // ArrowRight moves forwards in LTR, backwards in RTL.
                delta = isRtl ? -1 : 1
            }
            nextItem = this.activateRelativeItem(delta)
        }

        if (nextItem) {
            nextItem.focus()
            this.updateTabIndices()
        }
    }

    public handleTypeahead(char: string): void {
        const next = `${this.typeaheadBuffer}${char.toLowerCase()}`
        let match = this.findTypeaheadMatch(next)
        let buffer = next
        if (!match && next.length > 1) {
            buffer = char.toLowerCase()
            match = this.findTypeaheadMatch(buffer)
        }
        this.typeaheadBuffer = buffer
        this.clearTypeaheadTimer()
        if (typeof setTimeout === 'function') {
            const timer = setTimeout(() => {
                this.typeaheadBuffer = ''
                this.typeaheadTimer = null
            }, TypeaheadResetMs)
            const withUnref = timer as unknown as { unref?: () => void }
            if (typeof withUnref.unref === 'function') {
                withUnref.unref()
            }
            this.typeaheadTimer = timer
        }
        if (match) {
            match.focus()
            this.updateTabIndices()
        }
    }

    public updateTabIndices(): void {
        const items = this.options.getItems()
        if (items.length === 0) {
            return
        }

        const focusedItem = items.find((item) => this.isItemFocused(item))
        const focusedIsFocusable = focusedItem !== undefined && this.isRovingFocusable(focusedItem)
        const firstFocusable = items.find((item) => this.isRovingFocusable(item))
        const itemToFocus = focusedIsFocusable ? focusedItem : firstFocusable

        for (const item of items) {
            this.setRovingTabIndex(item, item === itemToFocus ? 0 : -1)
        }
    }

    private findTypeaheadMatch(prefix: string): MenuRovingChild | undefined {
        return this.options.getItems().find((item) =>
            this.isRovingFocusable(item) && this.getItemLabel(item).startsWith(prefix),
        )
    }

    private getItemLabel(item: MenuRovingChild): string {
        const labelProp = (item as { label?: unknown }).label
        const raw = typeof labelProp === 'string' && labelProp.length > 0
            ? labelProp
            : (typeof item.textContent === 'string' ? item.textContent : '')
        return raw.trim().toLowerCase()
    }

    private clearTypeaheadTimer(): void {
        if (this.typeaheadTimer !== null) {
            clearTimeout(this.typeaheadTimer)
            this.typeaheadTimer = null
        }
    }

    /** Walk from the focused item (or an edge when none is focused) by `delta`. */
    private activateRelativeItem(delta: 1 | -1): MenuRovingChild | undefined {
        const items = this.options.getItems()
        if (items.length === 0) {
            return undefined
        }
        const focusedIndex = items.findIndex((item) => this.isItemFocused(item))
        const startIndex = focusedIndex === -1
            ? (delta > 0 ? 0 : items.length - 1)
            : focusedIndex + delta
        return this.findNextFocusableItem(startIndex, delta > 0 ? 1 : -1)
    }

    /** Walk from `startIndex` in `step` direction (wrapping) for a focusable item. */
    private findNextFocusableItem(startIndex: number, step: 1 | -1): MenuRovingChild | undefined {
        const items = this.options.getItems()
        for (let i = 0; i < items.length; i++) {
            let index = startIndex + i * step
            index = ((index % items.length) + items.length) % items.length
            const item = items[index]
            if (this.isRovingFocusable(item)) {
                return item
            }
        }
        return undefined
    }

    private isItemFocused(item: MenuRovingChild): boolean {
        const el = item as unknown as HTMLElement
        if (el.isConnected === false) return false
        return (typeof el.matches === 'function' && el.matches(':focus-within'))
            || (el.isConnected === true && el === el.ownerDocument?.activeElement)
    }

    /**
     * True when the child can take roving focus: menu-items via
     * `isInteractive` / `isDisabled`, submenu triggers via `disabled`
     * (missing `isInteractive` defaults to true). Duck-typed so the
     * container never imports the submenu files.
     */
    private isRovingFocusable(item: MenuRovingChild): boolean {
        const interactive = item.isInteractive ?? true
        const disabled = item.isDisabled ?? item.disabled ?? false
        return interactive && !disabled
    }

    /**
     * Assigns the roving tab-stop when the child exposes `listTabIndex`
     * (menu-item). Submenu triggers without `listTabIndex` keep a single
     * tab-stop via container focus discipline: the container moves focus
     * with `focus()` to exactly one member, so no extra tab-stop is added
     * here (documented choice for F1).
     */
    private setRovingTabIndex(item: MenuRovingChild, value: 0 | -1): void {
        if ('listTabIndex' in item) {
            item.listTabIndex = value
        }
    }
}
