/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Adaptive navigation suite. One destination declaration is rendered as the
 * Material 3 bottom bar, rail, or drawer recommended by WindowSizeClass.
 *
 * @example
 * ```html
 * <mdc-navigation-suite
 *   navigation-scope="main"
 *   active-value="/home"
 *   .items="${[
 *     { value: '/home', label: 'Home', icon: 'home' },
 *     { value: '/search', label: 'Search', icon: 'search' },
 *   ]}"
 * ></mdc-navigation-suite>
 * ```
 *
 * @version
 * Material Design 3
 */
import { customElement } from 'lit/decorators.js'
import { BaseNavigationSuite } from './internal/base-navigation-suite'
import { NavigationSuiteStyles } from './navigation-suite.style'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-navigation-suite': MDCNavigationSuite
    }
}

@customElement('mdc-navigation-suite')
export class MDCNavigationSuite extends BaseNavigationSuite {
    public static override styles = NavigationSuiteStyles
}
