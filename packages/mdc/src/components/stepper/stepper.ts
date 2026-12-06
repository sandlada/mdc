/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Material Design 3 stepper container.
 *
 * @version
 * Material Design 3
 */
import { customElement } from 'lit/decorators.js'
import { BaseStepper } from './internal/base-stepper'
import { StepperStyles } from './stepper.style'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-stepper': MDCStepper
    }
}

@customElement('mdc-stepper')
export class MDCStepper extends BaseStepper {
    public static override styles = StepperStyles
}
