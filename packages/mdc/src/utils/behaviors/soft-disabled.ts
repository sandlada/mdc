/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { type LitElement, type PropertyValues } from 'lit'
import { property } from 'lit/decorators.js'
import { defineMixin, type MixinBase, type MixinReturn } from '../compose-mixin'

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

export const mixinSoftDisabled = defineMixin<
    LitElement & { disabled?: boolean },
    IMixinSoftDisabled
>(
    'SoftDisabled',
    <T extends MixinBase<LitElement & { disabled?: boolean }>>(
        base: T,
    ): MixinReturn<T, IMixinSoftDisabled> => {
        abstract class WithSoftDisabled extends base implements IMixinSoftDisabled {
            @property({ type: Boolean, reflect: true, attribute: 'soft-disabled' })
            public softDisabled: boolean = false

            private _abortController?: AbortController
            private _shadowListenersAttached = false

            private readonly _onSoftDisabledClick = (event: Event): void => {
                if (this.isDisabledOrSoftDisabled) {
                    event.preventDefault()
                    event.stopPropagation()
                    event.stopImmediatePropagation()
                }
            }

            private _attachShadowClickListeners(signal: AbortSignal): void {
                if (this._shadowListenersAttached || !this.shadowRoot) {
                    return
                }
                this._shadowListenersAttached = true
                this.shadowRoot.addEventListener('click', this._onSoftDisabledClick, { capture: true, signal })
                this.shadowRoot.addEventListener('click', this._onSoftDisabledClick, { signal })
            }

            public override connectedCallback(): void {
                super.connectedCallback()
                this._abortController?.abort()
                this._shadowListenersAttached = false
                this._abortController = new AbortController()
                const { signal } = this._abortController
                this.addEventListener('click', this._onSoftDisabledClick, { capture: true, signal })
                this.addEventListener('click', this._onSoftDisabledClick, { signal })
                this._attachShadowClickListeners(signal)
            }

            protected override firstUpdated(changedProperties: PropertyValues): void {
                super.firstUpdated(changedProperties)
                if (this._abortController && !this._abortController.signal.aborted) {
                    this._attachShadowClickListeners(this._abortController.signal)
                }
            }

            public override disconnectedCallback(): void {
                super.disconnectedCallback()
                this._abortController?.abort()
                this._abortController = undefined
                this._shadowListenersAttached = false
            }

            public get isDisabledOrSoftDisabled(): boolean {
                return Boolean(this.disabled || this.softDisabled)
            }
        }

        return WithSoftDisabled
    },
)
