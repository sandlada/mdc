/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Validator, type IValidityAndMessage } from '../../../utils/behaviors/validators/validator'
import { countDecimalPlaces, parseNumberValue } from './number-field-utils'

export interface INumberFieldState {
    readonly value: string
    readonly required: boolean
    readonly min: number | null
    readonly max: number | null
    readonly step: number
    readonly precision: number
    readonly locale: string
}

const StepEpsilon = 1e-9

/**
 * Validates required, numeric syntax, range, step, and precision constraints
 * without relying on a rendered native control.
 */
export class NumberFieldValidator extends Validator<INumberFieldState> {
    protected override computeValidity(state: INumberFieldState): IValidityAndMessage {
        const raw = state.value.trim()
        if (raw.length === 0) {
            return state.required
                ? {
                    validity: { valueMissing: true },
                    validationMessage: 'Please fill out this field.',
                }
                : { validity: {}, validationMessage: '' }
        }

        const value = parseNumberValue(state.locale)(raw)
        if (value === null) {
            return {
                validity: { badInput: true },
                validationMessage: 'Please enter a number.',
            }
        }

        if (state.min !== null && value < state.min) {
            return {
                validity: { rangeUnderflow: true },
                validationMessage: `Value must be greater than or equal to ${state.min}.`,
            }
        }
        if (state.max !== null && value > state.max) {
            return {
                validity: { rangeOverflow: true },
                validationMessage: `Value must be less than or equal to ${state.max}.`,
            }
        }

        const safeMin = state.min ?? 0
        const offset = Math.abs((value - safeMin) % state.step)
        const stepMatches = offset <= StepEpsilon ||
            Math.abs(state.step - offset) <= StepEpsilon
        if (!stepMatches) {
            return {
                validity: { stepMismatch: true },
                validationMessage: 'Please enter a valid value.',
            }
        }

        if (countDecimalPlaces(value) > state.precision) {
            return {
                validity: { customError: true },
                validationMessage: `Value cannot have more than ${state.precision} decimal places.`,
            }
        }

        return { validity: {}, validationMessage: '' }
    }

    protected override equals(prev: INumberFieldState, next: INumberFieldState): boolean {
        return prev.value === next.value &&
            prev.required === next.required &&
            prev.min === next.min &&
            prev.max === next.max &&
            prev.step === next.step &&
            prev.precision === next.precision &&
            prev.locale === next.locale
    }

    protected override copy(state: INumberFieldState): INumberFieldState {
        return { ...state }
    }
}
