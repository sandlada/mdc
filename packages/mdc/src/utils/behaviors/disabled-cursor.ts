/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css, type LitElement } from 'lit'
import { property } from 'lit/decorators.js'
import { defineMixin, type MixinBase, type MixinReturn } from '../compose-mixin'

export interface IMixinDisabledCursorAttributes {
    /**
     * Whether hovering over the component displays a `not-allowed` cursor.
     * This only affects the pointer cursor and does not disable the component.
     */
    disabledCursor: boolean
}

/**
 * Shared host styles for `disabled-cursor`.
 * Intentionally unlayered so it overrides component `@layer` `:host` cursor rules.
 */
export const DisabledCursorStyles = css`
    :host([disabled-cursor]) {
        cursor: not-allowed;
    }

    :host([disabled][disabled-cursor]) {
        pointer-events: auto;
        cursor: not-allowed;
    }
`

export const mixinDisabledCursor = defineMixin<LitElement, IMixinDisabledCursorAttributes>(
    'DisabledCursor',
    <T extends MixinBase<LitElement>>(
        base: T,
    ): MixinReturn<T, IMixinDisabledCursorAttributes> => {
        abstract class WithDisabledCursor extends base implements IMixinDisabledCursorAttributes {
            @property({ type: Boolean, reflect: true, attribute: 'disabled-cursor' })
            public disabledCursor: boolean = false
        }

        return WithDisabledCursor
    },
)
