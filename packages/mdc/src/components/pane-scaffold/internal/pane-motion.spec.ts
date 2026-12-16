/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import fc from 'fast-check'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PaneScaffoldRole } from '../pane-scaffold.interface'
import {
    animatePaneBounds,
    animatePaneDeparture,
    capturePaneMotion,
    interpolatePaneBounds,
    paneRectanglesFromTracks,
    type PaneMotionBounds,
    type PaneRectangle,
} from './pane-motion'

const asShadowRoot = (partial: Partial<ShadowRoot>): ShadowRoot => partial as ShadowRoot
const asHTMLElement = (partial: Partial<HTMLElement>): HTMLElement => partial as HTMLElement
const asDOMRect = (rect: { left: number; top: number; width: number; height: number }): DOMRect =>
    ({
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        right: rect.left + rect.width,
        bottom: rect.top + rect.height,
        x: rect.left,
        y: rect.top,
        toJSON: () => rect,
    }) as DOMRect

afterEach(() => {
    vi.unstubAllGlobals()
})

describe('pane-motion', () => {
    describe('paneRectanglesFromTracks', () => {
        it('computes LTR rectangles and omits zero-width or negative-width panes', () => {
            const roles = [PaneScaffoldRole.List, PaneScaffoldRole.Detail, PaneScaffoldRole.Extra] as const
            const map = paneRectanglesFromTracks(1000, 600, false)([16, 300, 24, 0, 12, 400], roles)

            expect(map.get(PaneScaffoldRole.List)).toEqual({ left: 16, top: 0, width: 300, height: 600 })
            expect(map.has(PaneScaffoldRole.Detail)).toBe(false)
            expect(map.get(PaneScaffoldRole.Extra)).toEqual({ left: 352, top: 0, width: 400, height: 600 })
        })

        it('mirrors rectangles horizontally when rtl = true', () => {
            const roles = [PaneScaffoldRole.List, PaneScaffoldRole.Detail] as const
            const map = paneRectanglesFromTracks(1000, 720, true)([20, 320, 24, 500], roles)

            expect(map.get(PaneScaffoldRole.List)).toEqual({ left: 1000 - 20 - 320, top: 0, width: 320, height: 720 })
            expect(map.get(PaneScaffoldRole.Detail)).toEqual({
                left: 1000 - (20 + 320 + 24) - 500,
                top: 0,
                width: 500,
                height: 720,
            })
        })

        it('returns an empty map when roles is empty', () => {
            expect(paneRectanglesFromTracks(800, 600, false)([], []).size).toBe(0)
        })

        it('property: LTR and RTL tracks are exact horizontal mirror images and non-overlapping', () => {
            const PositiveSize = fc.double({ min: 1, max: 500, noNaN: true, noDefaultInfinity: true })
            const NonNegGap = fc.double({ min: 0, max: 100, noNaN: true, noDefaultInfinity: true })
            const TrackPair = fc.tuple(
                NonNegGap,
                fc.oneof(fc.constant(0), PositiveSize),
            )
            const AllRoles = [PaneScaffoldRole.List, PaneScaffoldRole.Detail, PaneScaffoldRole.Extra] as const

            fc.assert(
                fc.property(
                    fc.tuple(TrackPair, TrackPair, TrackPair),
                    fc.double({ min: 100, max: 2000, noNaN: true, noDefaultInfinity: true }),
                    (pairs, height) => {
                        const tracks = pairs.flat()
                        const totalWidth = tracks.reduce((sum, v) => sum + v, 0) + 50
                        const ltr = paneRectanglesFromTracks(totalWidth, height, false)(tracks, AllRoles)
                        const rtl = paneRectanglesFromTracks(totalWidth, height, true)(tracks, AllRoles)

                        expect(ltr.size).toBe(rtl.size)
                        const ltrRects: PaneRectangle[] = []
                        for (const role of AllRoles) {
                            const l = ltr.get(role)
                            const r = rtl.get(role)
                            if (l && r) {
                                expect(l.width).toBe(r.width)
                                expect(l.height).toBe(height)
                                expect(r.height).toBe(height)
                                expect(l.left + r.left + l.width).toBeCloseTo(totalWidth, 6)
                                ltrRects.push(l)
                            }
                        }

                        for (let i = 1; i < ltrRects.length; i++) {
                            expect(ltrRects[i].left).toBeGreaterThanOrEqual(
                                ltrRects[i - 1].left + ltrRects[i - 1].width - 1e-9,
                            )
                        }
                    },
                ),
                { numRuns: 100 },
            )
        })
    })

    describe('interpolatePaneBounds', () => {
        const FromRect: PaneRectangle = { left: 10, top: 20, width: 200, height: 400 }
        const ToRect: PaneRectangle = { left: 110, top: 70, width: 400, height: 200 }

        it.each([
            { label: 'progress = 0', progress: 0, expected: 'translate(0px, 0px) scale(1, 1)' },
            { label: 'progress = -0', progress: -0, expected: 'translate(0px, 0px) scale(1, 1)' },
            { label: 'progress = 0.5', progress: 0.5, expected: 'translate(50px, 25px) scale(1.5, 0.75)' },
            { label: 'progress = 1', progress: 1, expected: 'translate(100px, 50px) scale(2, 0.5)' },
        ])('computes transform string at $label', ({ progress, expected }) => {
            expect(interpolatePaneBounds(FromRect, ToRect, progress)).toBe(expected)
        })

        it('property: interpolates endpoints accurately and linearly across [0, 1]', () => {
            const Coord = fc.double({ min: -500, max: 500, noNaN: true, noDefaultInfinity: true })
            const Dim = fc.double({ min: 1, max: 1000, noNaN: true, noDefaultInfinity: true })
            const RectArb = fc.record({ left: Coord, top: Coord, width: Dim, height: Dim })

            fc.assert(
                fc.property(
                    RectArb,
                    RectArb,
                    fc.double({ min: 0, max: 1, noNaN: true, noDefaultInfinity: true }),
                    (from, to, progress) => {
                        const result = interpolatePaneBounds(from, to, progress)
                        const match = /^translate\(([^p]+)px, ([^p]+)px\) scale\(([^,]+), ([^)]+)\)$/.exec(result)
                        expect(match).not.toBeNull()
                        const [, xStr, yStr, sxStr, syStr] = match!
                        const x = Number(xStr)
                        const y = Number(yStr)
                        const sx = Number(sxStr)
                        const sy = Number(syStr)

                        expect(x).toBeCloseTo((to.left - from.left) * progress, 6)
                        expect(y).toBeCloseTo((to.top - from.top) * progress, 6)
                        expect(from.width * sx).toBeCloseTo(from.width + (to.width - from.width) * progress, 4)
                        expect(from.height * sy).toBeCloseTo(from.height + (to.height - from.height) * progress, 4)
                    },
                ),
                { numRuns: 100 },
            )
        })
    })

    describe('capturePaneMotion', () => {
        it('captures visible, non-preview, non-zero-sized panes and skips all invalid/hidden ones', () => {
            const visibleRect = asDOMRect({ left: 10, top: 20, width: 300, height: 500 })
            const panes: Record<string, HTMLElement> = {
                'pane-list': asHTMLElement({
                    hidden: false,
                    offsetLeft: 10,
                    offsetTop: 20,
                    offsetWidth: 300,
                    offsetHeight: 500,
                    hasAttribute: () => false,
                    getBoundingClientRect: () => visibleRect,
                }),
                'pane-detail': asHTMLElement({
                    hidden: true,
                    offsetLeft: 0,
                    offsetTop: 0,
                    offsetWidth: 300,
                    offsetHeight: 500,
                    hasAttribute: () => false,
                    getBoundingClientRect: () => visibleRect,
                }),
                'pane-extra': asHTMLElement({
                    hidden: false,
                    offsetLeft: 0,
                    offsetTop: 0,
                    offsetWidth: 300,
                    offsetHeight: 500,
                    hasAttribute: (attr) => attr === 'data-preview-only',
                    getBoundingClientRect: () => visibleRect,
                }),
                'pane-supporting': asHTMLElement({
                    hidden: false,
                    offsetLeft: 0,
                    offsetTop: 0,
                    offsetWidth: 0,
                    offsetHeight: 500,
                    hasAttribute: () => false,
                    getBoundingClientRect: () => visibleRect,
                }),
                'pane-main': asHTMLElement({
                    hidden: false,
                    offsetLeft: 0,
                    offsetTop: 0,
                    offsetWidth: 200,
                    offsetHeight: 0,
                    hasAttribute: () => false,
                    getBoundingClientRect: () => visibleRect,
                }),
            }

            const root = asShadowRoot({
                getElementById: (id: string) => panes[id] ?? null,
            })

            const captured = capturePaneMotion(root, [
                PaneScaffoldRole.List,
                PaneScaffoldRole.Detail,
                PaneScaffoldRole.Extra,
                PaneScaffoldRole.Supporting,
                PaneScaffoldRole.Main,
                PaneScaffoldRole.Feed,
            ])

            expect(captured.size).toBe(1)
            expect(captured.get(PaneScaffoldRole.List)).toEqual({
                left: 10,
                top: 20,
                width: 300,
                height: 500,
                viewport: visibleRect,
            })
        })
    })

    describe('animatePaneBounds', () => {
        const makePrevious = (rect: { left: number; top: number; width: number; height: number }): PaneMotionBounds => ({
            ...rect,
            viewport: asDOMRect(rect),
        })

        it.each([
            {
                label: 'zero target width',
                prev: { left: 0, top: 0, width: 300, height: 500 },
                curr: { left: 100, top: 0, width: 0, height: 500 },
            },
            {
                label: 'zero target height',
                prev: { left: 0, top: 0, width: 300, height: 500 },
                curr: { left: 100, top: 0, width: 300, height: 0 },
            },
            {
                label: 'sub-0.5px delta on all axes',
                prev: { left: 100, top: 50, width: 300, height: 500 },
                curr: { left: 100.4, top: 49.6, width: 300.3, height: 499.7 },
            },
        ])('returns undefined and skips animation for $label', ({ prev, curr }) => {
            const animate = vi.fn()
            const pane = asHTMLElement({
                getBoundingClientRect: () => asDOMRect(curr),
                animate,
            })
            expect(animatePaneBounds(makePrevious(prev))(pane)).toBeUndefined()
            expect(animate).not.toHaveBeenCalled()
        })

        it('animates FLIP transform delta with default and custom timing', () => {
            const fakeAnim = {} as Animation
            const animate = vi.fn(() => fakeAnim)
            const pane = asHTMLElement({
                getBoundingClientRect: () => asDOMRect({ left: 100, top: 40, width: 400, height: 200 }),
                animate,
            })
            const prev = makePrevious({ left: 20, top: 10, width: 200, height: 400 })

            // Default timing
            const animDefault = animatePaneBounds(prev)(pane)
            expect(animDefault).toBe(fakeAnim)
            expect(animate).toHaveBeenLastCalledWith(
                [
                    { transformOrigin: 'top left', transform: 'translate(-80px, -30px) scale(0.5, 2)' },
                    { transformOrigin: 'top left', transform: 'none' },
                ],
                expect.objectContaining({ duration: 250, easing: expect.any(String) }),
            )

            // Custom timing (including reduced-motion 0ms)
            animatePaneBounds(prev, { duration: 0, easing: 'linear' })(pane)
            expect(animate).toHaveBeenLastCalledWith(
                expect.any(Array),
                { duration: 0, easing: 'linear' },
            )
        })
    })

    describe('animatePaneDeparture', () => {
        it.each([
            {
                label: 'center departure with normal duration',
                center: true,
                durationText: '250ms',
                parsedMs: 250,
                translate: '0px',
                expectedStart: { translate: '0px', clipPath: 'inset(0)' },
                expectedEnd: { translate: '0px', clipPath: 'inset(0 50%)' },
            },
            {
                label: 'edge departure with reduced-motion 0ms duration',
                center: false,
                durationText: ' 0ms ',
                parsedMs: 0,
                translate: '-100%',
                expectedStart: { translate: '0px' },
                expectedEnd: { translate: '-100%' },
            },
        ])('builds departure keyframes and parses duration for $label', ({
            center,
            durationText,
            parsedMs,
            translate,
            expectedStart,
            expectedEnd,
        }) => {
            const parseMock = vi.fn((text: string) => ({
                to: (unit: string) => {
                    expect(unit).toBe('ms')
                    expect(text).toBe(durationText.trim())
                    return { value: parsedMs }
                },
            }))
            vi.stubGlobal('CSSNumericValue', { parse: parseMock })
            vi.stubGlobal('getComputedStyle', () => ({
                getPropertyValue: (prop: string) => (prop === '--_pane-motion-duration' ? durationText : ''),
            }))

            const fakeAnim = {} as Animation
            const animate = vi.fn(() => fakeAnim)
            const pane = asHTMLElement({
                style: {
                    getPropertyValue: (prop: string) => (prop === '--_pane-presence-translate' ? translate : ''),
                } as Partial<CSSStyleDeclaration> as CSSStyleDeclaration,
                animate,
            })

            const result = animatePaneDeparture(center)(pane)
            expect(result).toBe(fakeAnim)
            expect(animate).toHaveBeenCalledWith(
                [expectedStart, expectedEnd],
                expect.objectContaining({
                    duration: parsedMs,
                    fill: 'forwards',
                    easing: expect.any(String),
                }),
            )
        })
    })
})
