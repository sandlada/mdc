/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
    createSpringKeyframes,
    DefaultSpringDampingRatio,
    DefaultSpringSamples,
    DefaultSpringStiffness,
    DefaultSpringVelocity,
    estimateSpringDuration,
    invertUnitCurve,
    resolveFlingDecay,
    resolveSpring,
    sampleSpringFrames,
    springDisplacementAt,
    springStateAt,
    springTiming,
    springToLinearEasing,
    springValueAt,
    unitBezier,
} from './spring'

describe('resolveSpring', () => {
    it('resolves M3E default parameters when omitted', () => {
        expect(resolveSpring()).toEqual({
            dampingRatio: DefaultSpringDampingRatio,
            stiffness: DefaultSpringStiffness,
            initialVelocity: DefaultSpringVelocity,
        })
    })

    it.each([
        { dampingRatio: 0.6, stiffness: 800, initialVelocity: 0 },
        { dampingRatio: 1.0, stiffness: 1600, initialVelocity: -250 },
        { dampingRatio: 1.5, stiffness: 300, initialVelocity: 420 },
    ])('accepts valid spring options %o', (options) => {
        expect(resolveSpring(options)).toEqual(options)
    })

    it.each([
        { label: 'zero stiffness', options: { stiffness: 0 }, substr: 'stiffness' },
        { label: 'negative stiffness', options: { stiffness: -100 }, substr: 'stiffness' },
        { label: 'NaN stiffness', options: { stiffness: Number.NaN }, substr: 'stiffness' },
        { label: 'Infinity stiffness', options: { stiffness: Number.POSITIVE_INFINITY }, substr: 'stiffness' },
        { label: 'zero dampingRatio', options: { dampingRatio: 0 }, substr: 'dampingRatio' },
        { label: 'negative dampingRatio', options: { dampingRatio: -0.5 }, substr: 'dampingRatio' },
        { label: 'NaN dampingRatio', options: { dampingRatio: Number.NaN }, substr: 'dampingRatio' },
        { label: 'Infinity dampingRatio', options: { dampingRatio: Number.POSITIVE_INFINITY }, substr: 'dampingRatio' },
        { label: 'NaN initialVelocity', options: { initialVelocity: Number.NaN }, substr: 'initialVelocity' },
        { label: '-Infinity initialVelocity', options: { initialVelocity: Number.NEGATIVE_INFINITY }, substr: 'initialVelocity' },
    ])('throws on $label', ({ options, substr }) => {
        expect(() => resolveSpring(options)).toThrow(substr)
    })
})

