// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveControllerHost } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OverlayDismissReasons, OverlayFocusReturnController } from './index'

const createMockHost = (): ReactiveControllerHost & HTMLElement => {
    const el = document.createElement('div') as unknown as ReactiveControllerHost & HTMLElement
    el.addController = vi.fn()
    el.removeController = vi.fn()
    el.requestUpdate = vi.fn()
    Object.defineProperty(el, 'updateComplete', { value: Promise.resolve(true), configurable: true })
    return el
}

describe('OverlayFocusReturnController', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('captures deep shadow-DOM activeElement and restores on Escape/Programmatic only by default', () => {
        const host = createMockHost()
        const shadowHost = document.createElement('div')
        const shadowRoot = shadowHost.attachShadow({ mode: 'open' })
        const innerBtn = document.createElement('button')
        const otherBtn = document.createElement('button')
        shadowRoot.append(innerBtn)
        document.body.append(host, shadowHost, otherBtn)

        innerBtn.focus()
        expect(shadowRoot.activeElement).toBe(innerBtn)

        const ctrl = new OverlayFocusReturnController(host)
        ctrl.capture()
        otherBtn.focus()
        expect(document.activeElement).toBe(otherBtn)

        // OutsideClick does not restore by default
        ctrl.restore(OverlayDismissReasons.OutsideClick)
        expect(document.activeElement).toBe(otherBtn)

        // Re-capture and restore on Escape
        innerBtn.focus()
        ctrl.capture()
        otherBtn.focus()
        ctrl.restore(OverlayDismissReasons.Escape)
        expect(shadowRoot.activeElement).toBe(innerBtn)
    })

    it('honors preferAnchor and custom shouldRestore', () => {
        const host = createMockHost()
        const anchor = document.createElement('button')
        const other = document.createElement('button')
        document.body.append(host, anchor, other)

        other.focus()
        const ctrl = new OverlayFocusReturnController(host, {
            preferAnchor: () => anchor,
            shouldRestore: (reason) => reason !== OverlayDismissReasons.Exclusive,
        })

        ctrl.capture()
        ctrl.restore(OverlayDismissReasons.OutsideClick)
        expect(document.activeElement).toBe(anchor)

        other.focus()
        ctrl.capture()
        ctrl.restore(OverlayDismissReasons.Exclusive)
        expect(document.activeElement).toBe(other)
    })
})
