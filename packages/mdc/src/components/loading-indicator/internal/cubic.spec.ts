/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { Cubic } from './cubic'
import { DistanceEpsilon, distance, dotProduct, point } from './point'

const FiniteCoord = fc.double({ min: -1e4, max: 1e4, noNaN: true, noDefaultInfinity: true })
const UnitT = fc.double({ min: 0, max: 1, noNaN: true, noDefaultInfinity: true })

const makeSampleCubic = (): Cubic =>
    new Cubic(new Float64Array([0, 0, 10, 30, 20, -10, 30, 5]))

describe('loading-indicator Cubic', () => {
    describe('constructor and coordinate getters', () => {
        it.each([0, 1, 4, 7, 9, 16])(
            'throws when constructed with %i elements instead of 8',
            (length) => {
                expect(() => new Cubic(new Float64Array(length))).toThrow('Points array size should be 8')
            },
        )

        it('exposes the 8 coordinates via anchor/control getters', () => {
            const pts = new Float64Array([1, 2, 3, 4, 5, 6, 7, 8])
            const cubic = new Cubic(pts)
            expect(cubic.points).toBe(pts)
            expect(cubic.anchor0X).toBe(1)
            expect(cubic.anchor0Y).toBe(2)
            expect(cubic.control0X).toBe(3)
            expect(cubic.control0Y).toBe(4)
            expect(cubic.control1X).toBe(5)
            expect(cubic.control1Y).toBe(6)
            expect(cubic.anchor1X).toBe(7)
            expect(cubic.anchor1Y).toBe(8)
        })
    })

    describe('pointOnCurve edge values', () => {
        it.each([
            { label: 't = 0', t: 0, expected: { x: 0, y: 0 } },
            { label: 't = -0', t: -0, expected: { x: 0, y: 0 } },
            { label: 't = 1', t: 1, expected: { x: 30, y: 5 } },
            {
                label: 't = 0.5',
                t: 0.5,
                expected: {
                    x: 0.125 * 0 + 0.375 * 10 + 0.375 * 20 + 0.125 * 30,
                    y: 0.125 * 0 + 0.375 * 30 + 0.375 * -10 + 0.125 * 5,
                },
            },
            {
                label: 'negative t = -1 (extrapolation)',
                t: -1,
                expected: {
                    x: 8 * 0 + -12 * 10 + 6 * 20 + -1 * 30,
                    y: 8 * 0 + -12 * 30 + 6 * -10 + -1 * 5,
                },
            },
            {
                label: 't = 2 (extrapolation)',
                t: 2,
                expected: {
                    x: -1 * 0 + 6 * 10 + -12 * 20 + 8 * 30,
                    y: -1 * 0 + 6 * 30 + -12 * -10 + 8 * 5,
                },
            },
        ])('evaluates Bernstein polynomial at $label', ({ t, expected }) => {
            const cubic = makeSampleCubic()
            const p = cubic.pointOnCurve(t)
            expect(p.x).toBeCloseTo(expected.x, 10)
            expect(p.y).toBeCloseTo(expected.y, 10)
        })

        it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
            'produces NaN coordinates for non-finite t = %s',
            (t) => {
                const p = makeSampleCubic().pointOnCurve(t)
                expect(Number.isNaN(p.x)).toBe(true)
                expect(Number.isNaN(p.y)).toBe(true)
            },
        )
    })

    describe('zeroLength', () => {
        it.each([
            { label: 'identical anchors', pts: [5, -3, 10, 20, -4, 8, 5, -3], expected: true },
            {
                label: 'anchors closer than DistanceEpsilon',
                pts: [1, 2, 10, 20, 30, 40, 1 + DistanceEpsilon * 0.5, 2 - DistanceEpsilon * 0.5],
                expected: true,
            },
            {
                label: 'anchors separated horizontally beyond DistanceEpsilon',
                pts: [1, 2, 1, 2, 1, 2, 1 + DistanceEpsilon * 2, 2],
                expected: false,
            },
            {
                label: 'anchors separated vertically beyond DistanceEpsilon',
                pts: [1, 2, 1, 2, 1, 2, 1, 2 + DistanceEpsilon * 2],
                expected: false,
            },
        ])('returns $expected for $label', ({ pts, expected }) => {
            expect(new Cubic(new Float64Array(pts)).zeroLength()).toBe(expected)
        })
    })

    describe('calculateBounds', () => {
        it('returns degenerate anchor point when zeroLength even with distant controls', () => {
            const cubic = new Cubic(new Float64Array([3, -4, 100, -200, -50, 90, 3, -4]))
            const exact = new Float64Array(4)
            const approx = new Float64Array(4)
            cubic.calculateBounds(exact, false)
            cubic.calculateBounds(approx, true)
            expect(Array.from(exact)).toEqual([3, -4, 3, -4])
            expect(Array.from(approx)).toEqual([3, -4, 3, -4])
        })

        it('computes control-point hull when approximate = true', () => {
            const cubic = new Cubic(new Float64Array([0, 0, -5, 25, 40, -12, 10, 5]))
            const bounds = new Float64Array(4)
            cubic.calculateBounds(bounds, true)
            expect(Array.from(bounds)).toEqual([-5, -12, 40, 25])
        })

        it.each([
            {
                label: 'straight line (zeroIsh derivative quadratic coefficient, xb === 0)',
                pts: [0, 0, 10 / 3, 20 / 3, 20 / 3, 40 / 3, 10, 20],
                expected: [0, 0, 10, 20],
            },
            {
                label: 'quadratic-degenerate cubic with interior x & y extrema (zeroIsh(a), b !== 0)',
                // x: a = 0 when -0 + 3*12 - 3*8 + 0 = 12? Make a = 0: -0 + 3*6 - 3*8 + 6 = 0
                // x(0)=0, c0x=6, c1x=8, x(1)=6 => xa=0, xb=-12+16=4, xc=6 => t=-6/4 (outside).
                // Make t in (0,1): x0=0, c0x=4, c1x=2, x1=-6 => xa=0, xb=-8+4=-4, xc=4? t=1.
                // Let x0=0, c0x=6, c1x=2, x1=-12 => xa = 0 + 18 - 6 - 12 = 0, xb = -24 + 4 = -20, xc = 6 => t = 0.3
                // Value at t=0.3: 3*0.3*0.49*6 + 3*0.09*0.7*2 + 0.027*(-12) = 2.646 + 0.378 - 0.324 = 2.7
                // y symmetric: y0=0, c0y=-6, c1y=-2, y1=12 => ya=0, yb=20, yc=-6 => t=0.3, val=-2.7
                pts: [0, 0, 6, -6, 2, -2, -12, 12],
                expected: [-12, -2.7, 2.7, 12],
            },
            {
                label: 'general cubic with interior extrema on both axes',
                // x: 0, 30, -20, 10 => xa=10-(-60)+90=160? wait: -0 + 90 - (-60) + 10 = 160
                // Compare against densely sampled extrema within 1e-4
                pts: [0, 0, 30, 40, -20, -30, 10, 5],
                expected: null,
            },
            {
                label: 'general cubic with complex roots (xs < 0, monotonic)',
                pts: [0, 0, 1, 1, 2, 2, 10, 10],
                expected: [0, 0, 10, 10],
            },
        ])('computes tight exact bounds for $label', ({ pts, expected }) => {
            const cubic = new Cubic(new Float64Array(pts))
            const bounds = new Float64Array(4)
            cubic.calculateBounds(bounds, false)

            if (expected) {
                expect(bounds[0]).toBeCloseTo(expected[0], 6)
                expect(bounds[1]).toBeCloseTo(expected[1], 6)
                expect(bounds[2]).toBeCloseTo(expected[2], 6)
                expect(bounds[3]).toBeCloseTo(expected[3], 6)
            } else {
                let sampleMinX = Infinity
                let sampleMinY = Infinity
                let sampleMaxX = -Infinity
                let sampleMaxY = -Infinity
                for (let i = 0; i <= 2000; i++) {
                    const p = cubic.pointOnCurve(i / 2000)
                    sampleMinX = Math.min(sampleMinX, p.x)
                    sampleMinY = Math.min(sampleMinY, p.y)
                    sampleMaxX = Math.max(sampleMaxX, p.x)
                    sampleMaxY = Math.max(sampleMaxY, p.y)
                }
                expect(bounds[0]).toBeCloseTo(sampleMinX, 4)
                expect(bounds[1]).toBeCloseTo(sampleMinY, 4)
                expect(bounds[2]).toBeCloseTo(sampleMaxX, 4)
                expect(bounds[3]).toBeCloseTo(sampleMaxY, 4)
            }
        })
    })

    describe('split, reverse, transformed, straightLine, circularArc', () => {
        it.each([0, -0, 0.25, 0.5, 1])('splits continuously at t = %s', (t) => {
            const cubic = makeSampleCubic()
            const [first, second] = cubic.split(t)
            const mid = cubic.pointOnCurve(t)

            expect(first.anchor0X).toBeCloseTo(cubic.anchor0X, 10)
            expect(first.anchor0Y).toBeCloseTo(cubic.anchor0Y, 10)
            expect(first.anchor1X).toBeCloseTo(mid.x, 10)
            expect(first.anchor1Y).toBeCloseTo(mid.y, 10)
            expect(second.anchor0X).toBeCloseTo(mid.x, 10)
            expect(second.anchor0Y).toBeCloseTo(mid.y, 10)
            expect(second.anchor1X).toBeCloseTo(cubic.anchor1X, 10)
            expect(second.anchor1Y).toBeCloseTo(cubic.anchor1Y, 10)
        })

        it('reverses anchor and control points and satisfies double-reverse involution', () => {
            const cubic = makeSampleCubic()
            const rev = cubic.reverse()
            expect(rev.pointOnCurve(0)).toEqual(cubic.pointOnCurve(1))
            expect(rev.pointOnCurve(1)).toEqual(cubic.pointOnCurve(0))
            expect(Array.from(rev.reverse().points)).toEqual(Array.from(cubic.points))
        })

        it('builds straightLine with 1/3 and 2/3 control points', () => {
            const line = Cubic.straightLine(0, 10, 30, 40)
            expect(line.control0X).toBeCloseTo(10, 10)
            expect(line.control0Y).toBeCloseTo(20, 10)
            expect(line.control1X).toBeCloseTo(20, 10)
            expect(line.control1Y).toBeCloseTo(30, 10)
            expect(line.pointOnCurve(0.4).x).toBeCloseTo(12, 10)
            expect(line.pointOnCurve(0.4).y).toBeCloseTo(22, 10)
        })

        it('throws on zero-radius circularArc endpoints', () => {
            expect(() => Cubic.circularArc(5, 5, 5, 5, 6, 5)).toThrow('Required distance greater than zero')
            expect(() => Cubic.circularArc(5, 5, 6, 5, 5, 5)).toThrow('Required distance greater than zero')
        })

        it('falls back to straightLine when circularArc endpoints are nearly identical', () => {
            const arc = Cubic.circularArc(0, 0, 10, 0, 10, 0.01)
            const expected = Cubic.straightLine(10, 0, 10, 0.01)
            for (let i = 0; i < 8; i++) {
                expect(arc.points[i]).toBeCloseTo(expected.points[i], 10)
            }
        })

        it.each([
            { label: 'clockwise quarter arc', x0: 10, y0: 0, x1: 0, y1: 10 },
            { label: 'counter-clockwise quarter arc', x0: 0, y0: 10, x1: 10, y1: 0 },
        ])('approximates $label with kappa = 4*(sqrt(2)-1)/3 and perpendicular tangents', ({ x0, y0, x1, y1 }) => {
            const radius = 10
            const arc = Cubic.circularArc(0, 0, x0, y0, x1, y1)
            expect(arc.anchor0X).toBe(x0)
            expect(arc.anchor0Y).toBe(y0)
            expect(arc.anchor1X).toBe(x1)
            expect(arc.anchor1Y).toBe(y1)

            // Midpoint sits near circle radius
            const mid = arc.pointOnCurve(0.5)
            expect(distance(mid.x, mid.y)).toBeCloseTo(radius, 2)

            // Endpoint tangents are orthogonal to radii
            const startTangent = point(arc.control0X - arc.anchor0X, arc.control0Y - arc.anchor0Y)
            const endTangent = point(arc.anchor1X - arc.control1X, arc.anchor1Y - arc.control1Y)
            expect(dotProduct(point(x0, y0), startTangent)).toBeCloseTo(0, 8)
            expect(dotProduct(point(x1, y1), endTangent)).toBeCloseTo(0, 8)

            const expectedKappa = radius * (4 / 3) * (Math.SQRT2 - 1)
            expect(distance(startTangent.x, startTangent.y)).toBeCloseTo(expectedKappa, 6)
        })
    })

    describe('property-based geometric invariants', () => {
        const ArbitraryCubic = fc
            .tuple(
                FiniteCoord,
                FiniteCoord,
                FiniteCoord,
                FiniteCoord,
                FiniteCoord,
                FiniteCoord,
                FiniteCoord,
                FiniteCoord,
            )
            .map((coords) => new Cubic(new Float64Array(coords)))

        it('property: endpoint continuity at t=0 and t=1 and finite outputs', () => {
            fc.assert(
                fc.property(ArbitraryCubic, UnitT, (cubic, t) => {
                    const p0 = cubic.pointOnCurve(0)
                    const p1 = cubic.pointOnCurve(1)
                    const pt = cubic.pointOnCurve(t)

                    expect(p0.x).toBeCloseTo(cubic.anchor0X, 9)
                    expect(p0.y).toBeCloseTo(cubic.anchor0Y, 9)
                    expect(p1.x).toBeCloseTo(cubic.anchor1X, 9)
                    expect(p1.y).toBeCloseTo(cubic.anchor1Y, 9)
                    expect(Number.isFinite(pt.x)).toBe(true)
                    expect(Number.isFinite(pt.y)).toBe(true)
                }),
                { numRuns: 100 },
            )
        })

        it('property: de Casteljau subdivision equivalence', () => {
            fc.assert(
                fc.property(ArbitraryCubic, UnitT, UnitT, (cubic, splitT, u) => {
                    const [first, second] = cubic.split(splitT)
                    const pFirst = first.pointOnCurve(u)
                    const pOrigFirst = cubic.pointOnCurve(splitT * u)
                    const pSecond = second.pointOnCurve(u)
                    const pOrigSecond = cubic.pointOnCurve(splitT + (1 - splitT) * u)

                    expect(Math.hypot(pFirst.x - pOrigFirst.x, pFirst.y - pOrigFirst.y)).toBeLessThan(1e-6)
                    expect(Math.hypot(pSecond.x - pOrigSecond.x, pSecond.y - pOrigSecond.y)).toBeLessThan(1e-6)
                }),
                { numRuns: 100 },
            )
        })

        it('property: affine transform linearity and invertibility', () => {
            const NonZeroScale = fc.double({ min: 0.1, max: 10, noNaN: true, noDefaultInfinity: true })
            fc.assert(
                fc.property(
                    ArbitraryCubic,
                    UnitT,
                    NonZeroScale,
                    NonZeroScale,
                    FiniteCoord,
                    FiniteCoord,
                    fc.double({ min: -Math.PI, max: Math.PI, noNaN: true, noDefaultInfinity: true }),
                    (cubic, t, sx, sy, tx, ty, angle) => {
                        const cos = Math.cos(angle)
                        const sin = Math.sin(angle)
                        const forward = (p: { x: number; y: number }) =>
                            point((p.x * cos - p.y * sin) * sx + tx, (p.x * sin + p.y * cos) * sy + ty)
                        const inverse = (p: { x: number; y: number }) => {
                            const ux = (p.x - tx) / sx
                            const uy = (p.y - ty) / sy
                            return point(ux * cos + uy * sin, -ux * sin + uy * cos)
                        }

                        const transformed = cubic.transformed(forward)
                        const roundTripped = transformed.transformed(inverse)

                        const directPoint = forward(cubic.pointOnCurve(t))
                        const curvePoint = transformed.pointOnCurve(t)
                        expect(Math.hypot(directPoint.x - curvePoint.x, directPoint.y - curvePoint.y)).toBeLessThan(1e-4)

                        for (let i = 0; i < 8; i++) {
                            expect(roundTripped.points[i]).toBeCloseTo(cubic.points[i], 4)
                        }
                    },
                ),
                { numRuns: 80 },
            )
        })

        it('property: exact bounds enclose curve points and never exceed approximate hull', () => {
            fc.assert(
                fc.property(ArbitraryCubic, UnitT, (cubic, t) => {
                    const exact = new Float64Array(4)
                    const approx = new Float64Array(4)
                    cubic.calculateBounds(exact, false)
                    cubic.calculateBounds(approx, true)

                    for (let i = 0; i < 4; i++) {
                        expect(Number.isFinite(exact[i])).toBe(true)
                        expect(Number.isFinite(approx[i])).toBe(true)
                    }

                    expect(exact[0]).toBeGreaterThanOrEqual(approx[0] - 1e-6)
                    expect(exact[1]).toBeGreaterThanOrEqual(approx[1] - 1e-6)
                    expect(exact[2]).toBeLessThanOrEqual(approx[2] + 1e-6)
                    expect(exact[3]).toBeLessThanOrEqual(approx[3] + 1e-6)

                    if (!cubic.zeroLength()) {
                        const p = cubic.pointOnCurve(t)
                        expect(p.x).toBeGreaterThanOrEqual(exact[0] - 1e-6)
                        expect(p.x).toBeLessThanOrEqual(exact[2] + 1e-6)
                        expect(p.y).toBeGreaterThanOrEqual(exact[1] - 1e-6)
                        expect(p.y).toBeLessThanOrEqual(exact[3] + 1e-6)
                    }
                }),
                { numRuns: 100 },
            )
        })

        it('property: reverse parameterizes the curve in reverse', () => {
            fc.assert(
                fc.property(ArbitraryCubic, UnitT, (cubic, t) => {
                    const reversed = cubic.reverse()
                    const pRev = reversed.pointOnCurve(t)
                    const pOrig = cubic.pointOnCurve(1 - t)
                    expect(Math.hypot(pRev.x - pOrig.x, pRev.y - pOrig.y)).toBeLessThan(1e-6)
                }),
                { numRuns: 80 },
            )
        })
    })
})
