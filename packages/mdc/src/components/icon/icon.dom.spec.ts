// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html } from 'lit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fixture } from '../../utils/testing/fixture'
import {
    MDCIcon,
    getIconLibrary,
    registerIconLibrary,
    unregisterIconLibrary,
} from './index'
import { clearIconCache } from './internal/svg-loader'

function createDeferred<T>() {
    let resolve!: (value: T) => void
    let reject!: (reason?: unknown) => void
    const promise = new Promise<T>((res, rej) => {
        resolve = res
        reject = rej
    })
    return { promise, resolve, reject }
}

function waitForEvent(target: EventTarget, type: string): Promise<Event> {
    return new Promise((resolve) => {
        target.addEventListener(type, (event) => resolve(event), { once: true })
    })
}

describe('mdc-icon (DOM)', () => {
    const registeredLibraries = new Set<string>()
    const originalFetch = globalThis.fetch

    beforeEach(() => {
        clearIconCache()
    })

    afterEach(() => {
        document.body.innerHTML = ''
        globalThis.fetch = originalFetch
        for (const name of registeredLibraries) {
            unregisterIconLibrary(name)
        }
        registeredLibraries.clear()
        clearIconCache()
        vi.restoreAllMocks()
    })

    it('is decorative (aria-hidden="true") and non-focusable by default', async () => {
        const el = await fixture<MDCIcon>(html`<mdc-icon name="home"></mdc-icon>`)

        expect(el.getAttribute('aria-hidden')).toBe('true')
        expect(el.tabIndex).toBe(-1)
        expect(el.shadowRoot!.querySelector('.icon-container')?.textContent?.trim()).toBe('home')
    })

    it('removes aria-hidden when aria-label or aria-labelledby is provided', async () => {
        const el = await fixture<MDCIcon>(html`<mdc-icon name="search" aria-label="Search"></mdc-icon>`)

        expect(el.hasAttribute('aria-hidden')).toBe(false)
        expect(el.getAttribute('aria-label')).toBe('Search')
    })

    it('dynamically updates aria-hidden when ariaLabel changes and respects explicit aria-hidden="false"', async () => {
        const el = await fixture<MDCIcon>(html`<mdc-icon name="star"></mdc-icon>`)
        expect(el.getAttribute('aria-hidden')).toBe('true')

        el.setAttribute('aria-label', 'Favorite')
        el.ariaLabel = 'Favorite'
        await el.updateComplete
        expect(el.hasAttribute('aria-hidden')).toBe(false)

        const explicit = await fixture<MDCIcon>(html`<mdc-icon name="info" aria-hidden="false"></mdc-icon>`)
        expect(explicit.getAttribute('aria-hidden')).toBe('false')
    })

    it('renders slotted icon content and applies font variation settings', async () => {
        const el = await fixture<MDCIcon>(html`<mdc-icon filled weight="600" grade="200" optical-size="48">settings</mdc-icon>`)
        const container = el.shadowRoot!.querySelector<HTMLElement>('.icon-container')!

        expect(container.style.fontVariationSettings).toContain("'FILL' 1")
        expect(container.style.fontVariationSettings).toContain("'wght' 600")
        expect(container.style.fontVariationSettings).toContain("'GRAD' 200")
        expect(container.style.fontVariationSettings).toContain("'opsz' 48")
        expect(container.querySelector('slot')).not.toBeNull()
    })

    it('fetches, sanitizes XSS payloads, renders SVG from src, and dispatches non-bubbling load event', async () => {
        const dirtySvg = `
            <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" onload="alert(1)" onclick="steal()">
                <script>alert('xss')</script>
                <foreignObject><body xmlns="http://www.w3.org/1999/xhtml"><script>alert(2)</script></body></foreignObject>
                <iframe src="https://evil.example"></iframe>
                <a href="javascript:alert(3)"><path id="safe-path" d="M10 10" onmouseover="alert(4)" /></a>
                <image href="data:text/html,&lt;script&gt;alert(5)&lt;/script&gt;" />
                <use href="java\tscript:alert(6)" />
                <animate attributeName="href" to="javascript:alert(7)" />
                <rect width="10" height="10" style="background: url(javascript:alert(8))" />
                <circle cx="12" cy="12" r="5" />
            </svg>
        `

        const fetchSpy = vi.fn(async () => new Response(dirtySvg, { status: 200 }))
        globalThis.fetch = fetchSpy as unknown as typeof fetch

        const el = document.createElement('mdc-icon') as MDCIcon
        const loadEvents: Event[] = []
        const parentLoadSpy = vi.fn()
        const wrapper = document.createElement('div')
        wrapper.addEventListener('load', parentLoadSpy)
        el.addEventListener('load', (e) => loadEvents.push(e))

        el.src = 'https://example.com/dirty.svg'
        wrapper.appendChild(el)
        document.body.appendChild(wrapper)

        await vi.waitFor(() => {
            expect(loadEvents).toHaveLength(1)
        })

        expect(fetchSpy).toHaveBeenCalledTimes(1)
        expect(loadEvents[0].bubbles).toBe(false)
        expect(loadEvents[0].composed).toBe(false)
        expect(parentLoadSpy).not.toHaveBeenCalled()

        const svg = el.shadowRoot!.querySelector('svg')
        expect(svg).not.toBeNull()
        expect(svg!.getAttribute('viewBox')).toBe('0 0 48 48')
        expect(svg!.hasAttribute('onload')).toBe(false)
        expect(svg!.hasAttribute('onclick')).toBe(false)
        expect(svg!.querySelector('script')).toBeNull()
        expect(svg!.querySelector('foreignObject')).toBeNull()
        expect(svg!.querySelector('iframe')).toBeNull()
        expect(svg!.querySelector('a')?.hasAttribute('href')).toBe(false)
        expect(svg!.querySelector('#safe-path')?.hasAttribute('onmouseover')).toBe(false)
        expect(svg!.querySelector('image')?.hasAttribute('href')).toBe(false)
        expect(svg!.querySelector('use')?.hasAttribute('href')).toBe(false)
        expect(svg!.querySelector('animate')?.hasAttribute('to')).toBe(false)
        expect(svg!.querySelector('rect')?.hasAttribute('style')).toBe(false)
        expect(svg!.querySelector('circle')).not.toBeNull()
    })

    it('supports data:image/svg+xml URLs (UTF-8 and base64) without network fetch', async () => {
        const fetchSpy = vi.fn()
        globalThis.fetch = fetchSpy as unknown as typeof fetch

        const svgMarkup = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M5 12h14"/></svg>'
        const el1 = await fixture<MDCIcon>(html`<mdc-icon .src=${`data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}`}></mdc-icon>`)
        await vi.waitFor(() => {
            expect(el1.shadowRoot!.querySelector('svg path')).not.toBeNull()
        })

        const b64 = btoa(svgMarkup)
        const el2 = await fixture<MDCIcon>(html`<mdc-icon .src=${`data:image/svg+xml;base64,${b64}`}></mdc-icon>`)
        await vi.waitFor(() => {
            expect(el2.shadowRoot!.querySelector('svg path')).not.toBeNull()
        })

        expect(fetchSpy).not.toHaveBeenCalled()
    })

    it('deduplicates concurrent and cached fetches for the same URL and clones SVG per instance', async () => {
        const deferred = createDeferred<Response>()
        const fetchSpy = vi.fn(() => deferred.promise)
        globalThis.fetch = fetchSpy as unknown as typeof fetch

        const el1 = document.createElement('mdc-icon') as MDCIcon
        const el2 = document.createElement('mdc-icon') as MDCIcon
        el1.src = 'https://example.com/shared.svg'
        el2.src = 'https://example.com/shared.svg'

        const p1 = waitForEvent(el1, 'load')
        const p2 = waitForEvent(el2, 'load')

        document.body.append(el1, el2)
        await Promise.all([el1.updateComplete, el2.updateComplete])

        expect(fetchSpy).toHaveBeenCalledTimes(1)

        deferred.resolve(new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M1 1"/></svg>', { status: 200 }))
        await Promise.all([p1, p2])

        const svg1 = el1.shadowRoot!.querySelector('svg')
        const svg2 = el2.shadowRoot!.querySelector('svg')
        expect(svg1).not.toBeNull()
        expect(svg2).not.toBeNull()
        expect(svg1).not.toBe(svg2)

        // Third instance hits resolved cache without another fetch
        const el3 = await fixture<MDCIcon>(html`<mdc-icon src="https://example.com/shared.svg"></mdc-icon>`)
        await vi.waitFor(() => {
            expect(el3.shadowRoot!.querySelector('svg')).not.toBeNull()
        })
        expect(fetchSpy).toHaveBeenCalledTimes(1)
    })

    it('cancels stale in-flight fetches when src changes mid-flight or clears back to ligature', async () => {
        const first = createDeferred<Response>()
        const second = createDeferred<Response>()

        const fetchSpy = vi.fn((url: string) => {
            if (url.includes('first.svg')) return first.promise
            return second.promise
        })
        globalThis.fetch = fetchSpy as unknown as typeof fetch

        const el = document.createElement('mdc-icon') as MDCIcon
        const loadUrls: string[] = []
        const errorSpy = vi.fn()
        el.addEventListener('load', () => {
            loadUrls.push(el.shadowRoot!.querySelector('svg')?.getAttribute('data-id') ?? 'missing')
        })
        el.addEventListener('error', errorSpy)

        el.src = 'https://example.com/first.svg'
        el.name = 'fallback_ligature'
        document.body.appendChild(el)
        await el.updateComplete

        // Switch src mid-flight
        el.src = 'https://example.com/second.svg'
        await el.updateComplete

        // Resolve stale first request after second request started
        first.resolve(new Response('<svg xmlns="http://www.w3.org/2000/svg" data-id="first"></svg>', { status: 200 }))
        await Promise.resolve()
        await el.updateComplete

        expect(loadUrls).toHaveLength(0)
        expect(el.shadowRoot!.querySelector('svg')).toBeNull()

        // Resolve second request
        second.resolve(new Response('<svg xmlns="http://www.w3.org/2000/svg" data-id="second"></svg>', { status: 200 }))
        await vi.waitFor(() => {
            expect(loadUrls).toEqual(['second'])
        })
        expect(errorSpy).not.toHaveBeenCalled()

        // Clearing src restores Material Symbols ligature rendering
        el.src = undefined
        await el.updateComplete
        expect(el.shadowRoot!.querySelector('svg')).toBeNull()
        expect(el.shadowRoot!.querySelector('.icon-container')?.textContent?.trim()).toBe('fallback_ligature')
    })

    it('dispatches non-bubbling error event on failed fetch or invalid SVG and evicts failed cache entry', async () => {
        let attempt = 0
        const fetchSpy = vi.fn(async () => {
            attempt++
            if (attempt === 1) {
                return new Response('Not found', { status: 404, statusText: 'Not Found' })
            }
            return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2 2"/></svg>', { status: 200 })
        })
        globalThis.fetch = fetchSpy as unknown as typeof fetch

        const el1 = document.createElement('mdc-icon') as MDCIcon
        const parentErrorSpy = vi.fn()
        const wrapper = document.createElement('div')
        wrapper.addEventListener('error', parentErrorSpy)

        const errPromise = waitForEvent(el1, 'error')
        el1.src = 'https://example.com/flaky.svg'
        wrapper.appendChild(el1)
        document.body.appendChild(wrapper)

        const errorEvent = (await errPromise) as CustomEvent<{ error: Error }>
        expect(errorEvent.bubbles).toBe(false)
        expect(errorEvent.composed).toBe(false)
        expect(errorEvent.detail.error).toBeInstanceOf(Error)
        expect(parentErrorSpy).not.toHaveBeenCalled()
        expect(el1.shadowRoot!.querySelector('svg')).toBeNull()

        // Retry with another element should not reuse failed cache entry
        const el2 = document.createElement('mdc-icon') as MDCIcon
        const loadPromise = waitForEvent(el2, 'load')
        el2.src = 'https://example.com/flaky.svg'
        document.body.appendChild(el2)
        await loadPromise

        expect(fetchSpy).toHaveBeenCalledTimes(2)
        expect(el2.shadowRoot!.querySelector('svg')).not.toBeNull()
    })

    it('dispatches error event when response body is not a valid SVG document', async () => {
        globalThis.fetch = vi.fn(async () => new Response('<html><body>not svg</body></html>', { status: 200 })) as unknown as typeof fetch

        const el = document.createElement('mdc-icon') as MDCIcon
        const errPromise = waitForEvent(el, 'error')
        el.src = 'https://example.com/not-svg.html'
        document.body.appendChild(el)

        const event = (await errPromise) as CustomEvent<{ error: Error }>
        expect(event.detail.error).toBeInstanceOf(Error)
        expect(el.shadowRoot!.querySelector('svg')).toBeNull()
    })

    it('resolves icons via registerIconLibrary, applies mutator per instance, and supports default library', async () => {
        globalThis.fetch = vi.fn(async (url: string) => {
            if (url.endsWith('/home.svg')) {
                return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M3 10L12 3l9 7"/></svg>', { status: 200 })
            }
            return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>', { status: 200 })
        }) as unknown as typeof fetch

        const mutator = vi.fn((svg: SVGElement) => {
            svg.setAttribute('fill', 'none')
            svg.setAttribute('stroke', 'currentColor')
        })

        registeredLibraries.add('heroicons')
        registerIconLibrary('heroicons', {
            resolver: (name) => `https://cdn.example/heroicons/${name}.svg`,
            mutator,
        })

        const el = document.createElement('mdc-icon') as MDCIcon
        const loadPromise = waitForEvent(el, 'load')
        el.library = 'heroicons'
        el.name = 'home'
        document.body.appendChild(el)
        await loadPromise

        const svg = el.shadowRoot!.querySelector('svg')!
        expect(svg).not.toBeNull()
        expect(svg.getAttribute('fill')).toBe('none')
        expect(svg.getAttribute('stroke')).toBe('currentColor')
        expect(mutator).toHaveBeenCalledTimes(1)

        // Optional 'default' library overrides bare name when explicitly registered
        registeredLibraries.add('default')
        registerIconLibrary('default', {
            resolver: (name) => `https://cdn.example/default/${name}.svg`,
        })

        const defaultEl = document.createElement('mdc-icon') as MDCIcon
        const defaultLoad = waitForEvent(defaultEl, 'load')
        defaultEl.name = 'globe'
        document.body.appendChild(defaultEl)
        await defaultLoad

        expect(defaultEl.shadowRoot!.querySelector('svg circle')).not.toBeNull()

        // Unregistering 'default' restores Material Symbols ligature behavior
        unregisterIconLibrary('default')
        expect(getIconLibrary('default')).toBeUndefined()
        await defaultEl.updateComplete
        expect(defaultEl.shadowRoot!.querySelector('svg')).toBeNull()
        expect(defaultEl.shadowRoot!.querySelector('.icon-container')?.textContent?.trim()).toBe('globe')
    })

    it('dispatches error for unregistered library and recovers when registered later', async () => {
        globalThis.fetch = vi.fn(async () => new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 4"/></svg>', { status: 200 })) as unknown as typeof fetch

        const el = document.createElement('mdc-icon') as MDCIcon
        const errPromise = waitForEvent(el, 'error')
        el.library = 'late-pack'
        el.name = 'bell'
        document.body.appendChild(el)

        await errPromise
        expect(el.shadowRoot!.querySelector('svg')).toBeNull()
        expect(el.shadowRoot!.querySelector('.icon-container')?.textContent?.trim()).toBe('')

        const loadPromise = waitForEvent(el, 'load')
        registeredLibraries.add('late-pack')
        registerIconLibrary('late-pack', {
            resolver: (name) => `https://cdn.example/late/${name}.svg`,
        })
        await loadPromise

        expect(el.shadowRoot!.querySelector('svg path')).not.toBeNull()
    })

    it('reflects auto-mirror attribute in RTL vs LTR contexts without breaking ligature or SVG rendering', async () => {
        const ltrContainer = document.createElement('div')
        ltrContainer.dir = 'ltr'
        const rtlContainer = document.createElement('div')
        rtlContainer.dir = 'rtl'

        const ltrIcon = document.createElement('mdc-icon') as MDCIcon
        ltrIcon.name = 'arrow_back'
        ltrIcon.autoMirror = true

        const rtlIcon = document.createElement('mdc-icon') as MDCIcon
        rtlIcon.name = 'arrow_back'
        rtlIcon.autoMirror = true

        const rtlSvgIcon = document.createElement('mdc-icon') as MDCIcon
        rtlSvgIcon.autoMirror = true
        rtlSvgIcon.src = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M15 19l-7-7 7-7"/></svg>')}`

        const nonMirroredRtlIcon = document.createElement('mdc-icon') as MDCIcon
        nonMirroredRtlIcon.name = 'search'

        ltrContainer.appendChild(ltrIcon)
        rtlContainer.append(rtlIcon, rtlSvgIcon, nonMirroredRtlIcon)
        document.body.append(ltrContainer, rtlContainer)

        await Promise.all([
            ltrIcon.updateComplete,
            rtlIcon.updateComplete,
            rtlSvgIcon.updateComplete,
            nonMirroredRtlIcon.updateComplete,
        ])

        expect(ltrIcon.hasAttribute('auto-mirror')).toBe(true)
        expect(rtlIcon.hasAttribute('auto-mirror')).toBe(true)
        expect(rtlSvgIcon.hasAttribute('auto-mirror')).toBe(true)
        expect(nonMirroredRtlIcon.hasAttribute('auto-mirror')).toBe(false)

        expect(ltrIcon.closest('[dir]')?.getAttribute('dir')).toBe('ltr')
        expect(rtlIcon.closest('[dir]')?.getAttribute('dir')).toBe('rtl')

        // Toggling autoMirror dynamically reflects to the auto-mirror attribute
        rtlIcon.autoMirror = false
        await rtlIcon.updateComplete
        expect(rtlIcon.hasAttribute('auto-mirror')).toBe(false)

        rtlIcon.autoMirror = true
        await rtlIcon.updateComplete
        expect(rtlIcon.hasAttribute('auto-mirror')).toBe(true)

        // Material Symbols ligature and SVG stay intact inside .icon-container
        expect(rtlIcon.shadowRoot!.querySelector('.icon-container')?.textContent?.trim()).toBe('arrow_back')
        await vi.waitFor(() => {
            expect(rtlSvgIcon.shadowRoot!.querySelector('svg path')).not.toBeNull()
        })
    })

    it('suppresses stale load/error events when disconnected mid-flight', async () => {
        const deferred = createDeferred<Response>()
        globalThis.fetch = vi.fn(() => deferred.promise) as unknown as typeof fetch

        const el = document.createElement('mdc-icon') as MDCIcon
        const loadSpy = vi.fn()
        const errorSpy = vi.fn()
        el.addEventListener('load', loadSpy)
        el.addEventListener('error', errorSpy)

        el.src = 'https://example.com/disconnected.svg'
        document.body.appendChild(el)
        await el.updateComplete

        el.remove()
        deferred.resolve(new Response('<svg xmlns="http://www.w3.org/2000/svg"><path d="M1 1"/></svg>', { status: 200 }))
        await Promise.resolve()
        await el.updateComplete

        expect(loadSpy).not.toHaveBeenCalled()
        expect(errorSpy).not.toHaveBeenCalled()
    })
})
