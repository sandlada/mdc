/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { LitElement } from 'lit'
import type { IMixinDisabledCursorAttributes, IMixinSoftDisabledAttributes } from '../../utils/behaviors'
import type { FieldVariant } from '../field/field.interface'

/** Placement of the increase/decrease stepper buttons. */
export const NumberFieldButtonsAlignment = {
    Start: 'start',
    End: 'end',
} as const
export type NumberFieldButtonsAlignment =
    (typeof NumberFieldButtonsAlignment)[keyof typeof NumberFieldButtonsAlignment]

/** Input attributes for `mdc-number-field`. */
export interface IMDCNumberFieldAttributes {
    /** Field chrome variant (`filled` | `outlined`). */
    variant: FieldVariant
    /** Raw unformatted numeric value (`''` when empty). */
    value: string
    /** Floating field label. */
    label: string
    /** Temporary input hint. */
    placeholder: string
    /** Persistent helper text below the field. */
    supportingText: string
    /** Error text shown below the field when invalid. */
    errorText: string
    /** Manual invalid state override. */
    error: boolean
    /** Inline prefix text (e.g. currency symbol). */
    prefixText: string
    /** Inline suffix text (e.g. unit). */
    suffixText: string
    /** Whether the field is required. */
    required: boolean
    /** Whether the field is read-only. */
    readOnly: boolean
    /** Suppresses the required asterisk. */
    noAsterisk: boolean
    /** Minimum numeric value, or `null` when unbounded. */
    min: number | null
    /** Maximum numeric value, or `null` when unbounded. */
    max: number | null
    /** Step interval used by buttons and ArrowUp / ArrowDown. */
    step: number
    /** Maximum allowed fraction digits and formatting precision. */
    precision: number
    /** Whether formatted display uses locale digit grouping. */
    grouping: boolean
    /** Placement of increase/decrease buttons. */
    buttonsAlignment: NumberFieldButtonsAlignment
    /** BCP-47 locale used for parsing and formatting. */
    locale: string
    /** Accessible label override for the increase button. */
    increaseLabel: string
    /** Accessible label override for the decrease button. */
    decreaseLabel: string
}

/** Events dispatched by `mdc-number-field`. */
export interface IMDCNumberFieldEvents {
    'input': Event
    'change': Event
}

/** Number field component contract. */
export interface IMDCNumberField
    extends LitElement,
        IMDCNumberFieldAttributes,
        IMixinSoftDisabledAttributes,
        IMixinDisabledCursorAttributes {
    /** Numeric interpretation of `value`; `NaN` when empty or malformed. */
    readonly valueAsNumber: number

    /** Focuses the native numeric input. */
    focus(options?: FocusOptions): void

    /** Blurs the native numeric input. */
    blur(): void

    /** Increases the value by `n` steps. */
    stepUp(n?: number): void

    /** Decreases the value by `n` steps. */
    stepDown(n?: number): void

    /** Resets to the initial `value` attribute. */
    reset(): void
}
