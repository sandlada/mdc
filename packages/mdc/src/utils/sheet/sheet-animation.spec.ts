/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest'
import {
    readTranslateAxis,
    runSheetAnimation,
    SheetScrimOpacityPeak,
    waitForSheetTransitions,
} from './sheet-animation'

describe('SheetScrimOpacityPeak', () => {
    it('equals 0.32 per MD3 specification', () => {
        expect(SheetScrimOpacityPeak).toBe(0.32)
    })
})

describe('readTranslateAxis', () => {
    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('reads tx for axis "x" and ty for axis "y" from computed 2D and 3D transform matrices', () => {
        vi.stubGlobal('getComputedStyle', vi.fn(() => ({
            transform: 'matrix(1, 0, 0, 1, 42.5, -18)',
        })))

        const el = {} as HTMLElement
        expect(readTranslateAxis('x')(el)).toBeCloseTo(42.5)
        expect(readTranslateAxis('y')(el)).toBeCloseTo(-18)

        vi.stubGlobal('getComputedStyle', vi.fn(() => ({
            transform: 'matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 24, -12, 0, 1)',
        })))
        expect(readTranslateAxis('x')(el)).toBeCloseTo(24)
        expect(readTranslateAxis('y')(el)).toBeCloseTo(-12)
    })

    it('returns 0 when transform is "none" or empty', () => {
        vi.stubGlobal('getComputedStyle', vi.fn(() => ({ transform: 'none' })))
        expect(readTranslateAxis('x')({} as HTMLElement)).toBe(0)
        expect(readTranslateAxis('y')({} as HTMLElement)).toBe(0)
    })

    it('throws on invalid axis', () => {
        expect(() => readTranslateAxis('z' as 'x')).toThrow()
    })
})

describe('runSheetAnimation', () => {
    const createAnimatable = () => {
        const animations: Array<{
            cancel: ReturnType<typeof vi.fn>
            finished: Promise<void>
            finish: () => void
        }> = []
        const el = {
            animate: vi.fn(() => {
                let resolveFinished!: () => void
                let rejectFinished!: (err: Error) => void
                const finished = new Promise<void>((res, rej) => {
                    resolveFinished = res
                    rejectFinished = rej
                })
                const anim = {
                    finished,
                    cancel: vi.fn(() => rejectFinished(new DOMException('Aborted', 'AbortError'))),
                    finish: () => resolveFinished(),
                }
                animations.push(anim)
                return anim
            }),
        } as unknown as HTMLElement
        return { el, animations }
    }

    it('skips animating when quick is true', async () => {
        const container = createAnimatable()
        const scrim = createAnimatable()

        await runSheetAnimation({
            container: container.el,
            scrim: scrim.el,
            isModal: true,
            quick: true,
            animation: {
                container: [[[{ opacity: 0 }, { opacity: 1 }], { duration: 300 }]],
                scrim: [[[{ opacity: 0 }, { opacity: 0.32 }], { duration: 300 }]],
            },
        })

        expect(container.el.animate).not.toHaveBeenCalled()
        expect(scrim.el.animate).not.toHaveBeenCalled()
    })

    it('animates container only for standard variant, and both container + scrim for modal', async () => {
        const container = createAnimatable()
        const scrim = createAnimatable()

        const standardPromise = runSheetAnimation({
            container: container.el,
            scrim: scrim.el,
            isModal: false,
            quick: false,
            animation: {
                container: [[[{ transform: 'translateX(100px)' }, { transform: 'translateX(0)' }], { duration: 300 }]],
                scrim: [[[{ opacity: 0 }, { opacity: 0.32 }], { duration: 300 }]],
            },
        })
        expect(container.el.animate).toHaveBeenCalledTimes(1)
        expect(scrim.el.animate).not.toHaveBeenCalled()
        container.animations[0].finish()
        await standardPromise

        const modalPromise = runSheetAnimation({
            container: container.el,
            scrim: scrim.el,
            isModal: true,
            quick: false,
            animation: {
                container: [[[{ transform: 'translateX(100px)' }, { transform: 'translateX(0)' }], { duration: 300 }]],
                scrim: [[[{ opacity: 0 }, { opacity: 0.32 }], { duration: 300 }]],
            },
        })
        expect(container.el.animate).toHaveBeenCalledTimes(2)
        expect(scrim.el.animate).toHaveBeenCalledTimes(1)
        container.animations[1].finish()
        scrim.animations[0].finish()
        await modalPromise
    })

    it('cancels running animations and resolves cleanly when AbortController aborts', async () => {
        const container = createAnimatable()
        const scrim = createAnimatable()
        const controller = new AbortController()

        const promise = runSheetAnimation({
            container: container.el,
            scrim: scrim.el,
            isModal: true,
            quick: false,
            signal: controller.signal,
            animation: {
                container: [[[{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], { duration: 500 }]],
                scrim: [[[{ opacity: 0 }, { opacity: 0.32 }], { duration: 500 }]],
            },
        })

        controller.abort()
        await expect(promise).resolves.toBeUndefined()
        expect(container.animations[0].cancel).toHaveBeenCalledTimes(1)
        expect(scrim.animations[0].cancel).toHaveBeenCalledTimes(1)
    })

    it('cleans up abort listener on completion and rethrows non-AbortError failures', async () => {
        const controller = new AbortController()
        const removeSpy = vi.spyOn(controller.signal, 'removeEventListener')
        const unexpected = new Error('boom')
        const el = {
            animate: vi.fn(() => ({
                finished: Promise.reject(unexpected),
                cancel: vi.fn(),
            })),
        } as unknown as HTMLElement

        await expect(runSheetAnimation({
            container: el,
            scrim: null,
            isModal: false,
            quick: false,
            signal: controller.signal,
            animation: {
                container: [[[{ opacity: 0 }, { opacity: 1 }], { duration: 100 }]],
            },
        })).rejects.toThrow('boom')
        expect(removeSpy).toHaveBeenCalledWith('abort', expect.any(Function))
    })
})

describe('waitForSheetTransitions', () => {
    it('awaits all active animations on dialog and scrim and swallows AbortError', async () => {
        let resolveA!: () => void
        let rejectB!: (err: Error) => void
        const animA = { finished: new Promise<void>((res) => { resolveA = res }) }
        const animB = { finished: new Promise<void>((_res, rej) => { rejectB = rej }) }

        const dialog = {
            getAnimations: vi.fn(() => [animA]),
        } as unknown as Element
        const scrim = {
            getAnimations: vi.fn(() => [animB]),
        } as unknown as Element

        let settled = false
        const p = waitForSheetTransitions(dialog, scrim).then(() => {
            settled = true
        })

        expect(settled).toBe(false)
        resolveA()
        rejectB(new DOMException('Canceled', 'AbortError'))
        await p
        expect(settled).toBe(true)
    })

    it('resolves immediately when elements are null or have no animations', async () => {
        await expect(waitForSheetTransitions(null, null)).resolves.toBeUndefined()
    })
})
