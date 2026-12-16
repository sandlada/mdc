/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it, vi } from 'vitest'
import { EdgeSlideMotion } from './motion'

const createFakeElement = (animate: HTMLElement['animate']): HTMLElement =>
    Object.assign(Object.create(null), { animate })

const createFakeAnimation = () => {
    const deferred = Promise.withResolvers<Animation>()
    const cancel = vi.fn()
    const animation: Animation = Object.assign(Object.create(null), {
        finished: deferred.promise,
        cancel,
    })
    return { animation, deferred, cancel }
}

describe('EdgeSlideMotion', () => {
    it('returns early when inner element is null', async () => {
        const motion = new EdgeSlideMotion()
        const hostAnimate = vi.fn<HTMLElement['animate']>()
        const host = createFakeElement(hostAnimate)

        await motion.play(host, null, [], [], {})
        expect(hostAnimate).not.toHaveBeenCalled()
    })

    it('plays host and inner animations and resolves when both finish', async () => {
        const motion = new EdgeSlideMotion()
        const hostAnim = createFakeAnimation()
        const innerAnim = createFakeAnimation()
        const host = createFakeElement(vi.fn(() => hostAnim.animation))
        const inner = createFakeElement(vi.fn(() => innerAnim.animation))
        const hostFrames: Keyframe[] = [{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }]
        const innerFrames: Keyframe[] = [{ transform: 'translateX(-100%)' }, { transform: 'translateX(0)' }]
        const options: KeyframeAnimationOptions = { duration: 200 }

        let resolved = false
        const playing = motion.play(host, inner, hostFrames, innerFrames, options).then(() => { resolved = true })
        await Promise.resolve()
        expect(resolved).toBe(false)

        hostAnim.deferred.resolve(hostAnim.animation)
        innerAnim.deferred.resolve(innerAnim.animation)
        await playing
        expect(resolved).toBe(true)
    })

    it('swallows AbortError when stop() cancels host and inner animations', async () => {
        const motion = new EdgeSlideMotion()
        const hostAnim = createFakeAnimation()
        const innerAnim = createFakeAnimation()
        hostAnim.cancel.mockImplementation(() => {
            hostAnim.deferred.reject(new DOMException('Aborted', 'AbortError'))
        })
        innerAnim.cancel.mockImplementation(() => {
            innerAnim.deferred.reject(new DOMException('Aborted', 'AbortError'))
        })

        const host = createFakeElement(vi.fn(() => hostAnim.animation))
        const inner = createFakeElement(vi.fn(() => innerAnim.animation))

        const playing = motion.play(host, inner, [], [], {})
        motion.stop()

        expect(hostAnim.cancel).toHaveBeenCalledTimes(1)
        expect(innerAnim.cancel).toHaveBeenCalledTimes(1)
        await expect(playing).resolves.toBeUndefined()
    })

    it('rethrows non-AbortError from host or inner animation', async () => {
        const motion = new EdgeSlideMotion()
        const hostAnim = createFakeAnimation()
        const innerAnim = createFakeAnimation()
        const host = createFakeElement(vi.fn(() => hostAnim.animation))
        const inner = createFakeElement(vi.fn(() => innerAnim.animation))

        // ContentMotion also attaches a detached finished listener that rethrows non-AbortError
        const suppressed: unknown[] = []
        const onUnhandled = (reason: unknown) => { suppressed.push(reason) }
        const nodeProcess = (globalThis as {
            process?: {
                on: (event: string, listener: (reason: unknown) => void) => void
                off: (event: string, listener: (reason: unknown) => void) => void
            }
        }).process
        nodeProcess?.on('unhandledRejection', onUnhandled)
        try {
            const playingHostErr = motion.play(host, inner, [], [], {})
            hostAnim.deferred.reject(new Error('host failed'))
            innerAnim.deferred.resolve(innerAnim.animation)
            await expect(playingHostErr).rejects.toThrow('host failed')

            const hostAnim2 = createFakeAnimation()
            const innerAnim2 = createFakeAnimation()
            const host2 = createFakeElement(vi.fn(() => hostAnim2.animation))
            const inner2 = createFakeElement(vi.fn(() => innerAnim2.animation))

            const playingInnerErr = motion.play(host2, inner2, [], [], {})
            hostAnim2.deferred.resolve(hostAnim2.animation)
            innerAnim2.deferred.reject(new Error('inner failed'))
            await expect(playingInnerErr).rejects.toThrow('inner failed')
            await new Promise((r) => setTimeout(r, 10))
            expect(suppressed).toHaveLength(2)
        } finally {
            nodeProcess?.off('unhandledRejection', onUnhandled)
        }
    })
})
