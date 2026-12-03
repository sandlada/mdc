// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, LitElement } from 'lit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AdaptiveInfoController, observeAdaptiveInfo } from './adaptive-info-controller'
import { AdaptiveBreakpointSource, WindowHeightSizeClass, WindowWidthSizeClass } from './window-size-class'

class AdaptiveHostElement extends LitElement {
    public readonly adaptive = new AdaptiveInfoController(this)
    public renderCount = 0

    protected override render() {
        this.renderCount++
        return html`<span data-width=${this.adaptive.widthSizeClass} data-height=${this.adaptive.heightSizeClass}></span>`
    }
}

if (!customElements.get('test-adaptive-host')) {
    customElements.define('test-adaptive-host', AdaptiveHostElement)
}

type ResizeCallback = (entries: ResizeObserverEntry[], observer: ResizeObserver) => void

let observedEntries: Map<Element, ResizeCallback>
let originalResizeObserver: typeof ResizeObserver

const setViewportSize = (width: number, height: number): void => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width })
    Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: height })
    window.dispatchEvent(new Event('resize'))
}

const triggerContainerResize = (element: Element, width: number, height: number): void => {
    element.getBoundingClientRect = () => new DOMRect(0, 0, width, height)
    const callback = observedEntries.get(element)
    if (!callback) return
    callback(
        [{
            target       : element,
            contentRect  : new DOMRectReadOnly(0, 0, width, height),
            contentBoxSize: [{ inlineSize: width, blockSize: height }],
        } as unknown as ResizeObserverEntry],
        {} as ResizeObserver,
    )
}

describe('AdaptiveInfoController and observeAdaptiveInfo', () => {
    beforeEach(() => {
        observedEntries = new Map()
        originalResizeObserver = globalThis.ResizeObserver
        globalThis.ResizeObserver = class MockResizeObserver {
            private readonly callback: ResizeCallback
            public constructor(callback: ResizeCallback) {
                this.callback = callback
            }
            public observe(target: Element): void {
                observedEntries.set(target, this.callback)
            }
            public unobserve(target: Element): void {
                observedEntries.delete(target)
            }
            public disconnect(): void {
                for (const [el, cb] of observedEntries) {
                    if (cb === this.callback) observedEntries.delete(el)
                }
            }
        } as unknown as typeof ResizeObserver
        setViewportSize(1024, 768)
    })

    afterEach(() => {
        globalThis.ResizeObserver = originalResizeObserver
        document.body.innerHTML = ''
    })

    it('reactively updates a Lit host when container size classes change and skips redundant updates', async () => {
        const host = document.createElement('test-adaptive-host') as AdaptiveHostElement
        host.getBoundingClientRect = () => new DOMRect(0, 0, 500, 600)
        document.body.appendChild(host)
        await host.updateComplete

        expect(host.adaptive.widthSizeClass).toBe(WindowWidthSizeClass.Compact)
        expect(host.adaptive.heightSizeClass).toBe(WindowHeightSizeClass.Medium)
        expect(host.adaptive.isWidthAtLeast(WindowWidthSizeClass.Medium)).toBe(false)
        const rendersAfterInitial = host.renderCount

        // Resize within the same size class (Compact width, Medium height) -> should NOT re-render
        triggerContainerResize(host, 550, 650)
        await host.updateComplete
        expect(host.renderCount).toBe(rendersAfterInitial)

        // Cross into Expanded width + Expanded height -> should re-render
        triggerContainerResize(host, 960, 920)
        await host.updateComplete
        expect(host.adaptive.widthSizeClass).toBe(WindowWidthSizeClass.Expanded)
        expect(host.adaptive.heightSizeClass).toBe(WindowHeightSizeClass.Expanded)
        expect(host.adaptive.isWidthAtLeast(WindowWidthSizeClass.Expanded)).toBe(true)
        expect(host.adaptive.isHeightAtLeast(WindowHeightSizeClass.Expanded)).toBe(true)
        expect(host.renderCount).toBe(rendersAfterInitial + 1)
    })

    it('switches dynamically between container and viewport breakpoint sources', async () => {
        setViewportSize(1400, 950)
        const host = document.createElement('test-adaptive-host') as AdaptiveHostElement
        host.getBoundingClientRect = () => new DOMRect(0, 0, 480, 600)
        document.body.appendChild(host)
        await host.updateComplete

        expect(host.adaptive.widthSizeClass).toBe(WindowWidthSizeClass.Compact)

        host.adaptive.source = AdaptiveBreakpointSource.Viewport
        await host.updateComplete
        expect(host.adaptive.widthSizeClass).toBe(WindowWidthSizeClass.Large)
        expect(host.adaptive.heightSizeClass).toBe(WindowHeightSizeClass.Expanded)

        setViewportSize(1680, 950)
        await host.updateComplete
        expect(host.adaptive.widthSizeClass).toBe(WindowWidthSizeClass.ExtraLarge)

        expect(() => {
            host.adaptive.source = 'invalid' as AdaptiveBreakpointSource
        }).toThrow()
    })

    it('supports framework-agnostic observeAdaptiveInfo with cleanup', () => {
        const callback = vi.fn()
        setViewportSize(700, 500)
        const stop = observeAdaptiveInfo({ source: AdaptiveBreakpointSource.Viewport }, callback)

        expect(callback).toHaveBeenCalledTimes(1)
        expect(callback.mock.lastCall?.[0].windowSizeClass.widthSizeClass).toBe(WindowWidthSizeClass.Medium)

        setViewportSize(1300, 500)
        expect(callback).toHaveBeenCalledTimes(2)
        expect(callback.mock.lastCall?.[0].windowSizeClass.widthSizeClass).toBe(WindowWidthSizeClass.Large)

        stop()
        setViewportSize(400, 400)
        expect(callback).toHaveBeenCalledTimes(2)
    })

    it('throws when container observation has no target element', () => {
        expect(() => observeAdaptiveInfo({ source: AdaptiveBreakpointSource.Container }, () => {})).toThrow()
    })

    it('uses borderBoxSize consistently and calls getBoundingClientRect at most once per ResizeObserver callback', () => {
        const el = document.createElement('div')
        const rectSpy = vi.fn(() => new DOMRect(0, 0, 500, 500))
        el.getBoundingClientRect = rectSpy
        const callback = vi.fn()

        const stop = observeAdaptiveInfo({ source: AdaptiveBreakpointSource.Container, target: el, trackDimensions: true }, callback)
        expect(rectSpy).toHaveBeenCalledTimes(1)

        const resizeCallback = observedEntries.get(el)!
        resizeCallback(
            [{
                target        : el,
                borderBoxSize : [{ inlineSize: 700, blockSize: 600 }],
                contentBoxSize: [{ inlineSize: 680, blockSize: 580 }],
            } as unknown as ResizeObserverEntry],
            {} as ResizeObserver,
        )
        expect(callback.mock.lastCall?.[0].windowSizeClass.width).toBe(700)
        expect(callback.mock.lastCall?.[0].windowSizeClass.height).toBe(600)
        expect(rectSpy).toHaveBeenCalledTimes(1)

        resizeCallback(
            [{ target: el } as unknown as ResizeObserverEntry],
            {} as ResizeObserver,
        )
        expect(rectSpy).toHaveBeenCalledTimes(2)
        stop()
    })
})
