/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Validator, type IValidityAndMessage } from '../../../utils/behaviors/validators/validator'

export interface IRatingState {
    readonly value: number
    readonly required: boolean
    readonly max: number
}

/**
 * Validates required and range state for a rating.
 */
export class RatingValidator extends Validator<IRatingState> {
    protected override computeValidity(state: IRatingState): IValidityAndMessage {
        if (state.required && state.value <= 0) {
            return {
                validity: { valueMissing: true },
                validationMessage: 'Please select a rating.',
            }
        }
        if (state.value < 0) {
            return {
                validity: { rangeUnderflow: true },
                validationMessage: 'Rating cannot be negative.',
            }
        }
        if (state.value > state.max) {
            return {
                validity: { rangeOverflow: true },
                validationMessage: `Rating cannot be greater than ${state.max}.`,
            }
        }
        return { validity: {}, validationMessage: '' }
    }

    protected override equals(prev: IRatingState, next: IRatingState): boolean {
        return prev.value === next.value &&
            prev.required === next.required &&
            prev.max === next.max
    }

    protected override copy(state: IRatingState): IRatingState {
        return { ...state }
    }
}
