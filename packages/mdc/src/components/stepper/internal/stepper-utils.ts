/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

export interface IStepperStepState {
    readonly completed: boolean
    readonly optional: boolean
    readonly disabled: boolean
}

export interface ICanActivateStepOptions {
    readonly linear: boolean
    readonly activeStepIndex: number
    readonly steps: readonly IStepperStepState[]
}

const assertStepState = (steps: readonly IStepperStepState[]): void => {
    if (!Array.isArray(steps)) {
        throw new Error('Stepper steps must be an array')
    }
}

/**
 * Determines whether a step may be activated. Non-linear steppers allow any
 * enabled step. Linear steppers allow backwards navigation and forward
 * navigation only when every preceding required step is completed. Optional
 * steps are passable even when incomplete.
 */
export const canActivateStep =
    ({ linear, activeStepIndex, steps }: ICanActivateStepOptions) =>
    (nextStepIndex: number): boolean => {
        assertStepState(steps)
        if (!Number.isInteger(nextStepIndex) || nextStepIndex < 0 || nextStepIndex >= steps.length) {
            return false
        }
        if (steps[nextStepIndex].disabled) return false
        if (!linear) return true
        if (nextStepIndex <= activeStepIndex) return true

        return steps.slice(0, nextStepIndex).every((step) => step.completed || step.optional)
    }
