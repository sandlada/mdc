/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { ContextConsumer } from '@lit/context'
import {
    isServer,
    type LitElement,
    type PropertyDeclaration,
    type ReactiveController,
    type ReactiveControllerHost,
    type ReactiveElement,
} from 'lit'
import { defineMixin, type MixinBase, type MixinReturn } from '../compose-mixin'
import { GlobalMDCContext, type GlobalMDCContextConfig } from './context-provider'

interface PropertyMeta {
    propName: PropertyKey
    attrName: string | null
    declaration: PropertyDeclaration
    noAccessor: boolean
}

type PropertyTrackState = 'uninitialized' | 'initialized' | 'explicit'

interface PropertyTracker {
    state: PropertyTrackState
    componentDefault: unknown
    hasComponentDefault: boolean
}

const UnsafePropertyKeys = new Set<PropertyKey>(['__proto__', 'constructor', 'prototype', 'toString', 'valueOf'])
const ControllerRegistry = new WeakMap<object, DefaultPropsController>()
const WrappedPrototypes = new WeakMap<object, Set<PropertyKey>>()

const findPropertyOwnerDescriptor = (
    target: object,
    propName: PropertyKey,
): { owner: object; descriptor: PropertyDescriptor } | undefined => {
    const htmlProto = typeof HTMLElement !== 'undefined' ? HTMLElement.prototype : null
    let proto: object | null = Object.getPrototypeOf(target)
    while (proto && proto !== htmlProto && proto !== Object.prototype) {
        const descriptor = Object.getOwnPropertyDescriptor(proto, propName)
        if (descriptor) {
            return { owner: proto, descriptor }
        }
        proto = Object.getPrototypeOf(proto)
    }
    return undefined
}

const convertAttributeValue = (
    rawValue: string | null,
    declaration: PropertyDeclaration,
): unknown => {
    const converter = declaration.converter
    if (converter && typeof converter === 'object' && typeof converter.fromAttribute === 'function') {
        return converter.fromAttribute(rawValue, declaration.type)
    }
    if (typeof converter === 'function') {
        return converter(rawValue, declaration.type)
    }
    if (declaration.type === Boolean) {
        return rawValue !== null
    }
    if (declaration.type === Number) {
        return rawValue === null ? null : Number(rawValue)
    }
    return rawValue
}

const coerceDefaultValue = (
    value: unknown,
    declaration: PropertyDeclaration,
): unknown => {
    if (declaration.type === Boolean && typeof value === 'string') {
        return value !== 'false'
    }
    if (declaration.type === Number && typeof value === 'string' && value.trim() !== '') {
        const parsed = Number(value)
        return Number.isNaN(parsed) ? value : parsed
    }
    return value
}

/**
 * Lit `ReactiveController` that applies per-tag default overrides from
 * `GlobalMDCContext.defaults[tagName]` while enforcing strict precedence:
 * `explicit attribute / JS property > GlobalMDCContext.defaults[tagName] > component default`.
 */
export class DefaultPropsController implements ReactiveController {
    private readonly host: ReactiveControllerHost & HTMLElement
    private readonly consumer: ContextConsumer<typeof GlobalMDCContext, ReactiveControllerHost & HTMLElement>
    private readonly propMap = new Map<PropertyKey, PropertyMeta>()
    private readonly attrToProp = new Map<string, PropertyKey>()
    private readonly trackers = new Map<PropertyKey, PropertyTracker>()
    private readonly appliedDefaults = new Map<PropertyKey, unknown>()

    private initializedOnConnect = false
    private isApplyingDefault = false
    private isReflectingUpdate = false
    private trackersInstalled = false
    private activeSetterProp: PropertyKey | null = null

    constructor(host: ReactiveControllerHost & HTMLElement) {
        this.host = host
        ControllerRegistry.set(host, this)
        this.collectPropertyMetadata()
        this.installPropertyTrackers()
        host.addController(this)

        this.consumer = new ContextConsumer(host, {
            context: GlobalMDCContext,
            subscribe: true,
            callback: () => {
                this.syncDefaults()
            },
        })
    }

