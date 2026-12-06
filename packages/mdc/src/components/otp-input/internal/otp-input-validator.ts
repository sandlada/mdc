/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Validator, type IValidityAndMessage } from '../../../utils/behaviors/validators/validator'

export interface IOtpInputState {
    readonly value: string
    readonly required: boolean
    readonly length: number
    readonly numeric: boolean
}

/**
 * Validates required state, invalid characters, and OTP completeness.
 */
export class OtpInputValidator extends Validator<IOtpInputState> {
    protected override computeValidity(state: IOtpInputState): IValidityAndMessage {
        const { value, required, length, numeric } = state

        if (value.length === 0) {
            return required
                ? {
                    validity: { valueMissing: true },
                    validationMessage: 'Please fill out this field.',
                }
                : { validity: {}, validationMessage: '' }
        }

        if (numeric && !/^[0-9]+$/.test(value)) {
            return {
                validity: { badInput: true },
                validationMessage: 'Please enter only digits.',
            }
        }

        if (value.length > length) {
            return {
                validity: { tooLong: true },
                validationMessage: `Please enter exactly ${length} characters.`,
            }
        }

        if (value.length < length) {
            return {
                validity: { tooShort: true },
                validationMessage: `Please enter exactly ${length} characters.`,
            }
        }

        return { validity: {}, validationMessage: '' }
    }

    protected override equals(prev: IOtpInputState, next: IOtpInputState): boolean {
        return prev.value === next.value &&
            prev.required === next.required &&
            prev.length === next.length &&
            prev.numeric === next.numeric
    }

    protected override copy(state: IOtpInputState): IOtpInputState {
        return { ...state }
    }
}
