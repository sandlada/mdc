/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import type { LitElement } from 'lit'
import type {
    AdaptiveBreakpointSource,
    AdaptiveNavigationSuiteType,
    IWindowAdaptiveInfo,
} from '../../utils/adaptive'
import type { NavigationDrawerVariant } from '../navigation-drawer/navigation-drawer.interface'
import type { NavigationRailVariant } from '../navigation-rail/navigation-rail.interface'

/** Selects automatic adaptive resolution or forces one navigation chrome type. */
export const NavigationSuiteNavigationType = {
    Auto            : 'auto',
    None            : 'none',
    NavigationBar   : 'navigation-bar',
    NavigationRail  : 'navigation-rail',
    NavigationDrawer: 'navigation-drawer',
} as const
export type NavigationSuiteNavigationType =
    (typeof NavigationSuiteNavigationType)[keyof typeof NavigationSuiteNavigationType]

/** A declarative destination projected into every adaptive navigation container. */
export interface IMDCNavigationSuiteItem {
    /** Unique value synchronized through the navigation state store. */
    value: string
    /** Radio-group name. Defaults to `'navigation-suite'` when omitted. */
    name?: string
    /** Visible and accessible destination label. */
    label?: string
    /** Explicit accessible label for icon-only destinations. */
    ariaLabel?: string
    /** Icon name projected to both inactive and active icon slots. */
    icon?: string
    /** Optional numeric or textual badge. */
    badge?: string
    /** Shows a dot badge instead of textual badge content. */
    badgeDot?: boolean
    /** Optional link destination. */
    href?: string
    /** Optional link target. */
    target?: string
    /** Disables this destination. */
    disabled?: boolean
}

/** Detail of `navigation-suite-type-change`. */
export interface IMDCNavigationSuiteTypeChangeDetail {
    navigationType: AdaptiveNavigationSuiteType
    previousNavigationType: AdaptiveNavigationSuiteType | undefined
}

/** Input attributes for `mdc-navigation-suite`. */
export interface IMDCNavigationSuiteAttributes {
    /** Declarative destinations rendered into the active navigation container. */
    items: IMDCNavigationSuiteItem[]
    /** Shared navigation scope used across bar, rail, and drawer. */
    navigationScope: string
    /** Current active destination value (`''` means no active destination). */
    activeValue: string
    /** Forces a navigation type or uses adaptive resolution with `auto`. */
    navigationType: NavigationSuiteNavigationType
    /** Resolved navigation type (read-only state). */
    effectiveNavigationType: AdaptiveNavigationSuiteType
    /** Explicit adaptive snapshot override. */
    adaptiveInfo: IWindowAdaptiveInfo | null
    /** Whether MD3 breakpoints are measured from the viewport or suite container. */
    breakpointSource: AdaptiveBreakpointSource
    /** Rail visual state used when the adaptive type is `navigation-rail`. */
    railVariant: NavigationRailVariant
    /** Drawer visual state used when the adaptive type is `navigation-drawer`. */
    drawerVariant: NavigationDrawerVariant
    /** Drawer headline shown in permanent and standard drawers. */
    headline: string
    /** Skips nested container open/close animations. */
    quick: boolean
}

/** Events emitted by `mdc-navigation-suite`. */
export interface IMDCNavigationSuiteEvents {
    'navigation-suite-type-change': CustomEvent<IMDCNavigationSuiteTypeChangeDetail>
}

/** Navigation suite component contract. */
export interface IMDCNavigationSuite extends LitElement, IMDCNavigationSuiteAttributes {
    /** Activates a destination by value. */
    setActive(value: string): void
}