    private collectPropertyMetadata(): void {
        const ctor = this.host.constructor as typeof ReactiveElement & { finalize?: () => void }
        ctor.finalize?.()
        const elementProps = ctor.elementProperties
        if (!elementProps) return

        for (const [propName, declaration] of elementProps.entries()) {
            if (typeof propName !== 'string' || UnsafePropertyKeys.has(propName)) {
                continue
            }
            if (propName === 'ignoreGlobalConfig') {
                continue
            }
            const attrName = declaration.attribute === false
                ? null
                : typeof declaration.attribute === 'string'
                    ? declaration.attribute
                    : propName.toLowerCase()
            const meta: PropertyMeta = {
                propName,
                attrName,
                declaration,
                noAccessor: Boolean(declaration.noAccessor),
            }
            this.propMap.set(propName, meta)
            if (attrName) {
                this.attrToProp.set(attrName.toLowerCase(), propName)
            }
            this.trackers.set(propName, {
                state: 'uninitialized',
                componentDefault: undefined,
                hasComponentDefault: false,
            })
        }
    }

    private installPropertyTrackers(): void {
        if (this.trackersInstalled) return
        this.trackersInstalled = true

        for (const [propName, meta] of this.propMap.entries()) {
            const found = findPropertyOwnerDescriptor(this.host, propName)
            if (!found) continue

            const { owner, descriptor } = found
            if (descriptor.configurable === false || !descriptor.get || !descriptor.set) {
                continue
            }

            if (!meta.noAccessor) {
                const currentVal = descriptor.get.call(this.host)
                if (currentVal !== undefined) {
                    const tracker = this.trackers.get(propName)!
                    tracker.state = 'initialized'
                    tracker.componentDefault = currentVal
                    tracker.hasComponentDefault = true
                }
            }

            let wrappedProps = WrappedPrototypes.get(owner)
            if (!wrappedProps) {
                wrappedProps = new Set<PropertyKey>()
                WrappedPrototypes.set(owner, wrappedProps)
            }
            if (wrappedProps.has(propName)) {
                continue
            }
            wrappedProps.add(propName)

            const getter = descriptor.get
            const setter = descriptor.set

            Object.defineProperty(owner, propName, {
                configurable: true,
                enumerable: descriptor.enumerable ?? false,
                get: getter,
                set(this: object, value: unknown) {
                    const controller = ControllerRegistry.get(this)
                    if (controller && controller.activeSetterProp !== propName) {
                        controller.activeSetterProp = propName
                        try {
                            controller.handlePropertySet(propName, value)
                            setter.call(this, value)
                        } finally {
                            controller.activeSetterProp = null
                        }
                        return
                    }
                    setter.call(this, value)
                },
            })
        }
    }

    private handlePropertySet(propName: PropertyKey, value: unknown): void {
        if (this.isApplyingDefault) return
        const meta = this.propMap.get(propName)
        const tracker = this.trackers.get(propName)
        if (!meta || !tracker) return

        const litHost = this.host as unknown as { hasUpdated?: boolean }
        if (meta.noAccessor) {
            tracker.state = 'explicit'
            this.appliedDefaults.delete(propName)
        } else if (
            tracker.state === 'uninitialized'
            && !litHost.hasUpdated
            && !this.host.isConnected
        ) {
            tracker.state = 'initialized'
            tracker.componentDefault = value
            tracker.hasComponentDefault = true
        } else {
            tracker.state = 'explicit'
            this.appliedDefaults.delete(propName)
        }
    }

    public hostConnected(): void {
        if (isServer) return

        if (!this.initializedOnConnect) {
            this.initializedOnConnect = true
            this.captureInitialState()
        }
        this.syncDefaults()
    }

    public hostUpdate(): void {
        if (isServer) return
        this.isReflectingUpdate = true
    }

    public hostUpdated(): void {
        this.isReflectingUpdate = false
    }

    /**
     * Notifies the controller of host attribute mutations so explicit HTML
     * attributes always take precedence over `GlobalMDCContext.defaults`.
     */
    public handleAttributeChanged(name: string, _old: string | null, value: string | null): void {
        if (this.isApplyingDefault) return

        const propName = this.attrToProp.get(name.toLowerCase())
        if (!propName) return

        const meta = this.propMap.get(propName)
        const tracker = this.trackers.get(propName)
        if (!meta || !tracker) return

        if (this.isReflectingUpdate && this.appliedDefaults.has(propName)) {
            const converted = convertAttributeValue(value, meta.declaration)
            if (Object.is(converted, this.appliedDefaults.get(propName))) {
                return
            }
        }

        if (name.toLowerCase() === 'ignore-global-config') {
            this.syncDefaults()
            return
        }

        if (value !== null) {
            tracker.state = 'explicit'
            this.appliedDefaults.delete(propName)
        } else if (!this.isReflectingUpdate) {
            tracker.state = tracker.hasComponentDefault ? 'initialized' : 'uninitialized'
            this.appliedDefaults.delete(propName)
            this.syncDefaults()
        }
    }

