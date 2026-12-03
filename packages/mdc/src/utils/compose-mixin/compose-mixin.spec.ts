/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from 'vitest'
import {
    composeMixin,
    defineMixin,
    hasMixin,
    type MixinBase,
    type MixinFunction,
    type MixinReturn,
} from './compose-mixin'

describe('composeMixin', () => {
    it('composes multiple mixins onto a base class', () => {
        class Base {
            baseProp = 'base'
        }

        const mixinA = <T extends MixinBase>(base: T) => {
            abstract class MixedA extends base {
                propA = 'A'
            }
            return MixedA
        }

        const mixinB = <T extends MixinBase>(base: T) => {
            abstract class MixedB extends base {
                propB = 'B'
            }
            return MixedB
        }

        class Concrete extends composeMixin(mixinA, mixinB)(Base) {}
        const instance = new Concrete()

        expect(instance.baseProp).toBe('base')
        expect(instance.propA).toBe('A')
        expect(instance.propB).toBe('B')
        expect(instance instanceof Base).toBe(true)
    })

    it('applies mixins in left-to-right pipeline order: composeMixin(a, b)(Base) === b(a(Base))', () => {
        const order: string[] = []

        class Base {
            tag(): string {
                return 'base'
            }
        }

        const mixinA = <T extends MixinBase<Base>>(base: T) => {
            order.push('a')
            abstract class MixedA extends base {
                override tag(): string {
                    return `${super.tag()}->A`
                }
            }
            return MixedA
        }

        const mixinB = <T extends MixinBase<Base>>(base: T) => {
            order.push('b')
            abstract class MixedB extends base {
                override tag(): string {
                    return `${super.tag()}->B`
                }
            }
            return MixedB
        }

        class Concrete extends composeMixin(mixinA, mixinB)(Base) {}
        expect(order).toEqual(['a', 'b'])
        expect(new Concrete().tag()).toBe('base->A->B')
    })

    it('preserves static properties from Base and all mixins', () => {
        class Base {
            static baseStatic = 'base-static'
        }

        const mixinA = <T extends MixinBase>(base: T) => {
            abstract class MixedA extends base {
                static staticA = 42
                propA = true
            }
            return MixedA
        }

        const mixinB = <T extends MixinBase>(base: T) => {
            abstract class MixedB extends base {
                static staticB = { enabled: true }
                propB = 'ok'
            }
            return MixedB
        }

        const Composed = composeMixin(mixinA, mixinB)(Base)
        expect(Composed.baseStatic).toBe('base-static')
        expect(Composed.staticA).toBe(42)
        expect(Composed.staticB).toEqual({ enabled: true })

        class Concrete extends Composed {}
        expect(Concrete.baseStatic).toBe('base-static')
        expect(Concrete.staticA).toBe(42)
        expect(Concrete.staticB).toEqual({ enabled: true })
    })

    it('preserves abstract constructor semantics and enforces abstract members on concrete subclasses', () => {
        class Base {}

        const mixinAbstract = <T extends MixinBase>(base: T) => {
            abstract class MixedAbstract extends base {
                abstract compute(): number
            }
            return MixedAbstract
        }

        const Composed = composeMixin(mixinAbstract)(Base)

        // @ts-expect-error Cannot create an instance of an abstract class.
        const _illegalDirect = () => new Composed()
        void _illegalDirect

        // @ts-expect-error Non-abstract class must implement inherited abstract member `compute`.
        class Incomplete extends Composed {}
        void Incomplete

        class Concrete extends Composed {
            compute(): number {
                return 7
            }
        }

        expect(new Concrete().compute()).toBe(7)
    })

    it('throws TypeError immediately (Fail-Fast) when any mixin or baseClass is not a function', () => {
        const validMixin = <T extends MixinBase>(base: T) => {
            abstract class Mixed extends base {}
            return Mixed
        }

        expect(() => composeMixin(null as unknown as typeof validMixin)).toThrow(TypeError)
        expect(() => composeMixin(validMixin, 123 as unknown as typeof validMixin)).toThrow(TypeError)
        expect(() => composeMixin(validMixin)({} as unknown as MixinBase)).toThrow(TypeError)
        expect(() => composeMixin()(undefined as unknown as MixinBase)).toThrow(TypeError)
    })
})

