/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { customElement } from 'lit/decorators.js'
import { BasePopupController } from './internal/base-popup-controller'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-popup-controller': MDCPopupController
    }
}

@customElement('mdc-popup-controller')
export class MDCPopupController extends BasePopupController {}
