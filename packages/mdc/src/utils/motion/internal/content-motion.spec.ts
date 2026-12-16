/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it, vi } from 'vitest'
import { ContentMotion } from './content-motion'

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

describe('ContentMotion', () => {
    it('tracks active state through play() and completion', async () => {
        const motion = new ContentMotion()
        expect(motion.active).toBe(false)
        // cancel() when idle is a no-op
        motion.cancel()
        expect(motion.active).toBe(false)

        const first = createFakeAnimation()
        const target = createFakeElement(vi.fn(() => first.animation))
        const frames: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }]
        const opts: KeyframeAnimationOptions = { duration: 150 }

        const returned = motion.play(target, frames, opts)
        expect(returned).toBe(first.animation)
        expect(motion.active).toBe(true)

        first.deferred.resolve(first.animation)
        await Promise.resolve()
        await Promise.resolve()
        expect(motion.active).toBe(false)
    })

    it('cancels previous animation on re-play and ignores stale rejection', async () => {
        const motion = new ContentMotion()
        const first = createFakeAnimation()
        const second = createFakeAnimation()
        const animate = vi.fn<HTMLElement['animate']>()
            .mockReturnValueOnce(first.animation)
            .mockReturnValueOnce(second.animation)
        const target = createFakeElement(animate)

        motion.play(target, [], {})
        expect(motion.active).toBe(true)

        motion.play(target, [], {})
        expect(first.cancel).toHaveBeenCalledTimes(1)
        expect(motion.active).toBe(true)

        // Stale resolution from replaced first animation must not clear second
        first.deferred.resolve(first.animation)
        await Promise.resolve()
        await Promise.resolve()
        expect(motion.active).toBe(true)

        // Stale rejection from a replaced animation must not clear active animation
        const third = createFakeAnimation()
        animate.mockReturnValueOnce(third.animation)
        motion.play(target, [], {})
        second.deferred.reject(new Error('stale error'))
        await Promise.resolve()
        await Promise.resolve()
        expect(motion.active).toBe(true)

        // AbortError on active animation clears active state without throwing
        const abortErr = new DOMException('Aborted', 'AbortError')
        third.deferred.reject(abortErr)
        await Promise.resolve()
        await Promise.resolve()
        expect(motion.active).toBe(false)
    })

    it('rethrows non-AbortError from active animation rejection after clearing active', async () => {
        const motion = new ContentMotion()
        const fake = createFakeAnimation()
        const target = createFakeElement(vi.fn(() => fake.animation))

        motion.play(target, [], {})
        expect(motion.active).toBe(true)

        const errors: unknown[] = []
        const onUnhandled = (reason: unknown) => { errors.push(reason) }
        const nodeProcess = (globalThis as {
            process?: {
                on: (event: string, listener: (reason: unknown) => void) => void
                off: (event: string, listener: (reason: unknown) => void) => void
            }
        }).process
        nodeProcess?.on('unhandledRejection', onUnhandled)
        try {
            fake.deferred.reject(new Error('boom'))
            await new Promise((r) => setTimeout(r, 10))
            expect(motion.active).toBe(false)
            expect(errors).toHaveLength(1)
            expect((errors[0] as Error).message).toBe('boom')
        } finally {
            nodeProcess?.off('unhandledRejection', onUnhandled)
        }
    })
})