describe('defineMixin & hasMixin', () => {
    it('is idempotent when applied multiple times on the same inheritance chain', () => {
        const applySpy = vi.fn()

        const mixinBranded = defineMixin('Branded', <T extends MixinBase>(base: T) => {
            applySpy()
            abstract class Branded extends base {
                brandedProp = 'branded'
            }
            return Branded
        })

        class Base {}

        const once = mixinBranded(Base)
        const twice = mixinBranded(once)

        expect(twice).toBe(once)
        expect(applySpy).toHaveBeenCalledTimes(1)
    })

    it('is idempotent across composeMixin pipelines and preserves inherited brands', () => {
        const spyA = vi.fn()
        const spyB = vi.fn()

        const mixinA = defineMixin('A', <T extends MixinBase>(base: T) => {
            spyA()
            abstract class MixedA extends base {
                a = 1
            }
            return MixedA
        })
        const mixinB = defineMixin('B', <T extends MixinBase>(base: T) => {
            spyB()
            abstract class MixedB extends base {
                b = 2
            }
            return MixedB
        })

        class Base {}
        class Sub extends composeMixin(mixinA, mixinB, mixinA)(Base) {}
        const instance = new Sub()

        expect(spyA).toHaveBeenCalledTimes(1)
        expect(spyB).toHaveBeenCalledTimes(1)
        expect(hasMixin(Sub, mixinA)).toBe(true)
        expect(hasMixin(Sub, mixinB)).toBe(true)
        expect(hasMixin(instance, mixinA)).toBe(true)
        expect(hasMixin(instance, mixinB)).toBe(true)
    })

    it('detects mixin presence on classes and instances, and returns false otherwise', () => {
        interface WithFoo {
            foo: string
        }
        interface StaticFoo {
            fooTag: string
        }

        const mixinFoo = defineMixin<object, WithFoo, StaticFoo>(
            'Foo',
            <T extends MixinBase>(base: T): MixinReturn<T, WithFoo, StaticFoo> => {
                abstract class FooImpl extends base implements WithFoo {
                    static fooTag = 'FOO'
                    foo = 'bar'
                }
                return FooImpl
            },
        )
        const mixinOther = defineMixin('Other', <T extends MixinBase>(base: T) => {
            abstract class OtherImpl extends base {}
            return OtherImpl
        })

        class Base {}
        class WithFooClass extends composeMixin(mixinFoo)(Base) {}

        const baseInstance = new Base()
        const fooInstance = new WithFooClass()

        expect(WithFooClass.fooTag).toBe('FOO')
        expect(fooInstance.foo).toBe('bar')

        expect(hasMixin(WithFooClass, mixinFoo)).toBe(true)
        expect(hasMixin(fooInstance, mixinFoo)).toBe(true)

        expect(hasMixin(Base, mixinFoo)).toBe(false)
        expect(hasMixin(baseInstance, mixinFoo)).toBe(false)
        expect(hasMixin(WithFooClass, mixinOther)).toBe(false)
        expect(hasMixin(fooInstance, mixinOther)).toBe(false)
        expect(hasMixin(fooInstance, () => {})).toBe(false)
        expect(hasMixin(null as unknown as object, mixinFoo)).toBe(false)
    })

    it('throws TypeError on invalid defineMixin arguments or non-function base', () => {
        expect(() => defineMixin('', <T extends MixinBase>(b: T) => b)).toThrow(TypeError)
        expect(() => defineMixin('Bad', null as unknown as MixinFunction)).toThrow(TypeError)

        const valid = defineMixin('Valid', <T extends MixinBase>(base: T) => {
            abstract class ValidImpl extends base {}
            return ValidImpl
        })

        expect(() => valid('not-a-class' as unknown as MixinBase)).toThrow(TypeError)
    })
})
