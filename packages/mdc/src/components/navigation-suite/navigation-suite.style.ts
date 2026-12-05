/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css } from 'lit'
import { stringifyTokens } from '../../utils/style'
import { NavigationSuiteDefinition } from './navigation-suite.definition'

const TokenString = stringifyTokens('--mdc-navigation-suite')(NavigationSuiteDefinition)

export const NavigationSuiteStyles = css`
    @layer mdc.navigation-suite.variable {
        :host {
            ${TokenString};
        }
    }

    @layer mdc.navigation-suite.base {
        :host {
            display: block;
        }

        :host([hidden]) {
            display: none;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        :host {
            --mdc-navigation-suite-enabled-transition-duration: 0ms;
        }
    }
`
