/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { LitElement } from 'lit'
import type { IMixinDisabledCursorAttributes, IMixinSoftDisabledAttributes } from '../../utils/behaviors'

/** Snapshot of a single OTP character slot. */
export interface IOtpSlotState {
    /** Zero-based slot index (`0 .. length - 1`). */
    readonly index: number
    /** Raw character at this slot (`''` when empty). */
    readonly char: string
    /** Character to display (equals `maskChar` when `masked` and non-empty). */
    readonly displayChar: string
    /** Whether this slot holds a character. */
    readonly isFilled: boolean
    /** Whether this slot currently owns the caret or active focus target. */
    readonly isActive: boolean
    /** Whether this slot should render a blinking fake caret. */
    readonly hasFakeCaret: boolean
    /** Whether this slot is inside a multi-character text selection range. */
    readonly isSelected: boolean
}

/** Detail payload for the `otp-state-change` event. */
export interface IMDCOtpInputStateDetail {
    readonly value: string
    readonly isComplete: boolean
    readonly isFocused: boolean
    readonly isInvalid: boolean
    readonly activeIndex: number
    readonly selectionStart: number
    readonly selectionEnd: number
    readonly slots: readonly IOtpSlotState[]
}

/** Detail payload for the `complete` event. */
export interface IMDCOtpInputCompleteDetail {
    readonly value: string
}

/** Input attributes for headless `mdc-otp-input`. */
export interface IMDCOtpInputAttributes {
    /** Current OTP value. Partial values are allowed while typing. */
    value: string
    /** Number of OTP characters. */
    length: number
    /** Whether only digits are accepted when `pattern` is not set. */
    numeric: boolean
    /** Optional single-character regex pattern (e.g. `'[0-9A-Fa-f]'`). */
    pattern: string
    /** Native `inputmode` override. Defaults to `'numeric'` when `numeric` is true, else `'text'`. */
    inputMode: string
    /** Whether slot contents are masked. */
    masked: boolean
    /** Character used when `masked` is true. Defaults to `'•'`. */
    maskChar: string
    /** Manual invalid state override. */
    error: boolean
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
    'complete': CustomEvent<IMDCOtpInputCompleteDetail>
    'otp-state-change': CustomEvent<IMDCOtpInputStateDetail>
}

/** Headless OTP input component contract. */
export interface IMDCOtpInput
    extends LitElement,
        IMDCOtpInputAttributes,
        IMixinSoftDisabledAttributes,
        IMixinDisabledCursorAttributes {
    /** Whether `value` has exactly `length` characters. */
    readonly isComplete: boolean

    /** Zero-based index of the active slot (`-1` when unfocused). */
    readonly activeIndex: number

    /** Immutable per-slot state snapshot for declarative or JS rendering. */
    readonly slots: readonly IOtpSlotState[]

    /** Focuses the single native OTP input. */
    focus(options?: FocusOptions): void

    /** Blurs the single native OTP input. */
    blur(): void

    /** Selects the entire OTP value in the native input. */
    select(): void

    /** Resets to the initial `value` attribute. */
    reset(): void
}
