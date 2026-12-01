/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import { resolveBottomSheetDetentMetrics } from './bottom-sheet-metrics'

describe('resolveBottomSheetDetentMetrics', () => {
    describe('viewport maxFull calculation', () => {
        it('uses vh - 72 ceiling for narrow viewports (<= 640px)', () => {
            const narrow = resolveBottomSheetDetentMetrics({
                viewportWidth: 375,
                viewportHeight: 800,
                containerHeight: 300,
                multiDetent: true,
                detent: 'peek',
            })
            expect(narrow.maxFull).toBe(728)

            const boundary = resolveBottomSheetDetentMetrics({
                viewportWidth: 640,
                viewportHeight: 800,
                containerHeight: 300,
                multiDetent: true,
                detent: 'peek',
            })
            expect(boundary.maxFull).toBe(728)
        })

        it('uses vh - 56 ceiling for wide viewports (> 640px)', () => {
            const wide = resolveBottomSheetDetentMetrics({
                viewportWidth: 641,
                viewportHeight: 800,
                containerHeight: 300,
                multiDetent: true,
                detent: 'peek',
            })
            expect(wide.maxFull).toBe(744)
        })

        it('caps maxFull at 0.96 * vh on tall viewports', () => {
            const tallNarrow = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 2000,
                containerHeight: 300,
                multiDetent: true,
                detent: 'peek',
            })
            expect(tallNarrow.maxFull).toBe(1920)

            const tallWide = resolveBottomSheetDetentMetrics({
                viewportWidth: 1024,
                viewportHeight: 2000,
                containerHeight: 300,
                multiDetent: true,
                detent: 'peek',
            })
            expect(tallWide.maxFull).toBe(1920)
        })
    })

    describe('2-stage vs 3-stage peekHeight and deltaH', () => {
        it('returns deltaH = 0 and equal peekHeight/fullHeight for 2-stage sheets', () => {
            const metrics = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 800,
                containerHeight: 280,
                multiDetent: false,
                detent: 'peek',
            })
            expect(metrics.peekHeight).toBe(280)
            expect(metrics.fullHeight).toBe(280)
            expect(metrics.deltaH).toBe(0)
        })

        it('computes peekHeight and deltaH for 3-stage sheet starting at peek', () => {
            const metrics = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 800,
                containerHeight: 250,
                multiDetent: true,
                detent: 'peek',
            })
            expect(metrics.maxFull).toBe(728)
            expect(metrics.peekHeight).toBe(250)
            expect(metrics.fullHeight).toBe(728)
            expect(metrics.deltaH).toBe(478)
        })

        it('computes peekHeight and deltaH for 3-stage sheet starting at full with headerAndHandleHeight', () => {
            const metrics = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 800,
                containerHeight: 700,
                multiDetent: true,
                detent: 'full',
                headerAndHandleHeight: 360,
            })
            expect(metrics.maxPeek).toBe(320)
            expect(metrics.fullHeight).toBe(700)
            expect(metrics.peekHeight).toBe(360)
            expect(metrics.deltaH).toBe(340)
        })

        it('falls back to maxPeek when headerAndHandleHeight is omitted at full detent', () => {
            const metrics = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 800,
                containerHeight: 700,
                multiDetent: true,
                detent: 'full',
            })
            expect(metrics.maxPeek).toBe(320)
            expect(metrics.fullHeight).toBe(700)
            expect(metrics.peekHeight).toBe(320)
            expect(metrics.deltaH).toBe(380)
        })

        it('clamps peekHeight to containerHeight when container is smaller than maxPeek', () => {
            const metrics = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 800,
                containerHeight: 200,
                multiDetent: true,
                detent: 'full',
                headerAndHandleHeight: 350,
            })
            expect(metrics.peekHeight).toBe(200)
            expect(metrics.deltaH).toBe(0)
        })
    })
})
