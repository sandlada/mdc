/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Duration, Easing } from '@sandlada/mdk'
import { describe, expect, it } from 'vitest'
import {
    assertMotionScheme,
    MotionRole,
    MotionScheme,
    MotionSpeed,
    resolveElementMotionScheme,
    resolveMotionSpring,
    resolveMotionSpringTiming,
    resolveMotionToken,
} from './motion-scheme'

describe('resolveMotionToken & resolveMotionSpring', () => {
    it.each([
        {
            scheme: MotionScheme.Expressive,
            role: MotionRole.Spatial,
            speed: MotionSpeed.Fast,
            duration: Duration.ExpressiveFastSpatial,
            easing: Easing.ExpressiveFastSpatial,
            spring: { stiffness: 800, dampingRatio: 0.6, initialVelocity: 0 },
        },
        {
            scheme: MotionScheme.Expressive,
            role: MotionRole.Spatial,
            speed: MotionSpeed.Default,
            duration: Duration.ExpressiveDefaultSpatial,
            easing: Easing.ExpressiveDefaultSpatial,
            spring: { stiffness: 380, dampingRatio: 0.8, initialVelocity: 0 },
        },
        {
            scheme: MotionScheme.Expressive,
            role: MotionRole.Spatial,
            speed: MotionSpeed.Slow,
            duration: Duration.ExpressiveSlowSpatial,
            easing: Easing.ExpressiveSlowSpatial,
            spring: { stiffness: 200, dampingRatio: 0.8, initialVelocity: 0 },
        },
        {
            scheme: MotionScheme.Expressive,
            role: MotionRole.Effects,
            speed: MotionSpeed.Fast,
            duration: Duration.ExpressiveFastEffects,
            easing: Easing.ExpressiveFastEffects,
            spring: { stiffness: 3800, dampingRatio: 1.0, initialVelocity: 0 },
        },
        {
            scheme: MotionScheme.Expressive,
            role: MotionRole.Effects,
            speed: MotionSpeed.Default,
            duration: Duration.ExpressiveDefaultEffects,
            easing: Easing.ExpressiveDefaultEffects,
            spring: { stiffness: 1600, dampingRatio: 1.0, initialVelocity: 0 },
        },
        {
            scheme: MotionScheme.Expressive,
            role: MotionRole.Effects,
            speed: MotionSpeed.Slow,
            duration: Duration.ExpressiveSlowEffects,
            easing: Easing.ExpressiveSlowEffects,
            spring: { stiffness: 800, dampingRatio: 1.0, initialVelocity: 0 },
        },
        {
            scheme: MotionScheme.Standard,
            role: MotionRole.Spatial,
            speed: MotionSpeed.Fast,
            duration: Duration.StandardFastSpatial,
            easing: Easing.StandardFastSpatial,
            spring: { stiffness: 1400, dampingRatio: 0.9, initialVelocity: 0 },
        },
        {
            scheme: MotionScheme.Standard,
            role: MotionRole.Spatial,
            speed: MotionSpeed.Default,
            duration: Duration.StandardDefaultSpatial,
            easing: Easing.StandardDefaultSpatial,
            spring: { stiffness: 700, dampingRatio: 0.9, initialVelocity: 0 },
        },
        {
            scheme: MotionScheme.Standard,
            role: MotionRole.Spatial,
            speed: MotionSpeed.Slow,
            duration: Duration.StandardSlowSpatial,
            easing: Easing.StandardSlowSpatial,
            spring: { stiffness: 300, dampingRatio: 0.9, initialVelocity: 0 },
        },
        {
            scheme: MotionScheme.Standard,
            role: MotionRole.Effects,
            speed: MotionSpeed.Fast,
            duration: Duration.StandardFastEffects,
            easing: Easing.StandardFastEffects,
            spring: { stiffness: 3800, dampingRatio: 1.0, initialVelocity: 0 },
        },
        {
            scheme: MotionScheme.Standard,
            role: MotionRole.Effects,
            speed: MotionSpeed.Default,
            duration: Duration.StandardDefaultEffects,
            easing: Easing.StandardDefaultEffects,
            spring: { stiffness: 1600, dampingRatio: 1.0, initialVelocity: 0 },
        },
        {
            scheme: MotionScheme.Standard,
            role: MotionRole.Effects,
            speed: MotionSpeed.Slow,
            duration: Duration.StandardSlowEffects,
            easing: Easing.StandardSlowEffects,
            spring: { stiffness: 800, dampingRatio: 1.0, initialVelocity: 0 },
        },
    ])('resolves $scheme/$role/$speed to exact MDK Duration, Easing, and spring', ({
        scheme,
        role,
        speed,
        duration,
        easing,
        spring,
    }) => {
        expect(resolveMotionToken(scheme)(role)(speed)).toEqual({ duration, easing })
        expect(resolveMotionSpring(scheme)(role)(speed)).toEqual(spring)
        const timing = resolveMotionSpringTiming(scheme)(role)(speed)(24)
        expect(timing.duration).toBeGreaterThan(0)
        expect(timing.easing.startsWith('linear(')).toBe(true)
    })

    it.each(['', 'invalid', 'Expressive', 'constructor', 'toString', '__proto__', null, undefined])(
        'throws on invalid MotionScheme %s',
        (badScheme) => {
            expect(() => assertMotionScheme(badScheme)).toThrow('Invalid MotionScheme')
            expect(() => resolveMotionToken(badScheme as MotionScheme)).toThrow('Invalid MotionScheme')
            expect(() => resolveMotionSpring(badScheme as MotionScheme)).toThrow('Invalid MotionScheme')
        },
    )

    it.each(['', 'unknown', 'Spatial', 'constructor', 'toString', '__proto__'])(
        'throws on invalid MotionRole %s',
        (badRole) => {
            expect(() => resolveMotionToken('expressive')(badRole as MotionRole)).toThrow('Invalid MotionRole')
            expect(() => resolveMotionSpring('standard')(badRole as MotionRole)).toThrow('Invalid MotionRole')
        },
    )

    it.each(['', 'ultra', 'Fast', 'constructor', 'toString', '__proto__'])(
        'throws on invalid MotionSpeed %s',
        (badSpeed) => {
            expect(() => resolveMotionToken('expressive')('spatial')(badSpeed as MotionSpeed)).toThrow('Invalid MotionSpeed')
            expect(() => resolveMotionSpring('standard')('effects')(badSpeed as MotionSpeed)).toThrow('Invalid MotionSpeed')
        },
    )
})

describe('resolveElementMotionScheme (Node / minimal fakes)', () => {
    it('defaults to expressive when no element, attribute, or override is present', () => {
        expect(resolveElementMotionScheme()).toBe('expressive')
        expect(resolveElementMotionScheme(null)).toBe('expressive')
        expect(resolveElementMotionScheme({} as Element)).toBe('expressive')
    })

    it('honors explicit override and throws on invalid override', () => {
        const fakeEl = { getAttribute: () => 'expressive' } as unknown as Element
        expect(resolveElementMotionScheme(fakeEl, 'standard')).toBe('standard')
        expect(() => resolveElementMotionScheme(fakeEl, 'constructor' as MotionScheme)).toThrow('Invalid MotionScheme')
    })

    it('reads motion-scheme attribute on minimal fake element and rejects invalid attribute values', () => {
        const standardEl = {
            getAttribute: (name: string) => (name === 'motion-scheme' ? 'standard' : null),
        } as unknown as Element
        expect(resolveElementMotionScheme(standardEl)).toBe('standard')

        const badEl = {
            getAttribute: () => 'toString',
        } as unknown as Element
        expect(() => resolveElementMotionScheme(badEl)).toThrow('Invalid MotionScheme')
    })
})
