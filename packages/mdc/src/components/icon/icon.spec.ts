/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isServer } from 'lit'
import { MDCIcon } from './icon'
import { Styles } from './icon.style'
import { getIconLibrary, registerIconLibrary, unregisterIconLibrary } from './index'
import { isUnsafeUrl } from './internal/svg-loader'

describe('MDCIcon', () => {
    it('has correct default properties', () => {
        const icon = new MDCIcon()
        expect(icon.name).toBeUndefined()
        expect(icon.src).toBeUndefined()
        expect(icon.library).toBeUndefined()
        expect(icon.autoMirror).toBe(false)
        expect(icon.filled).toBe(false)
        expect(icon.weight).toBe(400)
        expect(icon.grade).toBe(0)
        expect(icon.opticalSize).toBe(24)
    })

    it('allows updating every property', () => {
        const icon = new MDCIcon()
        icon.name = 'send'
        icon.src = '/icons/send.svg'
        icon.library = 'heroicons'
        icon.autoMirror = true
        icon.filled = true
        icon.weight = 700
        icon.grade = 200
        icon.opticalSize = 48
        expect(icon.name).toBe('send')
        expect(icon.src).toBe('/icons/send.svg')
        expect(icon.library).toBe('heroicons')
        expect(icon.autoMirror).toBe(true)
        expect(icon.filled).toBe(true)
        expect(icon.weight).toBe(700)
        expect(icon.grade).toBe(200)
        expect(icon.opticalSize).toBe(48)
    })

    it('contains CSS rules for 1em sizing, SVG currentColor, RTL auto-mirror, reduced-motion, and forced-colors', () => {
        const cssText = Styles.map((s) => s.cssText).join('\n')
        expect(cssText).toContain('font-size: var(--_size)')
        expect(cssText).toContain('width: 1em')
        expect(cssText).toContain('height: 1em')
        expect(cssText).toContain(':host([auto-mirror]:dir(rtl)) .icon-container')
        expect(cssText).toContain('scale: -1 1')
        expect(cssText).toContain('.icon-container > svg:not([fill])')
        expect(cssText).toContain('fill: currentColor')
        expect(cssText).toContain('prefers-reduced-motion: reduce')
        expect(cssText).toContain('forced-colors: active')
    })

    it('is SSR-safe when isServer is true without invoking fetch or DOMParser', () => {
        expect(isServer).toBe(true)
        const originalFetch = globalThis.fetch
        const fetchSpy = vi.fn()
        globalThis.fetch = fetchSpy as unknown as typeof fetch

        try {
            const icon = new MDCIcon()
            icon.src = 'https://example.com/ssr.svg'
            icon.library = 'heroicons'
            icon.name = 'home'
            icon.autoMirror = true

            // Trigger Lit lifecycle hooks in server mode safely
            const changed = new Map<PropertyKey, unknown>([
                ['src', undefined],
                ['library', undefined],
                ['name', undefined],
            ])
            ;(icon as unknown as { updated(c: Map<PropertyKey, unknown>): void }).updated(changed)

            expect(fetchSpy).not.toHaveBeenCalled()
        } finally {
            globalThis.fetch = originalFetch
        }
    })
})

describe('Icon Library Registry', () => {
    const registered = new Set<string>()

    afterEach(() => {
        for (const name of registered) {
            unregisterIconLibrary(name)
        }
        registered.clear()
    })

    it('registers, retrieves, overwrites, and unregisters icon libraries', () => {
        const resolver1 = (name: string) => `/v1/${name}.svg`
        const resolver2 = (name: string) => `/v2/${name}.svg`
        const mutator = (svg: SVGElement) => {
            svg.setAttribute('data-mutated', 'true')
        }

        registered.add('heroicons')
        registerIconLibrary('heroicons', { resolver: resolver1 })
        expect(getIconLibrary('heroicons')?.resolver('home')).toBe('/v1/home.svg')

        registerIconLibrary('heroicons', { resolver: resolver2, mutator })
        const updated = getIconLibrary('heroicons')
        expect(updated?.resolver('home')).toBe('/v2/home.svg')
        expect(updated?.mutator).toBe(mutator)

        expect(unregisterIconLibrary('heroicons')).toBe(true)
        expect(unregisterIconLibrary('heroicons')).toBe(false)
        expect(getIconLibrary('heroicons')).toBeUndefined()
    })

    it('handles prototype-chain keys safely without prototype pollution', () => {
        expect(getIconLibrary('constructor')).toBeUndefined()
        expect(getIconLibrary('toString')).toBeUndefined()
        expect(getIconLibrary('__proto__')).toBeUndefined()

        registered.add('toString')
        registerIconLibrary('toString', { resolver: (n) => `/proto/${n}.svg` })
        expect(getIconLibrary('toString')?.resolver('a')).toBe('/proto/a.svg')
        expect(({}).toString()).toBe('[object Object]')
    })

    it.each([
        ['empty string', ''],
        ['whitespace string', '   '],
        ['null', null as unknown as string],
        ['undefined', undefined as unknown as string],
        ['number', 42 as unknown as string],
    ])('throws on invalid library name (%s)', (_label, invalidName) => {
        expect(() => registerIconLibrary(invalidName, { resolver: (n) => n })).toThrow('non-empty string')
        expect(() => unregisterIconLibrary(invalidName)).toThrow('non-empty string')
        expect(() => getIconLibrary(invalidName)).toThrow('non-empty string')
    })

    it.each([
        ['null config', null],
        ['primitive config', 'heroicons'],
        ['missing resolver', {}],
        ['non-function resolver', { resolver: '/icons/' }],
        ['non-function mutator', { resolver: (n: string) => n, mutator: 'invalid' }],
    ])('throws on invalid library configuration (%s)', (_label, invalidConfig) => {
        expect(() => registerIconLibrary('bad-lib', invalidConfig as never)).toThrow()
    })
})

describe('isUnsafeUrl', () => {
    it.each([
        ['javascript:alert(1)', true],
        ['  JaVaScRiPt:alert(1)', true],
        ['java\tscript:alert(1)', true],
        ['java\nscript:alert(1)', true],
        ['vbscript:msgbox(1)', true],
        ['data:text/html,<script>alert(1)</script>', true],
        ['data:application/xhtml+xml,<svg/>', true],
        ['data:text/javascript,alert(1)', true],
        ['https://example.com/icon.svg', false],
        ['/assets/icons/home.svg', false],
        ['data:image/svg+xml,<svg></svg>', false],
        ['#icon-id', false],
    ])('classifies %s as unsafe=%s', (url, expected) => {
        expect(isUnsafeUrl(url)).toBe(expected)
    })
})
