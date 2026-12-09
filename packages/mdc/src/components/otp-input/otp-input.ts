/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Headless one-time passcode input container. Preserves a single native input
 * for WebOTP, autofill, paste, and form validation while delegating all visual
 * UI to the default slot.
 *
 * @version
 * Material Design 3
 */
import { customElement } from 'lit/decorators.js'
import { DisabledCursorStyles } from '../../utils/behaviors'
import { BaseOtpInput } from './internal/base-otp-input'
import { OtpInputStyles } from './otp-input.style'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-otp-input': MDCOtpInput
    }
}

@customElement('mdc-otp-input')
export class MDCOtpInput extends BaseOtpInput {
    public static override styles = [...OtpInputStyles, DisabledCursorStyles]
}
