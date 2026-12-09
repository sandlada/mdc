/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

export const MenuDefaultFocus = {
    FirstItem: 'first-item',
    LastItem: 'last-item',
    None: 'none',
    Root: 'root',
} as const
export type MenuDefaultFocus = (typeof MenuDefaultFocus)[keyof typeof MenuDefaultFocus]

export const MenuNavigationDirections = {
    Next: 'next',
    Previous: 'previous',
    First: 'first',
    Last: 'last',
} as const
export type MenuNavigationDirections = (typeof MenuNavigationDirections)[keyof typeof MenuNavigationDirections]

export const MenuTypeaheadStrategies = {
    FromStart: 'from-start',
    FromCurrent: 'from-current',
} as const
export type MenuTypeaheadStrategies = (typeof MenuTypeaheadStrategies)[keyof typeof MenuTypeaheadStrategies]

export const MenuSubmenuKeyActions = {
    Open: 'open',
    Close: 'close',
} as const
export type MenuSubmenuKeyActions = (typeof MenuSubmenuKeyActions)[keyof typeof MenuSubmenuKeyActions]

/**
 * Minimal structural item shape shared across Menu, LegacyMenu, and ContextMenu.
 */
export interface IMenuRovingItem {
    readonly isInteractive?: boolean
    readonly isDisabled?: boolean
    readonly disabled?: boolean
    listTabIndex?: number
    focus?(): void
}

/**
 * Collaborator contract for typeahead matching within `MenuKeyboardController`.
 */
export interface IMenuTypeaheadCollaborator<TItem = unknown> {
    handleCharacter(char: string): TItem | undefined
    reset(): void
}

/**
 * Minimal structural submenu contract coordinated by `MenuSubmenuGroupController`.
 */
export interface IMenuSubmenuHandle {
    readonly open: boolean
    show?(): Promise<void>
    hide(): Promise<void>
    reposition?(): Promise<void>
    updatePosition?(): Promise<void>
    contains?(other: unknown): boolean
    matches?(selector: string): boolean
    readonly shadowRoot?: ShadowRoot | null
}

/**
 * Structural radio item contract used by `deselectSiblingMenuRadios`.
 */
export interface IMenuRadioItem {
    readonly radio?: boolean
    selected: boolean
    readonly name?: string
    getAttribute?(name: string): string | null
    closest?(selector: string): IMenuRadioScope | null
}

/**
 * Structural radio scope container contract used by `deselectSiblingMenuRadios`.
 */
export interface IMenuRadioScope {
    querySelectorAll?(selector: string): Iterable<IMenuRadioItem> | ArrayLike<IMenuRadioItem>
}

export interface ISubmenuKeyState {
    readonly open: boolean
    readonly disabled: boolean
    readonly isRtl: boolean
    readonly allowSpace?: boolean
}

export interface IMenuArrowDirectionOptions {
    readonly isRtl?: boolean
    readonly allowHorizontal?: boolean
}

export interface IFindMenuTypeaheadOptions<TItem> {
    readonly strategy?: MenuTypeaheadStrategies
    readonly currentIndex?: number
    readonly isFocusable: (item: TItem) => boolean
    readonly getLabel: (item: TItem) => string
}

export interface IMenuStaggerTiming {
    readonly enterSpanMs?: number
    readonly exitLeadMs?: number
    readonly exitSpanMs?: number
}

export interface IMenuStaggerDelays {
    readonly openDelayMs: number
    readonly closeDelayMs: number
}

export interface IMenuItemClosePolicyOptions {
    readonly checkable?: boolean
    readonly radio?: boolean
    readonly keepOpen?: boolean
    readonly closeOnSelect?: boolean
}

export interface IDeselectSiblingMenuRadiosOptions<TItem extends IMenuRadioItem = IMenuRadioItem> {
    readonly scopeSelector?: string
    readonly itemSelector?: string
    readonly fallbackScope?: IMenuRadioScope | null
    readonly fallbackItems?: readonly TItem[]
    readonly matchGroupName?: boolean
}
