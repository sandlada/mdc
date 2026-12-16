/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { estimateAnimationDurationMillis, springMotionAt } from './spring'

describe('loading-indicator spring', () => {
    describe('parameter validation (Fail-Fast)', () => {
        it.each([
            { label: 'zero stiffness', stiffness: 0, dampingRatio: 0.5, message: 'stiffness' },
            { label: 'negative zero stiffness', stiffness: -0, dampingRatio: 0.5, message: 'stiffness' },
            { label: 'negative stiffness', stiffness: -200, dampingRatio: 0.5, message: 'stiffness' },
            { label: 'NaN stiffness', stiffness: Number.NaN, dampingRatio: 0.5, message: 'stiffness' },
            { label: '-Infinity stiffness', stiffness: Number.NEGATIVE_INFINITY, dampingRatio: 0.5, message: 'stiffness' },
            { label: 'negative dampingRatio', stiffness: 200, dampingRatio: -0.01, message: 'Damping ratio' },
            { label: '-Infinity dampingRatio', stiffness: 200, dampingRatio: Number.NEGATIVE_INFINITY, message: 'Damping ratio' },
            { label: 'NaN dampingRatio', stiffness: 200, dampingRatio: Number.NaN, message: 'Damping ratio' },
        ])('throws on $label', ({ stiffness, dampingRatio, message }) => {
            expect(() => springMotionAt({ stiffness, dampingRatio })(0, 0, 0, 1)).toThrow(message)
        })

        it.each([0, -0])('allows undamped dampingRatio = %s without throwing', (dampingRatio) => {
            const motion = springMotionAt({ stiffness: 400, dampingRatio })(0, 0, 0, 1)
            expect(motion.value).toBe(0)
            expect(motion.velocity).toBe(0)
        })
    })

    describe('boundary values and damping regimes', () => {
        it.each([
            { regime: 'undamped', stiffness: 400, dampingRatio: 0 },
            { regime: 'under-damped', stiffness: 200, dampingRatio: 0.6 },
            { regime: 'critically damped', stiffness: 1000, dampingRatio: 1 },
            { regime: 'over-damped', stiffness: 600, dampingRatio: 1.8 },
        ])('preserves initial state at t = 0 and t = -0 ($regime)', ({ stiffness, dampingRatio }) => {
            const evalSpring = springMotionAt({ stiffness, dampingRatio })
            for (const t of [0, -0]) {
                const start = evalSpring(25, -40, t, 100)
                expect(start.value).toBeCloseTo(25, 10)
                expect(start.velocity).toBeCloseTo(-40, 10)
            }
        })

        it.each([
            { regime: 'under-damped', stiffness: 300, dampingRatio: 0.5 },
            { regime: 'critically damped', stiffness: 300, dampingRatio: 1 },
            { regime: 'over-damped', stiffness: 300, dampingRatio: 1.6 },
        ])('converges to finalPosition with zero velocity for $regime', ({ stiffness, dampingRatio }) => {
            const settled = springMotionAt({ stiffness, dampingRatio })(10, 200, 10_000, -50)
            expect(settled.value).toBeCloseTo(-50, 5)
            expect(settled.velocity).toBeCloseTo(0, 5)
        })

        it('distinguishes under-damped overshoot from monotonic critical/over-damped rest step', () => {
            const under = springMotionAt({ stiffness: 200, dampingRatio: 0.6 })
            const critical = springMotionAt({ stiffness: 200, dampingRatio: 1 })
            const over = springMotionAt({ stiffness: 200, dampingRatio: 1.6 })

            let maxUnder = -Infinity
            for (let t = 0; t <= 1000; t += 5) {
                maxUnder = Math.max(maxUnder, under(0, 0, t, 1).value)
                expect(critical(0, 0, t, 1).value).toBeLessThanOrEqual(1 + 1e-9)
                expect(over(0, 0, t, 1).value).toBeLessThanOrEqual(1 + 1e-9)
            }
            // Analytic overshoot for zeta = 0.6 is exp(-pi * 0.6 / sqrt(1 - 0.36)) ~= 0.0948
            expect(maxUnder).toBeGreaterThan(1.09)
            expect(maxUnder).toBeLessThan(1.1)
        })

        it('conserves mechanical energy when dampingRatio === 0', () => {
            const stiffness = 400
            const target = 50
            const evalSpring = springMotionAt({ stiffness, dampingRatio: 0 })
            const initial = evalSpring(10, 30, 0, target)
            const initialEnergy = 0.5 * initial.velocity ** 2 + 0.5 * stiffness * (initial.value - target) ** 2

            for (const t of [17, 123, 500, 1337, 4000]) {
                const state = evalSpring(10, 30, t, target)
                const energy = 0.5 * state.velocity ** 2 + 0.5 * stiffness * (state.value - target) ** 2
                expect(energy).toBeCloseTo(initialEnergy, 6)
            }
        })
    })

    describe('estimateAnimationDurationMillis', () => {
        it('returns 0 when initialDisplacement === 0 and initialVelocity === 0', () => {
            expect(
                estimateAnimationDurationMillis({
                    stiffness: 200,
                    dampingRatio: 0.6,
                    initialVelocity: 0,
                    initialDisplacement: 0,
                    delta: 0.01,
                }),
            ).toBe(0)
        })

        it('returns MAX_SAFE_INTEGER when dampingRatio === 0', () => {
            expect(
                estimateAnimationDurationMillis({
                    stiffness: 200,
                    dampingRatio: 0,
                    initialVelocity: 0,
                    initialDisplacement: 10,
                    delta: 0.01,
                }),
            ).toBe(Number.MAX_SAFE_INTEGER)
        })

        it.each([
            { label: 'under-damped from rest', stiffness: 200, dampingRatio: 0.6, v0: 0, p0: 10, delta: 0.1 },
            { label: 'under-damped negative displacement', stiffness: 200, dampingRatio: 0.6, v0: 0, p0: -10, delta: 0.1 },
            { label: 'critically damped from rest', stiffness: 400, dampingRatio: 1, v0: 0, p0: 100, delta: 0.5 },
            {
                label: 'critically damped with negative velocity (left crossing)',
                stiffness: 400,
                dampingRatio: 1,
                v0: -3000,
                p0: 100,
                delta: 1,
            },
            {
                label: 'critically damped with overshoot inflection (three crossings)',
                stiffness: 400,
                dampingRatio: 1,
                v0: -4000,
                p0: 100,
                delta: 0.5,
            },
            { label: 'over-damped from rest', stiffness: 400, dampingRatio: 1.5, v0: 0, p0: 100, delta: 0.5 },
            {
                label: 'over-damped with strong negative velocity (left crossing)',
                stiffness: 400,
                dampingRatio: 1.5,
                v0: -5000,
                p0: 100,
                delta: 1,
            },
            {
                label: 'over-damped with overshoot inflection',
                stiffness: 400,
                dampingRatio: 1.5,
                v0: -6000,
                p0: 100,
                delta: 0.5,
            },
            {
                label: 'over-damped with near-zero initial slope at estimate',
                stiffness: 1,
                dampingRatio: 2,
                v0: 0,
                p0: 10,
                delta: 1e-5,
            },
        ])('produces finite non-negative duration and settles near delta for $label', ({ stiffness, dampingRatio, v0, p0, delta }) => {
            const ms = estimateAnimationDurationMillis({
                stiffness,
                dampingRatio,
                initialVelocity: v0,
                initialDisplacement: p0,
                delta,
            })
            expect(Number.isInteger(ms)).toBe(true)
            expect(ms).toBeGreaterThan(0)
            expect(Number.isFinite(ms)).toBe(true)

            const end = springMotionAt({ stiffness, dampingRatio })(p0, v0, ms + 2, 0)
            expect(Math.abs(end.value)).toBeLessThanOrEqual(delta + 0.05)
        })

        it('is symmetric under simultaneous negation of initialDisplacement and initialVelocity', () => {
            for (const dampingRatio of [0.6, 1, 1.5]) {
                const pos = estimateAnimationDurationMillis({
                    stiffness: 500,
                    dampingRatio,
                    initialDisplacement: 40,
                    initialVelocity: -120,
                    delta: 0.1,
                })
                const neg = estimateAnimationDurationMillis({
                    stiffness: 500,
                    dampingRatio,
                    initialDisplacement: -40,
                    initialVelocity: 120,
                    delta: 0.1,
                })
                expect(pos).toBe(neg)
            }
        })
    })

    describe('property-based physics invariants', () => {
        const Stiffness = fc.double({ min: 10, max: 5000, noNaN: true, noDefaultInfinity: true })
        const PositiveDamping = fc.double({ min: 0.15, max: 3.0, noNaN: true, noDefaultInfinity: true })
        const FiniteVal = fc.double({ min: -500, max: 500, noNaN: true, noDefaultInfinity: true })

        it('property: no NaN/Infinity blow-up and asymptotic convergence across stiffness & damping regimes', () => {
            fc.assert(
                fc.property(
                    Stiffness,
                    fc.oneof(
                        fc.constant(1),
                        PositiveDamping,
                    ),
                    FiniteVal,
                    FiniteVal,
                    FiniteVal,
                    fc.double({ min: 0, max: 5000, noNaN: true, noDefaultInfinity: true }),
                    (stiffness, dampingRatio, x0, v0, target, tMs) => {
                        const evalSpring = springMotionAt({ stiffness, dampingRatio })
                        const mid = evalSpring(x0, v0, tMs, target)
                        expect(Number.isFinite(mid.value)).toBe(true)
                        expect(Number.isFinite(mid.velocity)).toBe(true)

                        const settled = evalSpring(x0, v0, 30_000, target)
                        expect(Number.isFinite(settled.value)).toBe(true)
                        expect(Number.isFinite(settled.velocity)).toBe(true)
                        expect(Math.abs(settled.value - target)).toBeLessThan(1e-2)
                        expect(Math.abs(settled.velocity)).toBeLessThan(1e-2)
                    },
                ),
                { numRuns: 100 },
            )
        })

        it('property: time-semigroup consistency and velocity equals dx/dt', () => {
            fc.assert(
                fc.property(
                    Stiffness,
                    fc.oneof(fc.constant(0), fc.constant(1), PositiveDamping),
                    FiniteVal,
                    FiniteVal,
                    FiniteVal,
                    fc.double({ min: 1, max: 400, noNaN: true, noDefaultInfinity: true }),
                    fc.double({ min: 1, max: 400, noNaN: true, noDefaultInfinity: true }),
                    (stiffness, dampingRatio, x0, v0, target, t1, t2) => {
                        const evalSpring = springMotionAt({ stiffness, dampingRatio })
                        const s1 = evalSpring(x0, v0, t1, target)
                        const s12 = evalSpring(s1.value, s1.velocity, t2, target)
                        const direct = evalSpring(x0, v0, t1 + t2, target)

                        expect(s12.value).toBeCloseTo(direct.value, 5)
                        expect(s12.velocity).toBeCloseTo(direct.velocity, 4)

                        // Central difference derivative matches velocity (dt = 1e-4 ms => 1e-7 s)
                        const epsMs = 1e-3
                        const plus = evalSpring(x0, v0, t1 + epsMs, target)
                        const minus = evalSpring(x0, v0, t1 - epsMs, target)
                        const numVel = (plus.value - minus.value) / ((2 * epsMs) / 1000)
                        expect(s1.velocity).toBeCloseTo(numVel, 2)
                    },
                ),
                { numRuns: 80 },
            )
        })

        it('property: estimated duration is finite, non-negative, and within delta at settling time', () => {
            fc.assert(
                fc.property(
                    fc.double({ min: 50, max: 3000, noNaN: true, noDefaultInfinity: true }),
                    fc.oneof(fc.constant(1), fc.double({ min: 0.25, max: 2.5, noNaN: true, noDefaultInfinity: true })),
                    fc.double({ min: 1, max: 500, noNaN: true, noDefaultInfinity: true }),
                    fc.double({ min: -500, max: 500, noNaN: true, noDefaultInfinity: true }),
                    fc.double({ min: 0.01, max: 0.5, noNaN: true, noDefaultInfinity: true }),
                    (stiffness, dampingRatio, p0, v0, delta) => {
                        const ms = estimateAnimationDurationMillis({
                            stiffness,
                            dampingRatio,
                            initialDisplacement: p0,
                            initialVelocity: v0,
                            delta,
                        })
                        expect(Number.isFinite(ms)).toBe(true)
                        expect(ms).toBeGreaterThanOrEqual(0)

                        const end = springMotionAt({ stiffness, dampingRatio })(p0, v0, ms + 2, 0)
                        expect(Math.abs(end.value)).toBeLessThanOrEqual(delta + 0.05)
                    },
                ),
                { numRuns: 80 },
            )
        })
    })
})
