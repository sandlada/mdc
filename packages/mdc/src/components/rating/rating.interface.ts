/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { LitElement } from 'lit'
import type { IMixinDisabledCursorAttributes, IMixinSoftDisabledAttributes } from '../../utils/behaviors'

/** Input attributes for `mdc-rating`. */
export interface IMDCRatingAttributes {
    /** Current rating value from `0` to `max`. */
    value: number
    /** Maximum rating value. */
    max: number
    /** Allows half-star values. */
    allowHalf: boolean
    /** Clicking the current value resets it to `0`. */
    clearable: boolean
    /** Whether the rating is read-only but still focusable and announced. */
    readOnly: boolean
    /** Whether a non-zero rating is required. */
    required: boolean
    /** Optional visible label. */
    label: string
    /** Explicit `aria-valuetext` override. */
    valueText: string
    /** BCP-47 locale override. */
    locale: string
}

/** Events dispatched by `mdc-rating`. */
export interface IMDCRatingEvents {
    'input': Event
    'change': Event
}

/** Rating component contract. */
export interface IMDCRating
    extends LitElement,
        IMDCRatingAttributes,
        IMixinSoftDisabledAttributes,
        IMixinDisabledCursorAttributes {
    /** Focuses the slider control. */
    focus(options?: FocusOptions): void

    /** Blurs the slider control. */
    blur(): void

    /** Resets to the initial `value` attribute. */
    reset(): void
}
