// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveControllerHost } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
    OverlayDismissReasons,
    OverlayEscapeController,
    OverlayFocusOutController,
    OverlayOutsideClickController,
    OverlayScrollDismissController,
} from './index'

const createMockHost = (): ReactiveControllerHost & HTMLElement => {
    const el = document.createElement('div') as unknown as ReactiveControllerHost & HTMLElement
    el.addController = vi.fn()
    el.removeController = vi.fn()
    el.requestUpdate = vi.fn()
    Object.defineProperty(el, 'updateComplete', { value: Promise.resolve(true), configurable: true })
    return el
}

describe('Overlay dismissal controllers', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('OverlayOutsideClickController dismisses only for pointerdown outside boundaries when enabled', () => {
        const host = createMockHost()
        const inside = document.createElement('div')
        const outside = document.createElement('button')
        host.append(inside)
        document.body.append(host, outside)

        let enabled = true
        const onDismiss = vi.fn()
        const ctrl = new OverlayOutsideClickController(host, {
            getBoundaries: () => [host],
            isEnabled: () => enabled,
            onDismiss,
        })

        ctrl.attach()
        inside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        expect(onDismiss).not.toHaveBeenCalled()

        enabled = false
        outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        expect(onDismiss).not.toHaveBeenCalled()

        enabled = true
        outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        expect(onDismiss).toHaveBeenCalledWith(OverlayDismissReasons.OutsideClick)

        ctrl.hostDisconnected()
        outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        expect(onDismiss).toHaveBeenCalledTimes(1)
    })

    it('OverlayEscapeController respects canDismiss, preventDefault, and stopImmediatePropagation', () => {
        const host = createMockHost()
        document.body.append(host)

        let allow = false
        const onDismiss = vi.fn()
        const siblingListener = vi.fn()
        document.addEventListener('keydown', siblingListener)

        const ctrl = new OverlayEscapeController(host, {
            canDismiss: () => allow,
            preventDefault: true,
            stopImmediatePropagation: true,
            onDismiss,
        })

        ctrl.attach()
        const blocked = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
        document.dispatchEvent(blocked)
        expect(onDismiss).not.toHaveBeenCalled()
        expect(blocked.defaultPrevented).toBe(false)

        allow = true
        const nonEscape = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
        document.dispatchEvent(nonEscape)
        expect(onDismiss).not.toHaveBeenCalled()

        siblingListener.mockClear()
        const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
        document.dispatchEvent(escape)
        expect(onDismiss).toHaveBeenCalledWith(OverlayDismissReasons.Escape)
        expect(escape.defaultPrevented).toBe(true)
        expect(siblingListener).not.toHaveBeenCalled()

        document.removeEventListener('keydown', siblingListener)
        ctrl.hostDisconnected()
    })

    it('OverlayFocusOutController checks relatedTarget against light/shadow boundaries and isEnabled', () => {
        const host = createMockHost()
        const anchor = document.createElement('button')
        const shadowHost = document.createElement('div')
        const shadowRoot = shadowHost.attachShadow({ mode: 'open' })
        const shadowChild = document.createElement('button')
        shadowRoot.append(shadowChild)
        const outside = document.createElement('button')
        document.body.append(host, anchor, shadowHost, outside)

        let enabled = true
        const onDismiss = vi.fn()
        const ctrl = new OverlayFocusOutController(host, {
            getBoundaries: () => [host, anchor, shadowHost],
            isEnabled: () => enabled,
            onDismiss,
        })

        ctrl.attach()
        // Null relatedTarget is ignored
        host.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
        expect(onDismiss).not.toHaveBeenCalled()

        // Inside anchor or shadow DOM boundary is ignored
        host.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: anchor }))
        host.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: shadowChild }))
        expect(onDismiss).not.toHaveBeenCalled()

        // Disabled gate
        enabled = false
        host.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }))
        expect(onDismiss).not.toHaveBeenCalled()

        // Outside boundary dismisses
        enabled = true
        host.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }))
        expect(onDismiss).toHaveBeenCalledWith(OverlayDismissReasons.FocusOut)

        ctrl.hostDisconnected()
    })

    it('OverlayScrollDismissController captures scroll and respects isEnabled', () => {
        const host = createMockHost()
        const scroller = document.createElement('div')
        document.body.append(host, scroller)

        let enabled = false
        const onDismiss = vi.fn()
        const ctrl = new OverlayScrollDismissController(host, {
            isEnabled: () => enabled,
            onDismiss,
        })

        ctrl.attach()
        scroller.dispatchEvent(new Event('scroll', { bubbles: false }))
        expect(onDismiss).not.toHaveBeenCalled()

        enabled = true
        scroller.dispatchEvent(new Event('scroll', { bubbles: false }))
        expect(onDismiss).toHaveBeenCalledWith(OverlayDismissReasons.Scroll)

        ctrl.hostDisconnected()
        scroller.dispatchEvent(new Event('scroll', { bubbles: false }))
        expect(onDismiss).toHaveBeenCalledTimes(1)
    })

    it('covers idempotent attach/detach, default options, composedPath fallback, and slot/shadow focusout boundaries', () => {
        const host = createMockHost()
        const slotHost = document.createElement('div')
        const shadow = slotHost.attachShadow({ mode: 'open' })
        const slot = document.createElement('slot')
        shadow.append(slot)
        const slottedChild = document.createElement('button')
        slotHost.append(slottedChild)
        const outside = document.createElement('button')
        document.body.append(host, slotHost, outside)

        // OutsideClick without isEnabled + idempotent attach + synthetic event without composedPath
        const onOutside = vi.fn()
        const outsideCtrl = new OverlayOutsideClickController(host, {
            getBoundaries: () => [host],
            onDismiss    : onOutside,
        })
        outsideCtrl.attach()
        outsideCtrl.attach()
        const syntheticEvent: Event = Object.assign(Object.create(null), { target: outside })
        outsideCtrl.handlePointerDown(syntheticEvent)
        expect(onOutside).toHaveBeenCalledWith(OverlayDismissReasons.OutsideClick)
        outsideCtrl.detach()
        outsideCtrl.detach()

        // Escape minimal options + idempotent attach
        const onEsc = vi.fn()
        const escCtrl = new OverlayEscapeController(host, { onDismiss: onEsc })
        escCtrl.attach()
        escCtrl.attach()
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        expect(onEsc).toHaveBeenCalledWith(OverlayDismissReasons.Escape)
        escCtrl.detach()

        // Scroll minimal options + idempotent attach
        const onScroll = vi.fn()
        const scrollCtrl = new OverlayScrollDismissController(host, { onDismiss: onScroll })
        scrollCtrl.attach()
        scrollCtrl.attach()
        outside.dispatchEvent(new Event('scroll', { bubbles: false }))
        expect(onScroll).toHaveBeenCalledWith(OverlayDismissReasons.Scroll)
        scrollCtrl.detach()

        // FocusOut with slot/shadow traversal (boundary without contains or walking up from shadow)
        const onFocusOut = vi.fn()
        const focusCtrl = new OverlayFocusOutController(host, {
            getBoundaries: () => [null, slotHost],
            onDismiss    : onFocusOut,
        })
        focusCtrl.attach()
        focusCtrl.attach()
        // Same-node boundary check & slotted child inside slotHost
        host.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: slotHost }))
        host.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: slottedChild }))
        expect(onFocusOut).not.toHaveBeenCalled()

        // ShadowRoot child when boundary is an EventTarget inside shadow
        const shadowInner = document.createElement('span')
        shadow.append(shadowInner)
        const focusShadowCtrl = new OverlayFocusOutController(host, {
            getBoundaries: () => [shadow],
            onDismiss    : onFocusOut,
        })
        focusShadowCtrl.attach()
        host.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: shadowInner }))
        expect(onFocusOut).not.toHaveBeenCalled()

        focusCtrl.detach()
        focusShadowCtrl.detach()
    })
})
