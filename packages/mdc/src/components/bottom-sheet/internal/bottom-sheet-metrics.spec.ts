/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import {
    computeBottomSheetScrimOpacity,
    resolveBottomSheetDetentMetrics,
    resolveBottomSheetDragTarget,
} from './bottom-sheet-metrics'

describe('resolveBottomSheetDetentMetrics', () => {
    describe('viewport maxFull calculation', () => {
        it('uses vh - 72 ceiling for narrow viewports (<= 640px)', () => {
            const narrow = resolveBottomSheetDetentMetrics({
                viewportWidth: 375,
                viewportHeight: 800,
                containerHeight: 728,
                multiDetent: true,
            })
            expect(narrow.maxFull).toBe(728)

            const boundary = resolveBottomSheetDetentMetrics({
                viewportWidth: 640,
                viewportHeight: 800,
                containerHeight: 728,
                multiDetent: true,
            })
            expect(boundary.maxFull).toBe(728)
        })

        it('uses vh - 56 ceiling for wide viewports (> 640px)', () => {
            const wide = resolveBottomSheetDetentMetrics({
                viewportWidth: 641,
                viewportHeight: 800,
                containerHeight: 744,
                multiDetent: true,
            })
            expect(wide.maxFull).toBe(744)
        })

        it('caps maxFull at 0.96 * vh on tall viewports', () => {
            const tallNarrow = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 2000,
                containerHeight: 1920,
                multiDetent: true,
            })
            expect(tallNarrow.maxFull).toBe(1920)

            const tallWide = resolveBottomSheetDetentMetrics({
                viewportWidth: 1024,
                viewportHeight: 2000,
                containerHeight: 1920,
                multiDetent: true,
            })
            expect(tallWide.maxFull).toBe(1920)
        })

        it('respects maxHeight override when smaller than viewport ceiling', () => {
            const metrics = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 800,
                containerHeight: 500,
                multiDetent: true,
                maxHeight: 500,
            })
            expect(metrics.maxFull).toBe(500)
            expect(metrics.maxPeek).toBe(320)
            expect(metrics.fullHeight).toBe(500)
            expect(metrics.peekHeight).toBe(320)
            expect(metrics.deltaH).toBe(180)
            expect(metrics.hasPeek).toBe(true)
        })

        it('clamps maxPeek to maxFull when maxHeight is smaller than default maxPeek', () => {
            const metrics = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 800,
                containerHeight: 250,
                multiDetent: true,
                maxHeight: 250,
            })
            expect(metrics.maxFull).toBe(250)
            expect(metrics.maxPeek).toBe(250)
            expect(metrics.peekHeight).toBe(250)
            expect(metrics.deltaH).toBe(0)
            expect(metrics.hasPeek).toBe(false)
        })
    })

    describe('unified full-height peekHeight, deltaH, and hasPeek', () => {
        it('returns deltaH = 0, hasPeek = false, and equal peekHeight/fullHeight for 2-stage sheets', () => {
            const metrics = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 800,
                containerHeight: 280,
                multiDetent: false,
            })
            expect(metrics.peekHeight).toBe(280)
            expect(metrics.fullHeight).toBe(280)
            expect(metrics.deltaH).toBe(0)
            expect(metrics.hasPeek).toBe(false)
        })

        it('degrades to 2-stage when natural containerHeight <= maxPeek', () => {
            const metrics = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 800,
                containerHeight: 280,
                multiDetent: true,
            })
            expect(metrics.maxPeek).toBe(320)
            expect(metrics.fullHeight).toBe(280)
            expect(metrics.peekHeight).toBe(280)
            expect(metrics.deltaH).toBe(0)
            expect(metrics.hasPeek).toBe(false)
        })

        it('computes unified peekHeight and deltaH regardless of current detent', () => {
            const metrics = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 800,
                containerHeight: 700,
                multiDetent: true,
            })
            expect(metrics.maxPeek).toBe(320)
            expect(metrics.fullHeight).toBe(700)
            expect(metrics.peekHeight).toBe(320)
            expect(metrics.deltaH).toBe(380)
            expect(metrics.hasPeek).toBe(true)
        })

        it('uses headerAndHandleHeight directly when < maxPeek so only the peek bar is visible', () => {
            const metrics = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 800,
                containerHeight: 700,
                multiDetent: true,
                headerAndHandleHeight: 120,
            })
            expect(metrics.maxPeek).toBe(320)
            expect(metrics.fullHeight).toBe(700)
            expect(metrics.peekHeight).toBe(120)
            expect(metrics.deltaH).toBe(580)
            expect(metrics.hasPeek).toBe(true)
        })

        it('falls back to maxPeek when headerAndHandleHeight is omitted or 0', () => {
            const omitted = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 800,
                containerHeight: 700,
                multiDetent: true,
            })
            expect(omitted.maxPeek).toBe(320)
            expect(omitted.peekHeight).toBe(320)
            expect(omitted.deltaH).toBe(380)

            const zero = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 800,
                containerHeight: 700,
                multiDetent: true,
                headerAndHandleHeight: 0,
            })
            expect(zero.peekHeight).toBe(320)
            expect(zero.deltaH).toBe(380)
        })

        it('protects headerAndHandleHeight when larger than maxPeek', () => {
            const metrics = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 800,
                containerHeight: 700,
                multiDetent: true,
                headerAndHandleHeight: 360,
            })
            expect(metrics.maxPeek).toBe(320)
            expect(metrics.fullHeight).toBe(700)
            expect(metrics.peekHeight).toBe(360)
            expect(metrics.deltaH).toBe(340)
            expect(metrics.hasPeek).toBe(true)
        })

        it('uses maxPeekOverride when provided', () => {
            const metrics = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 800,
                containerHeight: 700,
                multiDetent: true,
                maxPeekOverride: 240,
            })
            expect(metrics.maxPeek).toBe(240)
            expect(metrics.peekHeight).toBe(240)
            expect(metrics.deltaH).toBe(460)
            expect(metrics.hasPeek).toBe(true)
        })

        it('clamps peekHeight to containerHeight when headerAndHandleHeight exceeds containerHeight', () => {
            const metrics = resolveBottomSheetDetentMetrics({
                viewportWidth: 400,
                viewportHeight: 800,
                containerHeight: 200,
                multiDetent: true,
                headerAndHandleHeight: 350,
            })
            expect(metrics.peekHeight).toBe(200)
            expect(metrics.deltaH).toBe(0)
            expect(metrics.hasPeek).toBe(false)
        })
    })
})

