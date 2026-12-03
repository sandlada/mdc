/**
 * @license
 * Copyright 2025 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { customElement } from 'lit/decorators.js'
import { composeMixin } from '../../utils/compose-mixin'
import { mixinFormSubmitter } from '../../utils/form'
import { BaseMDCIconButton } from './base-icon-button'

declare global {
    interface HTMLElementTagNameMap {
        "mdc-icon-button": MDCIconButton
    }
}

/**
 * @alias
 * mdc-icon-button
 *
 * @slot default
 *
 * @version
 * Material Design 3 - Expressive
 *
 * @link
 * https://m3.material.io/components/icon-buttons/specs
 */
@customElement('mdc-icon-button')
export class MDCIconButton extends composeMixin(mixinFormSubmitter)(BaseMDCIconButton) {

    static override shadowRootOptions: ShadowRootInit = {
        mode: 'open',
        delegatesFocus: true,
    }

}