describe('springStateAt, springValueAt, and springDisplacementAt', () => {
    it.each([
        { regime: 'underdamped', dampingRatio: 0.6, stiffness: 800 },
        { regime: 'critically damped', dampingRatio: 1.0, stiffness: 1000 },
        { regime: 'overdamped', dampingRatio: 1.5, stiffness: 600 },
    ])('satisfies initial and steady-state boundary conditions ($regime)', ({ dampingRatio, stiffness }) => {
        const stateAt = springStateAt({ dampingRatio, stiffness, initialVelocity: 250 })(10, 110)
        expect(stateAt(0)).toEqual({ value: 10, velocity: 250 })
        expect(stateAt(-0.5)).toEqual({ value: 10, velocity: 250 })

        const settled = stateAt(5)
        expect(settled.value).toBeCloseTo(110, 4)
        expect(settled.velocity).toBeCloseTo(0, 4)

        const valueAt = springValueAt({ dampingRatio, stiffness, initialVelocity: 250 })(10, 110)
        expect(valueAt(0.1)).toBeCloseTo(stateAt(0.1).value, 10)
    })

    it('overshoots for underdamped spring and stays monotonic for critically/overdamped from rest', () => {
        const underdamped = springValueAt({ dampingRatio: 0.6, stiffness: 800 })(0, 1)
        let maxUnder = 0
        for (let t = 0; t <= 0.5; t += 0.005) {
            maxUnder = Math.max(maxUnder, underdamped(t))
        }
        expect(maxUnder).toBeGreaterThan(1.05)

        const critical = springValueAt({ dampingRatio: 1.0, stiffness: 1600 })(0, 1)
        const overdamped = springValueAt({ dampingRatio: 1.4, stiffness: 600 })(0, 1)
        for (let t = 0; t <= 0.5; t += 0.005) {
            expect(critical(t)).toBeLessThanOrEqual(1 + 1e-9)
            expect(overdamped(t)).toBeLessThanOrEqual(1 + 1e-9)
        }
    })

    it('springDisplacementAt matches relative displacement from target', () => {
        const dispAt = springDisplacementAt(-100, 0, { dampingRatio: 0.8, stiffness: 380 })
        const valueAt = springValueAt({ dampingRatio: 0.8, stiffness: 380 })(0, 100)
        expect(dispAt(0)).toBe(-100)
        expect(100 + dispAt(0.15)).toBeCloseTo(valueAt(0.15), 8)
    })

    it('throws on non-finite time, bounds, or displacement', () => {
        const at = springStateAt()(0, 1)
        expect(() => at(Number.NaN)).toThrow('seconds')
        expect(() => at(Number.POSITIVE_INFINITY)).toThrow('seconds')
        expect(() => springStateAt()(Number.NaN, 1)).toThrow('from')
        expect(() => springStateAt()(0, Number.POSITIVE_INFINITY)).toThrow('to')
        expect(() => springDisplacementAt(Number.NaN, 0, { dampingRatio: 0.8, stiffness: 380 })).toThrow('displacement')
    })

    it('property: arbitrary valid springs start at initial state and settle within thresholds', () => {
        fc.assert(
            fc.property(
                fc.double({ min: 50, max: 4000, noNaN: true }),
                fc.double({ min: 0.2, max: 2.5, noNaN: true }),
                fc.double({ min: -500, max: 500, noNaN: true }),
                fc.double({ min: -200, max: 200, noNaN: true }),
                fc.double({ min: -200, max: 200, noNaN: true }),
                (stiffness, dampingRatio, initialVelocity, from, to) => {
                    const options = { stiffness, dampingRatio, initialVelocity }
                    const stateAt = springStateAt(options)(from, to)
                    const start = stateAt(0)
                    expect(start.value).toBeCloseTo(from, 8)
                    expect(start.velocity).toBeCloseTo(initialVelocity, 8)

                    const durationMs = estimateSpringDuration({
                        ...options,
                        initialDisplacement: from - to,
                        displacementThreshold: 0.01,
                        velocityThreshold: 0.1,
                    })
                    expect(Number.isFinite(durationMs)).toBe(true)
                    expect(durationMs).toBeGreaterThanOrEqual(0)

                    const end = stateAt(durationMs / 1000)
                    expect(Math.abs(end.value - to)).toBeLessThanOrEqual(0.01 + 1e-6)
                    expect(Math.abs(end.velocity)).toBeLessThanOrEqual(0.1 + 1e-6)
                },
            ),
            { numRuns: 50 },
        )
    })
})

describe('estimateSpringDuration', () => {
    it('returns 0 when initial displacement and velocity are both 0', () => {
        expect(estimateSpringDuration({ initialDisplacement: 0, initialVelocity: 0 })).toBe(0)
    })

    it('throws on invalid thresholds or displacement', () => {
        expect(() => estimateSpringDuration({ displacementThreshold: 0 })).toThrow('displacementThreshold')
        expect(() => estimateSpringDuration({ velocityThreshold: -1 })).toThrow('velocityThreshold')
        expect(() => estimateSpringDuration({ initialDisplacement: Number.NaN })).toThrow('initialDisplacement')
    })
})