    private captureInitialState(): void {
        const record = this.host as unknown as Record<PropertyKey, unknown>
        for (const [propName, meta] of this.propMap.entries()) {
            const tracker = this.trackers.get(propName)!
            if (!tracker.hasComponentDefault) {
                tracker.componentDefault = record[propName]
                tracker.hasComponentDefault = true
            }
            if (meta.attrName && this.host.hasAttribute(meta.attrName)) {
                tracker.state = 'explicit'
            }
        }
    }

    private isGlobalConfigIgnored(): boolean {
        if (this.host.hasAttribute('ignore-global-config')) {
            return true
        }
        return Boolean((this.host as unknown as { ignoreGlobalConfig?: boolean }).ignoreGlobalConfig)
    }

    private getTagDefaults(config?: GlobalMDCContextConfig): Record<string, unknown> | undefined {
        if (!config?.defaults || this.isGlobalConfigIgnored()) {
            return undefined
        }
        const tagName = this.host.tagName.toLowerCase()
        return config.defaults[tagName]
    }

    public syncDefaults(): void {
        if (isServer || !this.host.isConnected) return

        const tagDefaults = this.getTagDefaults(this.consumer.value)
        const desired = new Map<PropertyKey, unknown>()

        if (tagDefaults) {
            for (const [rawKey, rawValue] of Object.entries(tagDefaults)) {
                if (UnsafePropertyKeys.has(rawKey) || rawValue === undefined) {
                    continue
                }
                const propName = this.propMap.has(rawKey)
                    ? rawKey
                    : this.attrToProp.get(rawKey.toLowerCase())
                if (!propName) continue

                const meta = this.propMap.get(propName)!
                const tracker = this.trackers.get(propName)!
                if (tracker.state === 'explicit') continue

                desired.set(propName, coerceDefaultValue(rawValue, meta.declaration))
            }
        }

        const record = this.host as unknown as Record<PropertyKey, unknown>
        this.isApplyingDefault = true
        try {
            for (const [propName] of Array.from(this.appliedDefaults.entries())) {
                if (!desired.has(propName)) {
                    const tracker = this.trackers.get(propName)!
                    this.appliedDefaults.delete(propName)
                    if (tracker.state !== 'explicit' && tracker.hasComponentDefault) {
                        if (!Object.is(record[propName], tracker.componentDefault)) {
                            record[propName] = tracker.componentDefault
                        }
                    }
                }
            }

            for (const [propName, targetValue] of desired.entries()) {
                this.appliedDefaults.set(propName, targetValue)
                if (!Object.is(record[propName], targetValue)) {
                    record[propName] = targetValue
                }
            }
        } finally {
            this.isApplyingDefault = false
        }
    }
}

export interface IMixinContextDefaults {
    readonly defaultPropsController: DefaultPropsController
}

/**
 * Mixin wiring {@link DefaultPropsController} at the base of a component's
 * inheritance chain so every `@property` field initializer (on both base and
 * concrete subclasses) is captured cleanly before user property or attribute writes.
 */
export const mixinContextDefaults = defineMixin<LitElement, IMixinContextDefaults>(
    'ContextDefaults',
    <T extends MixinBase<LitElement>>(base: T): MixinReturn<T, IMixinContextDefaults> => {
        abstract class WithContextDefaults extends base implements IMixinContextDefaults {
            public readonly defaultPropsController: DefaultPropsController

            constructor(...args: any[]) {
                super(...args)
                this.defaultPropsController = new DefaultPropsController(this)
            }

            public override attributeChangedCallback(
                name: string,
                old: string | null,
                value: string | null,
            ): void {
                super.attributeChangedCallback(name, old, value)
                const controller = ControllerRegistry.get(this) ?? this.defaultPropsController
                controller?.handleAttributeChanged(name, old, value)
                if (name === 'ignore-global-config') {
                    controller?.syncDefaults()
                }
            }
        }

        return WithContextDefaults
    },
)
