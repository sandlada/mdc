/**
 * @license
 * Copyright 2025 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { customElement, property } from 'lit/decorators.js'
import { composeMixin } from '../../utils/compose-mixin'
import { mixinFormSubmitter } from '../../utils/form'
import { BaseButton } from './button.base'
import { ButtonStyles } from './button.style'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-button': MDCButton
    }
}

/**
 * The normal Button class does not implement the function of the anchor element.
 * Because you only need to wrap the Button component with <a></a>.
 *
 * @see
 * Note:
 * Please set the tabindex of the a element that wraps the button component to -1.
 * ```html
 * <a tabindex="-1" href="#a">
 *      <mdc-button shape="square">
 *          Link Button
 *     </mdc-button>
 * </a>
 * ```
 *
 * @version
 * Material Design 3 - Expressive
 *
 * @link
 * https://m3.material.io/components/buttons/overview
 * https://www.figma.com/design/4GM7ohCF2Qtjzs7Fra6jlp/Material-3-Design-Kit--Community-?node-id=57994-2227&t=kLfic7eA8vKtkiiO-0
 */
@customElement('mdc-button')
export class MDCButton extends composeMixin(mixinFormSubmitter)(BaseButton) {

    static override styles = ButtonStyles
    static override shadowRootOptions: ShadowRootInit = {
        mode: 'open',
        delegatesFocus: true,
    }

    @property({ type: String, reflect: false, })
    public variant: 'filled' | 'filled-tonal' | 'elevated' | 'outlined' | 'text' = 'filled'

}