describe('springToLinearEasing, springTiming, sampleSpringFrames, and createSpringKeyframes', () => {
    it('generates native CSS linear(...) easing strings with expected endpoints and overshoot', () => {
        const expressiveFast = springToLinearEasing({ stiffness: 800, dampingRatio: 0.6 })()
        expect(expressiveFast.startsWith('linear(0, ')).toBe(true)
        expect(expressiveFast.endsWith(', 1)')).toBe(true)

        const stops = expressiveFast
            .slice('linear('.length, -1)
            .split(',')
            .map((v) => Number.parseFloat(v.trim()))
        expect(stops).toHaveLength(DefaultSpringSamples)
        expect(stops[0]).toBe(0)
        expect(stops.at(-1)).toBe(1)
        expect(Math.max(...stops)).toBeGreaterThan(1.05)

        const standardEffects = springToLinearEasing({ stiffness: 1600, dampingRatio: 1.0 })(16)
        const effectStops = standardEffects
            .slice('linear('.length, -1)
            .split(',')
            .map((v) => Number.parseFloat(v.trim()))
        expect(effectStops).toHaveLength(16)
        expect(Math.max(...effectStops)).toBeLessThanOrEqual(1)
    })

    it.each([1, 0, -4, 2.5, Number.NaN, Number.POSITIVE_INFINITY])('throws on invalid sample count %s', (samples) => {
        expect(() => springToLinearEasing()(samples)).toThrow('sample count')
    })

    it('builds WAAPI timing and keyframes from spring trajectories', () => {
        const timing = springTiming({ stiffness: 380, dampingRatio: 0.8 })(32)
        expect(timing.duration).toBeGreaterThan(300)
        expect(timing.easing.startsWith('linear(')).toBe(true)

        const trajectory = sampleSpringFrames({ stiffness: 380, dampingRatio: 0.8, samples: 20 })(10, 50)
        expect(trajectory.duration).toBeGreaterThan(0)
        expect(trajectory.frames).toHaveLength(20)
        expect(trajectory.frames[0]).toMatchObject({ offset: 0, value: 10 })
        expect(trajectory.frames.at(-1)).toMatchObject({ offset: 1, value: 50, velocity: 0 })

        const kf = createSpringKeyframes({ stiffness: 800, dampingRatio: 0.6, samples: 10 })(
            (value) => ({ transform: `translateX(${value.toFixed(2)}px)` }),
        )(0, 100)
        expect(kf.duration).toBeGreaterThan(0)
        expect(kf.frames).toHaveLength(10)
        expect(kf.frames[0]).toEqual({ transform: 'translateX(0.00px)', offset: 0 })
        expect(kf.frames.at(-1)).toEqual({ transform: 'translateX(100.00px)', offset: 1 })
    })
})

describe('AndroidX fling decay and unit bezier utilities', () => {
    it('returns undefined when initial speed is negligible', () => {
        expect(resolveFlingDecay(100, 0, 0, 500)).toBeUndefined()
        expect(resolveFlingDecay(100, 1, 0, 500)).toBeUndefined()
        expect(resolveFlingDecay(100, -0.5, 0, 500)).toBeUndefined()
    })

    it('resolves monotonic positive and negative fling trajectories clamped to [min, max]', () => {
        const forward = resolveFlingDecay(100, 1200, 0, 500)!
        expect(forward).toBeDefined()
        expect(forward.duration).toBeGreaterThan(0)
        expect(forward.position).toBeGreaterThan(100)
        expect(forward.position).toBeLessThanOrEqual(500)
        expect(forward.positionAt(0)).toBe(100)
        expect(forward.positionAt(forward.duration)).toBe(forward.position)
        expect(forward.positionAt(forward.duration * 2)).toBe(forward.position)

        const backward = resolveFlingDecay(100, -5000, 0, 500)!
        expect(backward.position).toBe(0)
        expect(backward.positionAt(0)).toBe(100)
        expect(backward.positionAt(backward.duration)).toBe(0)
    })

    it('throws on invalid fling bounds or non-finite inputs', () => {
        expect(() => resolveFlingDecay(50, 500, 200, 100)).toThrow('min')
        expect(() => resolveFlingDecay(Number.NaN, 500, 0, 100)).toThrow('position')
        const decay = resolveFlingDecay(50, 500, 0, 500)!
        expect(() => decay.positionAt(Number.NaN)).toThrow('milliseconds')
    })

    it('unitBezier and invertUnitCurve invert accurately and reject non-finite inputs', () => {
        const curve = unitBezier(0.2, 0.9)
        const inv = invertUnitCurve(curve)
        expect(inv(curve(0.35))).toBeCloseTo(0.35, 4)
        expect(() => unitBezier(Number.NaN, 0.5)).toThrow()
        expect(() => curve(Number.NaN)).toThrow()
        expect(() => inv(Number.POSITIVE_INFINITY)).toThrow()
    })
})
