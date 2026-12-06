/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Material Design 3 rating control with whole and half-star precision.
 *
 * @version
 * Material Design 3
 */
import { customElement } from 'lit/decorators.js'
import { DisabledCursorStyles } from '../../utils/behaviors'
import { BaseRating } from './internal/base-rating'
import { RatingStyles } from './rating.style'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-rating': MDCRating
    }
}

@customElement('mdc-rating')
export class MDCRating extends BaseRating {
    public static override styles = [...RatingStyles, DisabledCursorStyles]
}