describe('resolveBottomSheetDragTarget', () => {
    const base3Stage = {
        fullHeight: 700,
        peekHeight: 300,
        deltaH: 400,
    }

    describe('3-stage continuous drag from full (startY = 0)', () => {
        it('snaps back to full on sub-threshold downward nudge', () => {
            const result = resolveBottomSheetDragTarget({
                ...base3Stage,
                startY: 0,
                y: 60, // < max(40, 400 * 0.25) = 100
                velocity: 0.1,
                initialDetent: 'full',
            })
            expect(result).toEqual({ target: 'full', reason: 'distance' })
        })

        it('snaps to peek on moderate downward drag past collapse threshold', () => {
            const result = resolveBottomSheetDragTarget({
                ...base3Stage,
                startY: 0,
                y: 120, // >= 100, < deltaH + closeThreshold (475)
                velocity: 0.1,
                initialDetent: 'full',
            })
            expect(result).toEqual({ target: 'peek', reason: 'distance' })
        })

        it('commits closed directly on deep continuous downward drag past peek close threshold', () => {
            const result = resolveBottomSheetDragTarget({
                ...base3Stage,
                startY: 0,
                y: 480, // >= 400 + max(30, 300 * 0.25) = 475
                velocity: 0.2,
                initialDetent: 'full',
            })
            expect(result).toEqual({ target: 'closed', reason: 'distance' })
        })

        it('snaps to peek on normal downward flick above full', () => {
            const result = resolveBottomSheetDragTarget({
                ...base3Stage,
                startY: 0,
                y: 80,
                velocity: 0.9, // 0.5 < v <= 1.4, y < deltaH
                initialDetent: 'full',
            })
            expect(result).toEqual({ target: 'peek', reason: 'velocity' })
        })

        it('commits closed directly on fast downward flick (> 1.4 px/ms) from full', () => {
            const result = resolveBottomSheetDragTarget({
                ...base3Stage,
                startY: 0,
                y: 80,
                velocity: 1.5,
                initialDetent: 'full',
            })
            expect(result).toEqual({ target: 'closed', reason: 'velocity' })
        })

        it('snaps to peek on normal downward flick when released at or slightly past deltaH (< deltaH + closeThreshold)', () => {
            const atPeek = resolveBottomSheetDragTarget({
                ...base3Stage,
                startY: 0,
                y: 400, // deltaH
                velocity: 0.8,
                initialDetent: 'full',
            })
            expect(atPeek).toEqual({ target: 'peek', reason: 'velocity' })

            const slightlyPastPeek = resolveBottomSheetDragTarget({
                ...base3Stage,
                startY: 0,
                y: 420, // deltaH + 20 (< 400 + 75 = 475)
                velocity: 0.8,
                initialDetent: 'full',
            })
            expect(slightlyPastPeek).toEqual({ target: 'peek', reason: 'velocity' })
        })

        it('commits closed on normal downward flick when dragged deep into close zone (>= deltaH + closeThreshold)', () => {
            const result = resolveBottomSheetDragTarget({
                ...base3Stage,
                startY: 0,
                y: 475, // deltaH + closeThreshold (400 + 75)
                velocity: 0.8,
                initialDetent: 'full',
            })
            expect(result).toEqual({ target: 'closed', reason: 'velocity' })
        })
    })

    describe('3-stage continuous drag from peek (startY = 400)', () => {
        it('snaps back to peek on sub-threshold upward nudge', () => {
            const result = resolveBottomSheetDragTarget({
                ...base3Stage,
                startY: 400,
                y: 340, // > 400 - 100 = 300
                velocity: -0.1,
                initialDetent: 'peek',
            })
            expect(result).toEqual({ target: 'peek', reason: 'distance' })
        })

        it('snaps to full on upward drag past expand threshold', () => {
            const result = resolveBottomSheetDragTarget({
                ...base3Stage,
                startY: 400,
                y: 280, // <= 400 - 100 = 300
                velocity: -0.2,
                initialDetent: 'peek',
            })
            expect(result).toEqual({ target: 'full', reason: 'distance' })
        })

        it('snaps to full on upward flick from peek', () => {
            const result = resolveBottomSheetDragTarget({
                ...base3Stage,
                startY: 400,
                y: 360,
                velocity: -0.8,
                initialDetent: 'peek',
            })
            expect(result).toEqual({ target: 'full', reason: 'velocity' })
        })

        it('snaps back to peek on sub-threshold downward nudge', () => {
            const result = resolveBottomSheetDragTarget({
                ...base3Stage,
                startY: 400,
                y: 450, // < 400 + 75 = 475
                velocity: 0.1,
                initialDetent: 'peek',
            })
            expect(result).toEqual({ target: 'peek', reason: 'distance' })
        })

        it('commits closed on downward drag past close threshold', () => {
            const result = resolveBottomSheetDragTarget({
                ...base3Stage,
                startY: 400,
                y: 480, // >= 475
                velocity: 0.1,
                initialDetent: 'peek',
            })
            expect(result).toEqual({ target: 'closed', reason: 'distance' })
        })

        it('commits closed on downward flick from peek', () => {
            const result = resolveBottomSheetDragTarget({
                ...base3Stage,
                startY: 400,
                y: 420,
                velocity: 0.7,
                initialDetent: 'peek',
            })
            expect(result).toEqual({ target: 'closed', reason: 'velocity' })
        })
    })

    describe('reversal below peek (y > deltaH) with upward flick', () => {
        it('snaps back to peek on moderate upward flick when below peek', () => {
            const result = resolveBottomSheetDragTarget({
                ...base3Stage,
                startY: 400,
                y: 460,
                velocity: -0.8, // -1.4 <= v < -0.5, y > deltaH
                initialDetent: 'peek',
            })
            expect(result).toEqual({ target: 'peek', reason: 'velocity' })
        })

        it('snaps all the way to full on fast upward flick (< -1.4 px/ms) even when below peek', () => {
            const result = resolveBottomSheetDragTarget({
                ...base3Stage,
                startY: 400,
                y: 460,
                velocity: -1.6,
                initialDetent: 'peek',
            })
            expect(result).toEqual({ target: 'full', reason: 'velocity' })
        })
    })

    describe('2-stage sheet (deltaH === 0)', () => {
        const twoStage = {
            fullHeight: 300,
            peekHeight: 300,
            deltaH: 0,
        }

        it('snaps back to full on sub-threshold downward drag', () => {
            const result = resolveBottomSheetDragTarget({
                ...twoStage,
                startY: 0,
                y: 50, // < max(40, 300 * 0.25) = 75
                velocity: 0.1,
                initialDetent: 'full',
            })
            expect(result).toEqual({ target: 'full', reason: 'distance' })
        })

        it('commits closed on downward drag past threshold', () => {
            const result = resolveBottomSheetDragTarget({
                ...twoStage,
                startY: 0,
                y: 80, // >= 75
                velocity: 0.1,
                initialDetent: 'full',
            })
            expect(result).toEqual({ target: 'closed', reason: 'distance' })
        })

        it('commits closed on downward flick', () => {
            const result = resolveBottomSheetDragTarget({
                ...twoStage,
                startY: 0,
                y: 20,
                velocity: 0.6,
                initialDetent: 'full',
            })
            expect(result).toEqual({ target: 'closed', reason: 'velocity' })
        })

        it('snaps back to full on upward flick', () => {
            const result = resolveBottomSheetDragTarget({
                ...twoStage,
                startY: 0,
                y: 100,
                velocity: -0.6,
                initialDetent: 'full',
            })
            expect(result).toEqual({ target: 'full', reason: 'velocity' })
        })
    })
})

