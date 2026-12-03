/**
 * @license
 * Copyright 2023 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { LitElement } from 'lit'
import { defineMixin, type MixinBase, type MixinReturn } from '../compose-mixin'

/**
 * A unique symbol used for protected access to an instance's
 * `ElementInternals`.
 *
 * @example
 * ```ts
 * class MyElement extends mixinElementInternals(LitElement) {
 *   constructor() {
 *     super();
 *     this[internals].role = 'button';
 *   }
 * }
 * ```
 */
export const Internals = Symbol('internals')

/**
 * An instance with an `internals` symbol property for the component's
 * `ElementInternals`.
 *
 * Use this when protected access is needed for an instance's `ElementInternals`
 * from other files. A unique symbol is used to access the internals.
 */
export interface WithElementInternals {
    /**
     * An instance's `ElementInternals`.
     */
    [Internals]: ElementInternals
}

// Private symbols
const PrivateInternals = Symbol('privateInternals')

/**
 * Mixes in an attached `ElementInternals` instance.
 *
 * This mixin is only needed when other shared code needs access to a
 * component's `ElementInternals`, such as form-associated mixins.
 *
 * @param base The class to mix functionality into.
 * @return The provided class with `WithElementInternals` mixed in.
 */
export const mixinElementInternals = defineMixin<LitElement, WithElementInternals>(
    'ElementInternals',
    <T extends MixinBase<LitElement>>(
        base: T,
    ): MixinReturn<T, WithElementInternals> => {
        abstract class WithElementInternalsElement
            extends base
            implements WithElementInternals {
            get [Internals]() {
                // Create internals in getter so that it can be used in methods called on
                // construction in `ReactiveElement`, such as `requestUpdate()`.
                if (!this[PrivateInternals]) {
                    // Cast needed for closure
                    this[PrivateInternals] = (this as HTMLElement).attachInternals()
                }

                return this[PrivateInternals]
            }

            [PrivateInternals]?: ElementInternals
        }

        return WithElementInternalsElement
    },
)
