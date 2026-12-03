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
})
