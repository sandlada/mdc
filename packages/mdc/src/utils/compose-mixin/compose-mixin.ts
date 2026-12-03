/**
 * @license
 * Copyright 2025 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

/**
 * The base class for a mixin with an optional expected base class type.
 *
 * @template ExpectedBase Optional expected base class type, such as `LitElement`.
 */
export type MixinBase<ExpectedBase = object> = abstract new (...args: any[]) => ExpectedBase

/**
 * The return value of a mixin.
 *
 * @template Base The generic that extends `MixinBase` used for the mixin's base class argument.
 * @template Added Optional interface of instance functionality that was mixed in.
 * @template StaticAdded Optional interface of static properties that were mixed in.
 */
export type MixinReturn<
    Base extends MixinBase,
    Added = object,
    StaticAdded = object,
> = (abstract new (...args: ConstructorParameters<Base>) => Added) & StaticAdded & Base

/**
 * A generic mixin function accepting a base class and returning an extended class.
 *
 * @template RequiredBase Required base instance type.
 * @template Added Instance members added by the mixin.
 * @template StaticAdded Static members added by the mixin.
 */
export type MixinFunction<
    RequiredBase extends object = any,
    Added = object,
    StaticAdded = object,
> = <T extends MixinBase<RequiredBase>>(base: T) => MixinReturn<T, Added, StaticAdded>

type AnyMixin = (base: MixinBase<any>) => MixinBase<any>

type IntersectMixinInstances<T extends AnyMixin[]> =
    T extends [infer First extends AnyMixin, ...infer Rest extends AnyMixin[]]
        ? InstanceType<ReturnType<First>> & IntersectMixinInstances<Rest>
        : object

type IntersectMixinStatics<T extends AnyMixin[]> =
    T extends [infer First extends AnyMixin, ...infer Rest extends AnyMixin[]]
        ? Omit<ReturnType<First>, 'prototype'> & IntersectMixinStatics<Rest>
        : object

type ComposedClass<Base extends MixinBase, Mixins extends AnyMixin[]> =
    Omit<Base, 'prototype'> &
    IntersectMixinStatics<Mixins> &
    (abstract new (...args: ConstructorParameters<Base>) =>
        InstanceType<Base> & IntersectMixinInstances<Mixins>)

const MixinBrandKey = Symbol('mixinBrand')
const MixinBrandRegistry = new WeakMap<Function, Set<symbol>>()

/**
 * Wraps a mixin implementation with a unique brand symbol so it is idempotent
 * when applied multiple times to the same inheritance chain and detectable via
 * `hasMixin`.
 *
 * @param name Descriptive name for the mixin (used in diagnostics and Symbol description).
 * @param apply The underlying mixin function.
 * @returns An idempotent, branded mixin function.
 */
export function defineMixin<
    TRequired extends object = object,
    TAdded extends object = object,
    TStatic extends object = object,
>(
    name: string,
    apply: <T extends MixinBase<TRequired>>(base: T) => MixinReturn<T, TAdded, TStatic>,
): MixinFunction<TRequired, TAdded, TStatic> {
    if (typeof name !== 'string' || name.length === 0) {
        throw new TypeError('defineMixin: name must be a non-empty string')
    }
    if (typeof apply !== 'function') {
        throw new TypeError(`defineMixin(${name}): apply must be a function`)
    }

    const brand = Symbol(name)

    const brandedMixin = <T extends MixinBase<TRequired>>(
        base: T,
    ): MixinReturn<T, TAdded, TStatic> => {
        if (typeof base !== 'function') {
            throw new TypeError(`defineMixin(${name}): base must be a constructor function`)
        }
        if (hasMixin(base, brand)) {
            return base as unknown as MixinReturn<T, TAdded, TStatic>
        }

        const result = apply(base)
        const brands = new Set<symbol>(MixinBrandRegistry.get(base))
        brands.add(brand)
        MixinBrandRegistry.set(result, brands)

        return result
    }

    Object.defineProperty(brandedMixin, MixinBrandKey, {
        value: brand,
        enumerable: false,
        configurable: false,
        writable: false,
    })

    return brandedMixin
}

/**
 * Checks whether a class constructor or instance has a `defineMixin`-branded
 * mixin in its inheritance chain.
 *
 * @param target A class constructor or class instance.
 * @param mixin A mixin function created by `defineMixin` (or its brand symbol).
 */
export function hasMixin(target: object | Function, mixin: unknown): boolean {
    if (target === null || target === undefined || (typeof target !== 'object' && typeof target !== 'function')) {
        return false
    }

    let brand: symbol | undefined
    if (typeof mixin === 'symbol') {
        brand = mixin
    } else if (
        (typeof mixin === 'function' || (typeof mixin === 'object' && mixin !== null)) &&
        MixinBrandKey in mixin
    ) {
        const candidate = (mixin as Record<symbol, unknown>)[MixinBrandKey]
        if (typeof candidate === 'symbol') {
            brand = candidate
        }
    }

    if (!brand) {
        return false
    }

    let current: unknown =
        typeof target === 'function'
            ? target
            : Object.getPrototypeOf(target)?.constructor

    while (typeof current === 'function') {
        if (MixinBrandRegistry.get(current)?.has(brand)) {
            return true
        }
        current = Object.getPrototypeOf(current)
    }

    return false
}

/**
 * Composes multiple mixins onto a base class in left-to-right pipeline order:
 * `composeMixin(a, b)(Base)` is equivalent to `b(a(Base))`.
 *
 * Preserves both instance types and static properties, and returns an abstract
 * constructor so concrete subclasses must implement any abstract members.
 *
 * @throws {TypeError} Immediately if any mixin or `baseClass` is not a function.
 */
export function composeMixin<T extends AnyMixin[]>(...mixins: T) {
    for (let i = 0; i < mixins.length; i++) {
        if (typeof mixins[i] !== 'function') {
            throw new TypeError(`composeMixin: mixin at index ${i} must be a function`)
        }
    }

    return function <Base extends MixinBase>(baseClass: Base): ComposedClass<Base, T> {
        if (typeof baseClass !== 'function') {
            throw new TypeError('composeMixin: baseClass must be a constructor function')
        }

        const composed = mixins.reduce((acc, mixin) => mixin(acc), baseClass as any)
        return composed
    }
}
