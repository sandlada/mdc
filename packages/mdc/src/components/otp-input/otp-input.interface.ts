/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { LitElement } from 'lit'
import type { IMixinDisabledCursorAttributes, IMixinSoftDisabledAttributes } from '../../utils/behaviors'
import type { FieldVariant } from '../field/field.interface'

/** Input attributes for `mdc-otp-input`. */
export interface IMDCOtpInputAttributes {
    /** Field chrome variant (`filled` | `outlined`). */
    variant: FieldVariant
    /** Current OTP value. Partial values are allowed while typing. */
    value: string
    /** Accessible label and floating field label. */
    label: string
    /** Helper text below the field. */
    supportingText: string
    /** Error text shown while invalid. */
    errorText: string
    /** Manual invalid state override. */
    error: boolean
    /** Number of OTP characters. */
    length: number
    /** Whether only digits are accepted. */
    numeric: boolean
    /** Whether visual cells mask entered characters. */
    masked: boolean
    /** Adds a visual divider after every N characters (`0` disables dividers). */
    groupSize: number
    /** Whether the control is required. */
    required: boolean
    /** Whether the control is read-only. */
    readOnly: boolean
    /** Autocomplete hint. Defaults to `'one-time-code'`. */
    autocomplete: string
    /** BCP-47 locale override. */
    locale: string
}

/** Events dispatched by `mdc-otp-input`. */
export interface IMDCOtpInputEvents {
    'input': Event
    'change': Event
}

/** OTP input component contract. */
export interface IMDCOtpInput
    extends LitElement,
        IMDCOtpInputAttributes,
        IMixinSoftDisabledAttributes,
        IMixinDisabledCursorAttributes {
    /** Whether `value` has exactly `length` characters. */
    readonly isComplete: boolean

    /** Focuses the single native OTP input. */
    focus(options?: FocusOptions): void

    /** Blurs the single native OTP input. */
    blur(): void

    /** Resets to the initial `value` attribute. */
    reset(): void
}
