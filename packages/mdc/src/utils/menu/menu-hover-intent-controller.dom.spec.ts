// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MenuHoverIntentController } from './menu-hover-intent-controller'

const createHost = (): ReactiveControllerHost => ({
    addController(_controller: ReactiveController) {},
    removeController() {},
    requestUpdate() {},
    updateComplete: Promise.resolve(true),
})

describe('MenuHoverIntentController', () => {
    beforeEach(() => {
        vi.useFakeTimers()
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    it('opens after openDelay and closes after closeDelay when focus is not within', () => {
        let open = false
        const onOpen = vi.fn(() => {
            open = true
        })
        const onClose = vi.fn(() => {
            open = false
        })

        const controller = new MenuHoverIntentController(createHost(), {
            isOpen: () => open,
            getOpenDelay: () => 120,
            getCloseDelay: () => 220,
            hasFocusWithin: () => false,
            onOpen,
            onClose,
        })

        controller.scheduleOpen()
        vi.advanceTimersByTime(119)
        expect(onOpen).not.toHaveBeenCalled()
        vi.advanceTimersByTime(1)
        expect(onOpen).toHaveBeenCalledTimes(1)

        controller.scheduleClose()
        vi.advanceTimersByTime(219)
        expect(onClose).not.toHaveBeenCalled()
        vi.advanceTimersByTime(1)
        expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('enforces Pitfall #13 focus-within guard on scheduleClose(), timer callback, and handleFocusIn()', () => {
        let focusWithin = true
        const onOpen = vi.fn()
        const onClose = vi.fn()

        const controller = new MenuHoverIntentController(createHost(), {
            isOpen: () => true,
            getCloseDelay: () => 200,
            hasFocusWithin: () => focusWithin,
            onOpen,
            onClose,
        })

        // Aborts scheduling if focus is already within
        controller.scheduleClose()
        vi.advanceTimersByTime(300)
        expect(onClose).not.toHaveBeenCalled()

        // Schedules when focus is outside, then focus moves inside before timer fires -> callback aborts
        focusWithin = false
        controller.scheduleClose()
        focusWithin = true
        vi.advanceTimersByTime(200)
        expect(onClose).not.toHaveBeenCalled()

        // focusin clears close timer immediately even if focusWithin check is false later
        focusWithin = false
        controller.scheduleClose()
        controller.handleFocusIn()
        vi.advanceTimersByTime(300)
        expect(onClose).not.toHaveBeenCalled()
    })

    it('checks real DOM :focus-within / shadowRoot.activeElement when container is provided', () => {
        const hostEl = document.createElement('div')
        const shadow = hostEl.attachShadow({ mode: 'open' })
        const button = document.createElement('button')
        shadow.append(button)
        document.body.append(hostEl)

        const onClose = vi.fn()
        const controller = new MenuHoverIntentController(createHost(), {
            isOpen: () => true,
            getCloseDelay: () => 100,
            getContainerElement: () => hostEl,
            onOpen: vi.fn(),
            onClose,
        })

        button.focus()
        controller.scheduleClose()
        vi.advanceTimersByTime(200)
        expect(onClose).not.toHaveBeenCalled()

        hostEl.remove()
    })

    it('enforces Pitfall #13 trigger click: non-toggling by default, re-opens when hiding, toggles when toggleOnClick=true', () => {
        let open = false
        let hiding = false
        const onOpen = vi.fn(() => {
            open = true
            hiding = false
        })
        const onClose = vi.fn(() => {
            open = false
        })

        const nonToggle = new MenuHoverIntentController(createHost(), {
            isOpen: () => open,
            isHiding: () => hiding,
            onOpen,
            onClose,
        })

        // Closed -> opens
        nonToggle.handleTriggerClick()
        expect(onOpen).toHaveBeenCalledTimes(1)

        // Open and NOT hiding -> does NOT toggle close
        nonToggle.handleTriggerClick()
        expect(onClose).not.toHaveBeenCalled()

        // Open and HIDING -> re-opens
        hiding = true
        nonToggle.handleTriggerClick()
        expect(onOpen).toHaveBeenCalledTimes(2)

        // With toggleOnClick: true (ContextMenu) -> closes when open and not hiding
        const toggleController = new MenuHoverIntentController(createHost(), {
            isOpen: () => open,
            isHiding: () => hiding,
            toggleOnClick: true,
            onOpen,
            onClose,
        })
        toggleController.handleTriggerClick()
        expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('blocks hover and trigger click when disabled, and cancels timers on hostDisconnected()', () => {
        let disabled = true
        const onOpen = vi.fn()
        const onClose = vi.fn()

        const controller = new MenuHoverIntentController(createHost(), {
            isOpen: () => false,
            isDisabled: () => disabled,
            onOpen,
            onClose,
        })

        controller.scheduleOpen()
        vi.advanceTimersByTime(500)
        expect(onOpen).not.toHaveBeenCalled()

        const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true })
        const stopSpy = vi.spyOn(clickEvent, 'stopPropagation')
        controller.handleTriggerClick(clickEvent)
        expect(clickEvent.defaultPrevented).toBe(true)
        expect(stopSpy).toHaveBeenCalledTimes(1)
        expect(onOpen).not.toHaveBeenCalled()

        disabled = false
        controller.scheduleOpen()
        controller.hostDisconnected()
        vi.advanceTimersByTime(500)
        expect(onOpen).not.toHaveBeenCalled()
    })

    it('re-opens immediately on scheduleOpen() when mid-hiding', () => {
        const onOpen = vi.fn()
        const controller = new MenuHoverIntentController(createHost(), {
            isOpen: () => true,
            isHiding: () => true,
            onOpen,
            onClose: vi.fn(),
        })

        controller.scheduleOpen()
        expect(onOpen).toHaveBeenCalledTimes(1)
    })
})
