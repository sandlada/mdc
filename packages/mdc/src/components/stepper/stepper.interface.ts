/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { LitElement } from 'lit'

/** Step flow orientation. */
export const StepperOrientation = {
    Horizontal: 'horizontal',
    Vertical: 'vertical',
} as const
export type StepperOrientation = (typeof StepperOrientation)[keyof typeof StepperOrientation]

/** Detail of `step-change`. */
export interface IMDCStepperStepChangeDetail {
    activeStepIndex: number
    previousActiveStepIndex: number
}

/** Input attributes for `mdc-stepper`. */
export interface IMDCStepperAttributes {
    /** Step flow orientation. */
    orientation: StepperOrientation
    /** Blocks skipping incomplete required steps. */
    linear: boolean
    /** Zero-based active step index. */
    activeStepIndex: number
}

/** Events dispatched by `mdc-stepper`. */
export interface IMDCStepperEvents {
    'step-change': CustomEvent<IMDCStepperStepChangeDetail>
}

/** Stepper component contract. */
export interface IMDCStepper extends LitElement, IMDCStepperAttributes {
    /** Number of declarative `<mdc-step>` children. */
    readonly stepCount: number

    /**
     * Requests activation of a step. Returns `false` when the step is disabled
     * or blocked by linear navigation.
     */
    setActiveStepIndex(index: number): boolean
}

/** Input attributes for `mdc-step`. */
export interface IMDCStepAttributes {
    /** Step label shown in the header. */
    label: string
    /** Marks the step as completed. */
    completed: boolean
    /** Marks the step as invalid / failed. */
    error: boolean
    /** Marks the step as optional; linear navigation may skip it. */
    optional: boolean
    /** Disables the step header. */
    disabled: boolean
}

/** Declarative step definition element. */
export interface IMDCStep extends LitElement, IMDCStepAttributes {}
