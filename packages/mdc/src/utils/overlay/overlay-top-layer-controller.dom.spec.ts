// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveControllerHost } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OverlayTopLayerController } from './index'

const createMockHost = (): ReactiveControllerHost & HTMLElement => {
    const el = document.createElement('div') as unknown as ReactiveControllerHost & HTMLElement
    el.addController = vi.fn()
    el.removeController = vi.fn()
    el.requestUpdate = vi.fn()
    Object.defineProperty(el, 'updateComplete', { value: Promise.resolve(true), configurable: true })
    return el
}

describe('OverlayTopLayerController', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('calls showPopover/hidePopover with :popover-open guard and hides on disconnect', () => {
        const host = createMockHost()
        const layer = document.createElement('div')
        let popoverOpen = false
        layer.showPopover = vi.fn(() => { popoverOpen = true })
        layer.hidePopover = vi.fn(() => { popoverOpen = false })
        const origMatches = layer.matches.bind(layer)
        layer.matches = ((selector: string) => (
            selector === ':popover-open' ? popoverOpen : origMatches(selector)
        )) as typeof layer.matches

        const controller = new OverlayTopLayerController(host, {
            getElement: () => layer,
        })

        expect(controller.isOpen()).toBe(false)
        controller.show()
        expect(layer.showPopover).toHaveBeenCalledTimes(1)
        expect(controller.isOpen()).toBe(true)

        // Second show() is guarded by :popover-open
        controller.show()
        expect(layer.showPopover).toHaveBeenCalledTimes(1)

        controller.hostDisconnected()
        expect(layer.hidePopover).toHaveBeenCalledTimes(1)
        expect(controller.isOpen()).toBe(false)

        // Second hide() is guarded by :popover-open
        controller.hide()
        expect(layer.hidePopover).toHaveBeenCalledTimes(1)
    })

    it('swallows popover errors gracefully when detached or unsupported', () => {
        const host = createMockHost()
        const layer = document.createElement('div')
        layer.showPopover = vi.fn(() => { throw new Error('InvalidStateError') })
        layer.hidePopover = vi.fn(() => { throw new Error('InvalidStateError') })

        const controller = new OverlayTopLayerController(host, {
            getElement: () => layer,
        })

        expect(() => controller.show()).not.toThrow()
        expect(() => controller.hide()).not.toThrow()
    })

    it('handles null element, missing popover methods, and throwing matches()', () => {
        const host = createMockHost()
        let layer: HTMLElement | null = null
        const controller = new OverlayTopLayerController(host, {
            getElement: () => layer,
        })

        expect(controller.isOpen()).toBe(false)
        controller.show()
        controller.hide()

        layer = document.createElement('div')
        Reflect.deleteProperty(layer, 'showPopover')
        Reflect.deleteProperty(layer, 'hidePopover')
        Object.defineProperty(layer, 'matches', {
            configurable: true,
            value       : () => { throw new Error('Selector unsupported') },
        })
        expect(controller.isOpen()).toBe(false)
        controller.show()
        controller.hide()
    })
})
