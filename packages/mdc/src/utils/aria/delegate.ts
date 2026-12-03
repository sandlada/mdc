/**
 * @license
 * Copyright 2023 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { LitElement, ReactiveElement, isServer } from 'lit'
import { defineMixin, type MixinBase, type MixinReturn } from '../compose-mixin'
import {
    AriaMetadataByAttribute,
    AriaMetadataByProperty,
    isAriaAttribute,
    type AriaMixinStrict,
} from './aria'

// Private symbols
const PrivateIgnoreAttributeChangesFor = Symbol(
    'privateIgnoreAttributeChangesFor',
)

/**
 * Mixes in aria delegation for elements that delegate focus and aria to inner
 * shadow root elements.
 *
 * This mixin fixes invalid aria announcements with shadow roots, caused by
 * duplicate aria attributes on both the host and the inner shadow root element.
 *
 * Note: this mixin **does not yet support** ID reference attributes, such as
 * `aria-labelledby` or `aria-controls`.
 *
 * @example
 * ```ts
 * class MyButton extends mixinDelegatesAria(LitElement) {
 *   static shadowRootOptions = {mode: 'open', delegatesFocus: true};
 *
 *   render() {
 *     return html`
 *       <button aria-label=${this.ariaLabel || nothing}>
 *         <slot></slot>
 *       </button>
 *     `;
 *   }
 * }
 * ```
 * ```html
 * <my-button aria-label="Plus one">+1</my-button>
 * ```
 *
 * @param base The class to mix functionality into.
 * @return The provided class with aria delegation mixed in.
 */
export const mixinDelegatesAria = defineMixin<LitElement, AriaMixinStrict>(
    'DelegatesAria',
    <T extends MixinBase<LitElement>>(
        base: T,
    ): MixinReturn<T, AriaMixinStrict> => {
        if (isServer) {
            // Don't shift attributes when running with lit-ssr. The SSR renderer
            // implements a subset of DOM APIs, including the methods this mixin
            // overrides, causing errors. We don't need to shift on the server anyway
            // since elements will shift attributes immediately once they hydrate.
            return base as unknown as MixinReturn<T, AriaMixinStrict>
        }

        abstract class WithDelegatesAriaElement extends base {
            [PrivateIgnoreAttributeChangesFor] = new Set<string>()

            override attributeChangedCallback(
                name: string,
                oldValue: string | null,
                newValue: string | null,
            ) {
                const meta = isAriaAttribute(name)
                    ? AriaMetadataByAttribute.get(name)
                    : undefined
                if (!meta) {
                    super.attributeChangedCallback(name, oldValue, newValue)
                    return
                }

                if (this[PrivateIgnoreAttributeChangesFor].has(name)) {
                    return
                }

                // Don't trigger another `attributeChangedCallback` once we remove the
                // aria attribute from the host. We check the explicit name of the
                // attribute to ignore since `attributeChangedCallback` can be called
                // multiple times out of an expected order when hydrating an element with
                // multiple attributes.
                this[PrivateIgnoreAttributeChangesFor].add(name)
                this.removeAttribute(name)
                this[PrivateIgnoreAttributeChangesFor].delete(name)

                if (newValue === null) {
                    delete this.dataset[meta.dataProperty]
                } else {
                    this.dataset[meta.dataProperty] = newValue
                }

                this.requestUpdate(meta.property, oldValue)
            }

            override hasAttribute(name: string): boolean {
                const meta = isAriaAttribute(name)
                    ? AriaMetadataByAttribute.get(name)
                    : undefined
                if (meta) {
                    return super.hasAttribute(meta.dataAttribute)
                }

                return super.hasAttribute(name)
            }

            override getAttribute(name: string): string | null {
                const meta = isAriaAttribute(name)
                    ? AriaMetadataByAttribute.get(name)
                    : undefined
                if (meta) {
                    return super.getAttribute(meta.dataAttribute)
                }

                return super.getAttribute(name)
            }

            override removeAttribute(name: string): void {
                const meta = isAriaAttribute(name)
                    ? AriaMetadataByAttribute.get(name)
                    : undefined
                const prevValue =
                    meta && !this[PrivateIgnoreAttributeChangesFor].has(name)
                        ? super.getAttribute(meta.dataAttribute)
                        : null
                super.removeAttribute(name)
                if (meta) {
                    super.removeAttribute(meta.dataAttribute)
                    // Since `aria-*` attributes are already removed, we need to request
                    // an update because `attributeChangedCallback` will not be called.
                    if (!this[PrivateIgnoreAttributeChangesFor].has(name)) {
                        this.requestUpdate(meta.property, prevValue)
                    }
                }
            }
        }

        setupDelegatesAriaProperties(
            WithDelegatesAriaElement as unknown as typeof ReactiveElement,
        )

        return WithDelegatesAriaElement as unknown as MixinReturn<
            T,
            AriaMixinStrict
        >
    },
)

/**
 * Overrides the constructor's native `ARIAMixin` properties to ensure that
 * aria properties reflect the values that were shifted to a data attribute.
 *
 * @param ctor The `ReactiveElement` constructor to patch.
 */
function setupDelegatesAriaProperties(ctor: typeof ReactiveElement) {
    for (const {
        property,
        attribute,
        dataAttribute,
        dataProperty,
    } of AriaMetadataByProperty.values()) {
        // Call `ReactiveElement.createProperty()` so that the `aria-*` and `data-*`
        // attributes are added to the `static observedAttributes` array. This
        // triggers `attributeChangedCallback` for the delegates aria mixin to
        // handle.
        ctor.createProperty(property, {
            attribute,
            noAccessor: true,
        })
        ctor.createProperty(Symbol(dataAttribute), {
            attribute: dataAttribute,
            noAccessor: true,
        })

        // Re-define the `ARIAMixin` properties to handle data attribute shifting.
        // It is safe to use `Object.defineProperty` here because the properties
        // are native and not renamed.
        // tslint:disable-next-line:ban-unsafe-reflection
        Object.defineProperty(ctor.prototype, property, {
            configurable: true,
            enumerable: true,
            get(this: ReactiveElement): string | null {
                return this.dataset[dataProperty] ?? null
            },
            set(this: ReactiveElement, value: string | null): void {
                const prevValue = this.dataset[dataProperty] ?? null
                if (value === prevValue) {
                    return
                }

                if (value === null) {
                    delete this.dataset[dataProperty]
                } else {
                    this.dataset[dataProperty] = value
                }

                this.requestUpdate(property, prevValue)
            },
        })
    }
}