describe('computeBottomSheetScrimOpacity', () => {
    it('keeps scrim at 0.32 for y <= deltaH in 3-stage mode', () => {
        expect(computeBottomSheetScrimOpacity(-20, 400, 300, 700)).toBeCloseTo(0.32)
        expect(computeBottomSheetScrimOpacity(0, 400, 300, 700)).toBeCloseTo(0.32)
        expect(computeBottomSheetScrimOpacity(200, 400, 300, 700)).toBeCloseTo(0.32)
        expect(computeBottomSheetScrimOpacity(400, 400, 300, 700)).toBeCloseTo(0.32)
    })

    it('interpolates scrim smoothly from 0.32 to 0 between deltaH and fullHeight in 3-stage mode', () => {
        expect(computeBottomSheetScrimOpacity(550, 400, 300, 700)).toBeCloseTo(0.16)
        expect(computeBottomSheetScrimOpacity(700, 400, 300, 700)).toBeCloseTo(0)
        expect(computeBottomSheetScrimOpacity(800, 400, 300, 700)).toBeCloseTo(0)
    })

    it('interpolates scrim from 0.32 to 0 across [0, fullHeight] in 2-stage mode (deltaH = 0)', () => {
        expect(computeBottomSheetScrimOpacity(-10, 0, 300, 300)).toBeCloseTo(0.32)
        expect(computeBottomSheetScrimOpacity(0, 0, 300, 300)).toBeCloseTo(0.32)
        expect(computeBottomSheetScrimOpacity(150, 0, 300, 300)).toBeCloseTo(0.16)
        expect(computeBottomSheetScrimOpacity(300, 0, 300, 300)).toBeCloseTo(0)
        expect(computeBottomSheetScrimOpacity(400, 0, 300, 300)).toBeCloseTo(0)
    })
})
