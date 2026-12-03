/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { type LitElement } from 'lit'
import { defineMixin, type MixinBase, type MixinReturn } from '../compose-mixin'

export interface IConnectedPromiseResolve {
    isConnectedPromiseResolve: () => void
    isConnectedPromise: Promise<void>
}

export const mixinConnectedPromiseResolve = defineMixin<LitElement, IConnectedPromiseResolve>(
    'ConnectedPromiseResolve',
    <T extends MixinBase<LitElement>>(
        base: T,
    ): MixinReturn<T, IConnectedPromiseResolve> => {
        abstract class ConnectedPromiseResolve extends base implements IConnectedPromiseResolve {
            public isConnectedPromiseResolve!: () => void
            public isConnectedPromise = this.getIsConnectedPromise()

            protected getIsConnectedPromise() {
                return new Promise<void>((resolve) => {
                    this.isConnectedPromiseResolve = resolve
                })
            }

            public override connectedCallback() {
                super.connectedCallback()
                this.isConnectedPromiseResolve()
            }

            public override disconnectedCallback() {
                super.disconnectedCallback()
                this.isConnectedPromise = this.getIsConnectedPromise()
            }
        }

        return ConnectedPromiseResolve
    },
)
