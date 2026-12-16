// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { LitElement } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TriggerController, TriggerKinds } from './trigger-controller'

class TestTriggerHost extends LitElement {}
if (!customElements.get('test-trigger-host')) {
    customElements.define('test-trigger-host', TestTriggerHost)
}

describe('TriggerController', () => {
    const mounted: HTMLElement[] = []

    afterEach(() => {
        while (mounted.length > 0) {
            mounted.pop()?.remove()
        }
    })

    const mountHost = (
        kinds: TriggerKinds[],
        overrides: Partial<ConstructorParameters<typeof TriggerController>[1]> = {},
    ) => {
        const host = document.createElement('test-trigger-host') as TestTriggerHost
        const onOpen = vi.fn()
        const onToggle = vi.fn()
        const onClose = vi.fn()
        const onPressingChange = vi.fn()
        const controller = new TriggerController(host, {
            getKinds: () => kinds,
            getShowDelay: () => 0,
            getHideDelay: () => 0,
            getLongPressDelay: () => 30,
            onOpen,
            onToggle,
            onClose,
            onPressingChange,
            ...overrides,
        })
        controller.setTarget(host)
        document.body.appendChild(host)
        mounted.push(host)
        return { host, controller, onOpen, onToggle, onClose, onPressingChange }
    }

    it('handles click, hover, and focus trigger kinds', () => {
        const { host, onToggle, onOpen, onClose } = mountHost([
            TriggerKinds.Click,
            TriggerKinds.Hover,
            TriggerKinds.Focus,
        ])

        host.click()
        expect(onToggle).toHaveBeenCalledTimes(1)

        host.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }))
        expect(onOpen).toHaveBeenCalledTimes(1)

        host.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }))
        expect(onClose).toHaveBeenCalledTimes(1)

        host.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
        expect(onOpen).toHaveBeenCalledTimes(2)
    })

    it('drops a pending hover when the target changes and only listens while connected', async () => {
        vi.useFakeTimers()
        try {
            const { host, controller, onOpen, onToggle } = mountHost(
                [TriggerKinds.Hover, TriggerKinds.Click],
                { getShowDelay: () => 100 },
            )
            host.dispatchEvent(new PointerEvent('pointerenter'))
            const nextTarget = document.createElement('button')
            controller.setTarget(nextTarget)
            await vi.advanceTimersByTimeAsync(100)
            expect(onOpen).not.toHaveBeenCalled()

            host.remove()
            const detachedTarget = document.createElement('button')
            controller.setTarget(detachedTarget)
            detachedTarget.click()
            expect(onToggle).not.toHaveBeenCalled()

            document.body.append(host)
            nextTarget.click()
            detachedTarget.click()
            expect(onToggle).toHaveBeenCalledTimes(1)
        } finally {
            vi.useRealTimers()
        }
    })

    it('handles contextmenu, Android touch long-press, and Shift+F10 keyboard trigger', async () => {
        const { host, onOpen, onPressingChange } = mountHost([
            TriggerKinds.ContextMenu,
            TriggerKinds.LongPress,
            TriggerKinds.Keyboard,
        ])

        host.dispatchEvent(new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            clientX: 111,
            clientY: 222,
        }))
        expect(onOpen).toHaveBeenLastCalledWith(expect.objectContaining({
            kind: TriggerKinds.ContextMenu,
            x: 111,
            y: 222,
        }))

        host.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true,
            pointerId: 7,
            pointerType: 'touch',
            clientX: 30,
            clientY: 40,
        }))
        expect(onPressingChange).toHaveBeenCalledWith(true)
        await new Promise((r) => setTimeout(r, 50))
        expect(onOpen).toHaveBeenLastCalledWith(expect.objectContaining({
            kind: TriggerKinds.LongPress,
            x: 30,
            y: 40,
        }))

        host.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'F10',
            shiftKey: true,
            bubbles: true,
            cancelable: true,
        }))
        expect(onOpen).toHaveBeenLastCalledWith(expect.objectContaining({
            kind: TriggerKinds.Keyboard,
        }))
    })

    it('emits TriggerKinds.Focus (not Hover) on focusout when only Focus is enabled', () => {
        const { host, onClose } = mountHost([TriggerKinds.Focus])
        host.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
        host.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }))

        expect(onClose).toHaveBeenCalledTimes(1)
        expect(onClose).toHaveBeenLastCalledWith(expect.objectContaining({
            kind: TriggerKinds.Focus,
        }))
    })

    it('resets suppressNextClick on pointercancel, blur, or post-pointerup tick so subsequent clicks are not swallowed', async () => {
        const { host, onOpen, onToggle } = mountHost([TriggerKinds.LongPress, TriggerKinds.Click])

        host.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true,
            pointerId: 1,
            pointerType: 'touch',
            clientX: 10,
            clientY: 10,
        }))
        await new Promise((r) => setTimeout(r, 50))
        expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ kind: TriggerKinds.LongPress }))

        // Cancelled via pointercancel -> next click must still work
        host.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 1 }))
        host.click()
        expect(onToggle).toHaveBeenCalledTimes(1)

        // Long press followed by pointerup without synthetic click -> resets after tick
        host.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true,
            pointerId: 2,
            pointerType: 'touch',
            clientX: 10,
            clientY: 10,
        }))
        await new Promise((r) => setTimeout(r, 50))
        host.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 2 }))
        await new Promise((r) => setTimeout(r, 10))
        host.click()
        expect(onToggle).toHaveBeenCalledTimes(2)
    })

    it('suppresses trailing synthetic click after long-press and cancels on touch-slop, early pointerup, or blur', async () => {
        vi.useFakeTimers()
        try {
            const { host, onOpen, onToggle, onPressingChange } = mountHost(
                [TriggerKinds.LongPress, TriggerKinds.Click],
                { getLongPressDelay: undefined },
            )

            // Mouse right-click (button 2) does not start long-press even without ContextMenu
            host.dispatchEvent(new PointerEvent('pointerdown', {
                bubbles: true,
                pointerId: 1,
                pointerType: 'mouse',
                button: 2,
                clientX: 10,
                clientY: 10,
            }))
            expect(onPressingChange).not.toHaveBeenCalled()

            // Mouse primary button (button 0) DOES start long-press when ContextMenu is absent
            host.dispatchEvent(new PointerEvent('pointerdown', {
                bubbles: true,
                pointerId: 2,
                pointerType: 'mouse',
                button: 0,
                clientX: 10,
                clientY: 10,
            }))
            expect(onPressingChange).toHaveBeenCalledWith(true)

            // Move within touch slop (<= 8px) does not cancel
            host.dispatchEvent(new PointerEvent('pointermove', {
                bubbles: true,
                pointerId: 2,
                clientX: 14,
                clientY: 14,
            }))
            // Unrelated pointerId move is ignored
            host.dispatchEvent(new PointerEvent('pointermove', {
                bubbles: true,
                pointerId: 99,
                clientX: 100,
                clientY: 100,
            }))

            await vi.advanceTimersByTimeAsync(500)
            expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ kind: TriggerKinds.LongPress }))

            // Synthetic click immediately after long-press is suppressed
            host.click()
            expect(onToggle).not.toHaveBeenCalled()

            // Subsequent click works
            host.click()
            expect(onToggle).toHaveBeenCalledTimes(1)

            // Move beyond touch slop (> 8px) cancels pending long-press
            host.dispatchEvent(new PointerEvent('pointerdown', {
                bubbles: true,
                pointerId: 3,
                pointerType: 'touch',
                clientX: 10,
                clientY: 10,
            }))
            host.dispatchEvent(new PointerEvent('pointermove', {
                bubbles: true,
                pointerId: 3,
                clientX: 30,
                clientY: 10,
            }))
            await vi.advanceTimersByTimeAsync(600)
            expect(onOpen).toHaveBeenCalledTimes(1)

            // Early pointerup cancels pending long-press
            host.dispatchEvent(new PointerEvent('pointerdown', {
                bubbles: true,
                pointerId: 4,
                pointerType: 'touch',
                clientX: 10,
                clientY: 10,
            }))
            host.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 4 }))
            await vi.advanceTimersByTimeAsync(600)
            expect(onOpen).toHaveBeenCalledTimes(1)

            // Blur cancels pending long-press
            host.dispatchEvent(new PointerEvent('pointerdown', {
                bubbles: true,
                pointerId: 5,
                pointerType: 'touch',
                clientX: 10,
                clientY: 10,
            }))
            host.dispatchEvent(new FocusEvent('blur'))
            await vi.advanceTimersByTimeAsync(600)
            expect(onOpen).toHaveBeenCalledTimes(1)
        } finally {
            vi.useRealTimers()
        }
    })

    it('handles surface hover keep-open, default delays, focusout inside surface, ContextMenu key, and onOpen fallback', async () => {
        vi.useFakeTimers()
        try {
            const surfaceChild = document.createElement('span')
            document.body.appendChild(surfaceChild)
            mounted.push(surfaceChild)

            const { host, controller, onOpen, onClose } = mountHost(
                [TriggerKinds.Click, TriggerKinds.Hover],
                {
                    onToggle            : undefined,
                    getShowDelay        : undefined,
                    getHideDelay        : undefined,
                    isEventInsideSurface: (target) => target === surfaceChild,
                },
            )

            // Same target is a no-op
            controller.setTarget(host)

            // Click falls back to onOpen when onToggle is omitted
            host.click()
            expect(onOpen).toHaveBeenCalledTimes(1)

            // Hover leave uses default 150ms delay; notifySurfacePointerEnter cancels close
            host.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }))
            controller.notifySurfacePointerEnter()
            await vi.advanceTimersByTimeAsync(200)
            expect(onClose).not.toHaveBeenCalled()

            // Surface pointerleave schedules close after default 150ms
            controller.notifySurfacePointerLeave(new PointerEvent('pointerleave'))
            await vi.advanceTimersByTimeAsync(150)
            expect(onClose).toHaveBeenCalledTimes(1)

            // Focusout into host or surface does not close
            const hostChild = document.createElement('button')
            host.appendChild(hostChild)
            host.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: hostChild }))
            host.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: surfaceChild }))
            await vi.advanceTimersByTimeAsync(200)
            expect(onClose).toHaveBeenCalledTimes(1)

            // Focusout outside when only Hover (not Focus) is active schedules hover close
            host.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }))
            await vi.advanceTimersByTimeAsync(150)
            expect(onClose).toHaveBeenCalledTimes(2)
        } finally {
            vi.useRealTimers()
        }
    })

    it('ignores inactive kinds, mouse long-press with contextmenu, and handles ContextMenu key', () => {
        const { host, controller, onOpen, onClose } = mountHost([
            TriggerKinds.ContextMenu,
            TriggerKinds.LongPress,
            TriggerKinds.Keyboard,
        ])

        // Inactive kinds ignored
        host.click()
        host.dispatchEvent(new PointerEvent('pointerenter'))
        host.dispatchEvent(new PointerEvent('pointerleave'))
        host.dispatchEvent(new FocusEvent('focusin'))
        host.dispatchEvent(new FocusEvent('focusout', { relatedTarget: document.body }))
        controller.notifySurfacePointerEnter()
        controller.notifySurfacePointerLeave(new PointerEvent('pointerleave'))
        expect(onOpen).not.toHaveBeenCalled()
        expect(onClose).not.toHaveBeenCalled()

        // Mouse pointerdown ignored when ContextMenu is also enabled
        host.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true,
            pointerId: 1,
            pointerType: 'mouse',
            button: 0,
        }))

        // Unrelated key ignored; ContextMenu key opens centered on target
        host.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        expect(onOpen).not.toHaveBeenCalled()

        host.getBoundingClientRect = () => new DOMRect(10, 20, 100, 40)
        host.dispatchEvent(new KeyboardEvent('keydown', { key: 'ContextMenu', bubbles: true, cancelable: true }))
        expect(onOpen).toHaveBeenLastCalledWith(expect.objectContaining({
            kind: TriggerKinds.Keyboard,
            x   : 60,
            y   : 40,
        }))
    })
})
