/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Material Design 3 number field with stepper buttons and locale formatting.
 *
 * @version
 * Material Design 3
 */
import { customElement } from 'lit/decorators.js'
import { DisabledCursorStyles } from '../../utils/behaviors'
import { BaseNumberField } from './internal/base-number-field'
import { NumberFieldStyles } from './number-field.style'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-number-field': MDCNumberField
    }
}

@customElement('mdc-number-field')
export class MDCNumberField extends BaseNumberField {
    public static override styles = [...NumberFieldStyles, DisabledCursorStyles]
}
