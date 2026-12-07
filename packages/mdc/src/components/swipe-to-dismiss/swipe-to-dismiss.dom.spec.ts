// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MDCSwipeToDismiss, SwipeToDismissValue, type SwipeToDismissDirection } from './swipe-to-dismiss'
import './swipe-to-dismiss'

describe('mdc-swipe-to-dismiss (DOM)', () => {
    let container: HTMLElement

    afterEach(() => {
        container?.remove()
    })

    const mount = async (markup: string, width = 400, height = 64): Promise<MDCSwipeToDismiss> => {
        container = document.createElement('div')
        container.innerHTML = markup
        document.body.appendChild(container)
        const el = container.querySelector('mdc-swipe-to-dismiss') as MDCSwipeToDismiss
        await el.updateComplete

        const rect = {
            width,
            height,
            top: 0,
            left: 0,
            right: width,
            bottom: height,
            x: 0,
            y: 0,
            toJSON: () => ({}),
        }
        vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(rect)
        const innerContainer = el.shadowRoot?.querySelector('.container') as HTMLElement
        vi.spyOn(innerContainer, 'getBoundingClientRect').mockReturnValue(rect)
        return el
    }

    const createPointerEvent = (type: string, clientX: number, clientY = 20): PointerEvent =>
        new PointerEvent(type, {
            bubbles: true,
            composed: true,
            cancelable: true,
            isPrimary: true,
            pointerId: 1,
            button: 0,
            clientX,
            clientY,
        })

    const drag = (el: MDCSwipeToDismiss, startX: number, endX: number): void => {
        const fg = el.shadowRoot?.querySelector('.foreground') as HTMLElement
        fg.dispatchEvent(createPointerEvent('pointerdown', startX))
        window.dispatchEvent(createPointerEvent('pointermove', startX + Math.sign(endX - startX) * 10))
        window.dispatchEvent(createPointerEvent('pointermove', endX))
        window.dispatchEvent(createPointerEvent('pointerup', endX))
    }

    it('renders settled state with canonical parts and hidden backgrounds', async () => {
        const el = await mount(`
            <mdc-swipe-to-dismiss quick>
                <span slot="start-background">Archive</span>
                <span slot="end-background">Delete</span>
                <div>Item</div>
            </mdc-swipe-to-dismiss>
        `)
        expect(el.value).toBe(SwipeToDismissValue.Settled)
        expect(el.shadowRoot?.querySelector('[part="container"]')).not.toBeNull()
        expect(el.shadowRoot?.querySelector('[part="foreground"]')).not.toBeNull()
        const startBg = el.shadowRoot?.querySelector('.start-background') as HTMLElement
        const endBg = el.shadowRoot?.querySelector('.end-background') as HTMLElement
        expect(startBg.hidden).toBe(true)
        expect(endBg.hidden).toBe(true)
    })

    it('springs back without dismissing when released below threshold', async () => {
        const el = await mount(`<mdc-swipe-to-dismiss quick><div>Item</div></mdc-swipe-to-dismiss>`, 400)
        const onStart = vi.fn()
        const onProgress = vi.fn()
        const onDismiss = vi.fn()
        el.addEventListener('swipe-start', onStart)
        el.addEventListener('swipe-progress', onProgress)
        el.addEventListener('swipe-dismiss', onDismiss)

        // 50px / 400px = 0.125 < 0.4; set velocityThreshold high so slow/same-tick synthetic test tests distance only
        el.velocityThreshold = 100
        drag(el, 100, 150)
        await el.updateComplete

        expect(onStart).toHaveBeenCalledTimes(1)
        expect(onProgress).toHaveBeenCalled()
        expect(onDismiss).not.toHaveBeenCalled()
        expect(el.value).toBe(SwipeToDismissValue.Settled)
        expect(el.style.getPropertyValue('--_swipe-offset')).toBe('0px')
    })

    it('dismisses and collapses height when dragged past threshold', async () => {
        const el = await mount(`<mdc-swipe-to-dismiss quick><div>Item</div></mdc-swipe-to-dismiss>`, 400)
        const onDismiss = vi.fn()
        const onDismissed = vi.fn()
        el.addEventListener('swipe-dismiss', onDismiss)
        el.addEventListener('swipe-dismissed', onDismissed)

        drag(el, 300, 50) // -250px -> end-to-start (62.5% >= 40%)
        await Promise.resolve()
        await el.updateComplete

        expect(onDismiss).toHaveBeenCalledTimes(1)
        expect((onDismiss.mock.calls[0][0] as CustomEvent).detail).toEqual({
            direction: 'end-to-start',
            value: 'end-to-start',
        })
        expect(onDismissed).toHaveBeenCalledTimes(1)
        expect(el.value).toBe(SwipeToDismissValue.EndToStart)
        expect(el.style.height).toBe('0px')
    })

    it('aborts dismiss and returns to settled when swipe-dismiss is prevented', async () => {
        const el = await mount(`<mdc-swipe-to-dismiss quick><div>Item</div></mdc-swipe-to-dismiss>`, 400)
        const onDismissed = vi.fn()
        el.addEventListener('swipe-dismiss', (e) => e.preventDefault())
        el.addEventListener('swipe-dismissed', onDismissed)

        drag(el, 50, 300) // +250px -> start-to-end
        await Promise.resolve()
        await el.updateComplete

        expect(el.value).toBe(SwipeToDismissValue.Settled)
        expect(onDismissed).not.toHaveBeenCalled()
        expect(el.style.getPropertyValue('--_swipe-offset')).toBe('0px')
    })

    it('clamps disabled direction to 0px', async () => {
        const el = await mount(
            `<mdc-swipe-to-dismiss quick enable-start-to-end="false"><div>Item</div></mdc-swipe-to-dismiss>`,
            400,
        )
        expect(el.enableStartToEnd).toBe(false)
        expect(el.enableEndToStart).toBe(true)

        const progressOffsets: number[] = []
        el.addEventListener('swipe-progress', (e) => {
            progressOffsets.push((e as CustomEvent).detail.offset)
        })

        drag(el, 50, 300) // attempt start-to-end
        await Promise.resolve()
        await el.updateComplete

        expect(progressOffsets.every((o) => o === 0)).toBe(true)
        expect(el.value).toBe(SwipeToDismissValue.Settled)
    })

    it('ignores pointer events when disabled', async () => {
        const el = await mount(`<mdc-swipe-to-dismiss quick disabled><div>Item</div></mdc-swipe-to-dismiss>`, 400)
        const onStart = vi.fn()
        el.addEventListener('swipe-start', onStart)

        drag(el, 50, 300)
        await el.updateComplete

        expect(onStart).not.toHaveBeenCalled()
        expect(el.value).toBe(SwipeToDismissValue.Settled)
    })

    it('cancels an active drag when Escape is pressed', async () => {
        const el = await mount(`<mdc-swipe-to-dismiss quick><div>Item</div></mdc-swipe-to-dismiss>`, 400)
        const onDismiss = vi.fn()
        el.addEventListener('swipe-dismiss', onDismiss)

        const fg = el.shadowRoot?.querySelector('.foreground') as HTMLElement
        fg.dispatchEvent(createPointerEvent('pointerdown', 50))
        window.dispatchEvent(createPointerEvent('pointermove', 260))
        await el.updateComplete
        expect(el.style.getPropertyValue('--_swipe-offset')).toBe('210px')

        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
        await Promise.resolve()
        await el.updateComplete

        expect(onDismiss).not.toHaveBeenCalled()
        expect(el.value).toBe(SwipeToDismissValue.Settled)
        expect(el.style.getPropertyValue('--_swipe-offset')).toBe('0px')
    })

    it('reverses logical directions in RTL mode', async () => {
        const el = await mount(`<mdc-swipe-to-dismiss quick dir="rtl"><div>Item</div></mdc-swipe-to-dismiss>`, 400)
        const onDismissed = vi.fn()
        el.addEventListener('swipe-dismissed', onDismissed)

        // Swiping physically right (+250px) in RTL is end-to-start
        drag(el, 50, 300)
        await Promise.resolve()
        await el.updateComplete

        expect(el.value).toBe(SwipeToDismissValue.EndToStart)
        expect(onDismissed).toHaveBeenCalledTimes(1)
    })

    it('supports programmatic dismiss() and reset() Undo lifecycle', async () => {
        const el = await mount(`<mdc-swipe-to-dismiss quick><div>Item</div></mdc-swipe-to-dismiss>`, 400)
        const onReset = vi.fn()
        el.addEventListener('swipe-reset', onReset)

        const committed = await el.dismiss('end-to-start')
        expect(committed).toBe(true)
        expect(el.value).toBe(SwipeToDismissValue.EndToStart)
        expect(el.style.height).toBe('0px')

        // Second dismiss while already dismissed returns false
        expect(await el.dismiss('start-to-end')).toBe(false)

        await el.reset()
        expect(el.value).toBe(SwipeToDismissValue.Settled)
        expect(el.style.height).toBe('')
        expect(el.style.getPropertyValue('--_swipe-offset')).toBe('0px')
        expect(onReset).toHaveBeenCalledTimes(1)

        // Invalid direction throws fail-fast
        await expect(el.dismiss('invalid' as SwipeToDismissDirection)).rejects.toThrowError(/invalid direction/i)
    })

    it('reports initial logical direction on swipe-start (LTR, RTL, and disabled direction)', async () => {
        const ltr = await mount(`<mdc-swipe-to-dismiss quick><div>Item</div></mdc-swipe-to-dismiss>`, 400)
        const ltrStarts: Array<SwipeToDismissDirection | null> = []
        ltr.addEventListener('swipe-start', (e) => ltrStarts.push((e as CustomEvent).detail.direction))
        ltr.velocityThreshold = 100
        drag(ltr, 100, 140)
        expect(ltrStarts).toEqual(['start-to-end'])

        const rtl = await mount(`<mdc-swipe-to-dismiss quick dir="rtl"><div>Item</div></mdc-swipe-to-dismiss>`, 400)
        const rtlStarts: Array<SwipeToDismissDirection | null> = []
        rtl.addEventListener('swipe-start', (e) => rtlStarts.push((e as CustomEvent).detail.direction))
        rtl.velocityThreshold = 100
        drag(rtl, 100, 140) // physical +40px in RTL = end-to-start
        expect(rtlStarts).toEqual(['end-to-start'])

        const blocked = await mount(
            `<mdc-swipe-to-dismiss quick enable-start-to-end="false"><div>Item</div></mdc-swipe-to-dismiss>`,
            400,
        )
        const blockedStarts: Array<SwipeToDismissDirection | null> = []
        blocked.addEventListener('swipe-start', (e) => blockedStarts.push((e as CustomEvent).detail.direction))
        drag(blocked, 100, 140)
        expect(blockedStarts).toEqual([null])
    })

    it('guards concurrent dismiss() calls, uses fill: forwards + cancel(), and cleans up mid-flight reset() during collapse', async () => {
        const el = await mount(`<mdc-swipe-to-dismiss><div>Item</div></mdc-swipe-to-dismiss>`, 400, 64)
        const fg = el.shadowRoot?.querySelector('.foreground') as HTMLElement

        interface DeferredAnimation {
            options: KeyframeAnimationOptions
            resolve: () => void
            cancel: ReturnType<typeof vi.fn>
        }
        const animations: DeferredAnimation[] = []
        const mockAnimate = vi.fn((_frames: Keyframe[], options?: KeyframeAnimationOptions) => {
            let resolveFinished!: () => void
            let rejectFinished!: (err: DOMException) => void
            const finished = new Promise<void>((res, rej) => {
                resolveFinished = res
                rejectFinished = rej
            })
            let settled = false
            const cancel = vi.fn(() => {
                if (!settled) {
                    settled = true
                    rejectFinished(new DOMException('Aborted', 'AbortError'))
                }
            })
            animations.push({
                options: options ?? {},
                resolve: () => {
                    if (!settled) {
                        settled = true
                        resolveFinished()
                    }
                },
                cancel,
            })
            return { finished, cancel } as unknown as Animation
        })

        fg.animate = mockAnimate as unknown as typeof fg.animate
        el.animate = mockAnimate as unknown as typeof el.animate

        const onDismiss = vi.fn()
        const onReset = vi.fn()
        el.addEventListener('swipe-dismiss', onDismiss)
        el.addEventListener('swipe-reset', onReset)

        // Start two concurrent dismiss() calls — only the first should fire swipe-dismiss
        const firstDismiss = el.dismiss('end-to-start')
        const secondDismiss = el.dismiss('start-to-end')

        expect(await secondDismiss).toBe(false)
        expect(onDismiss).toHaveBeenCalledTimes(1)
        expect(animations).toHaveLength(1)
        expect(animations[0].options.fill).toBe('forwards')

        // Finish slide-out animation -> collapseHeight starts (animation #2)
        animations[0].resolve()
        await vi.waitFor(() => expect(animations).toHaveLength(2))
        expect(animations[0].cancel).toHaveBeenCalledTimes(1)
        expect(animations[1].options.fill).toBe('forwards')

        // Interrupt mid-flight during collapseHeight via reset()
        const resetPromise = el.reset()
        // Collapse animation was canceled; expandHeight starts (animation #3)
        expect(animations[1].cancel).toHaveBeenCalled()
        await vi.waitFor(() => expect(animations).toHaveLength(3))
        animations[2].resolve()
        // Spring-back offset animation starts (animation #4)
        await vi.waitFor(() => expect(animations).toHaveLength(4))
        animations[3].resolve()

        await resetPromise
        expect(await firstDismiss).toBe(false)
        expect(el.value).toBe(SwipeToDismissValue.Settled)
        expect(el.style.height).toBe('')
        expect(el.style.minHeight).toBe('')
        expect(el.style.getPropertyValue('--_swipe-offset')).toBe('0px')
        expect(onReset).toHaveBeenCalledTimes(1)
    })
})
