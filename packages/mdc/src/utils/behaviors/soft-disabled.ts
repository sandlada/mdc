/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { type LitElement, type PropertyValues } from 'lit'
import { property } from 'lit/decorators.js'
import type { MixinBase, MixinReturn } from './mixin'

export interface IMixinSoftDisabledAttributes {
    /**
     * Whether the component is soft-disabled: visually disabled, focusable,
     * and announced as `aria-disabled="true"`, while suppressing activation.
     */
    softDisabled: boolean
}

export interface IMixinSoftDisabled extends IMixinSoftDisabledAttributes {
    readonly isDisabledOrSoftDisabled: boolean
}

export function mixinSoftDisabled<T extends MixinBase<LitElement>>(
    base: T,
): MixinReturn<T, IMixinSoftDisabled> {
    abstract class WithSoftDisabled extends base implements IMixinSoftDisabled {
        @property({ type: Boolean, reflect: true, attribute: 'soft-disabled' })
        public softDisabled: boolean = false

        private _softDisabledGuardAttached = false
        private _softDisabledShadowGuardAttached = false

        private readonly _onSoftDisabledClick = (event: Event): void => {
            if (this.isDisabledOrSoftDisabled) {
                event.preventDefault()
                event.stopPropagation()
                event.stopImmediatePropagation()
            }
        }

        public override connectedCallback(): void {
            super.connectedCallback()
            if (this._softDisabledGuardAttached) {
                return
            }
            this._softDisabledGuardAttached = true
            this.addEventListener('click', this._onSoftDisabledClick, { capture: true })
            this.addEventListener('click', this._onSoftDisabledClick)
        }

        protected override firstUpdated(changedProperties: PropertyValues): void {
            super.firstUpdated(changedProperties)
            if (!this._softDisabledShadowGuardAttached && this.shadowRoot) {
                this._softDisabledShadowGuardAttached = true
                this.shadowRoot.addEventListener('click', this._onSoftDisabledClick, { capture: true })
                this.shadowRoot.addEventListener('click', this._onSoftDisabledClick)
            }
        }

        public get isDisabledOrSoftDisabled(): boolean {
            const disabled = (this as { disabled?: boolean }).disabled
            return Boolean(disabled || this.softDisabled)
        }
    }

    return WithSoftDisabled
}
