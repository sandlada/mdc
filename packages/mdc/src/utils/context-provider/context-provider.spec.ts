/**
 * @license
 * Copyright 2025 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let currentProvider: { reset(): void } | null = null

const Load = async (isServer = false) => {
    vi.resetModules()
    vi.doMock('lit', async (importOriginal) => ({
        ...(await importOriginal<typeof import('lit')>()),
        isServer,
    }))
    const mod = await import('./context-provider')
    currentProvider = mod.GlobalMDCContextProvider
    return mod
}

const Read = (mod: Awaited<ReturnType<typeof Load>>) => {
    let value: unknown
    const consumer = document.createElement('div')
    document.body.appendChild(consumer)
    const event = new Event('context-request', { bubbles: true, composed: true })
    Object.assign(event, {
        context: mod.GlobalMDCContext,
        contextTarget: consumer,
        callback: (v: unknown) => (value = v),
        subscribe: false,
    })
    consumer.dispatchEvent(event)
    consumer.remove()
    return value as import('./context-provider').GlobalMDCContextConfig | undefined
}

const DefaultConfig = {
    ripple: {},
    focusRing: {},
    elevation: {},
    motionScheme: 'expressive',
    locale: '',
    messages: {},
    defaults: {},
}

describe('GlobalMDCContextProvider', () => {
    beforeEach(() => {
        vi.resetModules()
        document.documentElement.removeAttribute('lang')
        document.body.innerHTML = ''
    })
    afterEach(() => {
        currentProvider?.reset()
        currentProvider = null
        vi.doUnmock('lit')
        vi.restoreAllMocks()
    })

    it('uses a well-known global symbol for the context key', async () => {
        const mod = await Load()
        expect(mod.GlobalMDCContext).toBe(Symbol.for('mdc-global-context'))
    })

    it('setConfig before attach throws', async () => {
        const { GlobalMDCContextProvider } = await Load()
        expect(() => GlobalMDCContextProvider.setConfig({})).toThrow('not attached')
    })

    it('attach is a no-op when isServer is true', async () => {
        const mod = await Load(true)
        mod.GlobalMDCContextProvider.attach({ ripple: { disabled: true }, motionScheme: 'standard' })
        expect(mod.GlobalMDCContextProvider.isAttached).toBe(false)
        expect(mod.GlobalMDCContextProvider.getConfig()).toEqual(DefaultConfig)
    })

    it('attach provides defaults including motionScheme, locale, messages, and defaults', async () => {
        const mod = await Load()
        expect(mod.GlobalMDCContextProvider.isAttached).toBe(false)
        mod.GlobalMDCContextProvider.attach()
        expect(mod.GlobalMDCContextProvider.isAttached).toBe(true)
        expect(Read(mod)).toEqual(DefaultConfig)
    })

    it('attach applies initial config', async () => {
        const mod = await Load()
        mod.GlobalMDCContextProvider.attach({
            ripple: { disabled: true },
            motionScheme: 'standard',
            locale: 'zh-CN',
            messages: { close: '关闭' },
            defaults: { 'mdc-button': { variant: 'outlined', size: 'medium' } },
        })
        const read = Read(mod)!
        expect(read.ripple).toEqual({ disabled: true })
        expect(read.motionScheme).toBe('standard')
        expect(read.locale).toBe('zh-CN')
        expect(read.messages).toEqual({ close: '关闭' })
        expect(read.defaults).toEqual({ 'mdc-button': { variant: 'outlined', size: 'medium' } })
        expect(mod.GlobalMDCContextProvider.getConfig().motionScheme).toBe('standard')
    })

    it('second attach is ignored', async () => {
        const mod = await Load()
        mod.GlobalMDCContextProvider.attach({ ripple: { disabled: true }, motionScheme: 'standard' })
        mod.GlobalMDCContextProvider.attach({ ripple: { disabled: false }, motionScheme: 'expressive' })
        expect(Read(mod)!.ripple.disabled).toBe(true)
        expect(Read(mod)!.motionScheme).toBe('standard')
    })

    it('setConfig merges per-section, messages, and per-tag defaults while keeping other keys', async () => {
        const mod = await Load()
        const p = mod.GlobalMDCContextProvider
        p.attach({
            ripple: { disabled: true, disablePressStateLayer: true },
            locale: 'en-US',
            messages: { close: 'Close', nested: { ok: 'OK', cancel: 'Cancel' } },
            defaults: {
                'mdc-button': { variant: 'outlined', shape: 'square' },
                'mdc-checkbox': { required: true },
            },
        })
        p.setConfig({
            ripple: { disabled: false },
            focusRing: { disabled: true },
            motionScheme: 'standard',
            messages: { nested: { ok: 'Confirm' }, submit: 'Submit' },
            defaults: {
                'mdc-button': { size: 'large', shape: undefined },
                'mdc-switch': { selected: true },
            },
        })
        expect(Read(mod)).toEqual({
            ripple: { disabled: false, disablePressStateLayer: true },
            focusRing: { disabled: true },
            elevation: {},
            motionScheme: 'standard',
            locale: 'en-US',
            messages: { close: 'Close', nested: { ok: 'Confirm', cancel: 'Cancel' }, submit: 'Submit' },
            defaults: {
                'mdc-button': { variant: 'outlined', size: 'large' },
                'mdc-checkbox': { required: true },
                'mdc-switch': { selected: true },
            },
        })
    })

    it('normalizes tag names in defaults to lowercase and ignores prototype keys', async () => {
        const mod = await Load()
        const p = mod.GlobalMDCContextProvider
        const maliciousDefaults = JSON.parse('{"MDC-Button":{"variant":"text"},"__proto__":{"polluted":true}}')
        p.attach({ defaults: maliciousDefaults })
        const cfg = p.getConfig()
        expect(cfg.defaults['mdc-button']).toEqual({ variant: 'text' })
        expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    })

    it('throws on invalid motionScheme or non-string locale', async () => {
        const mod = await Load()
        const p = mod.GlobalMDCContextProvider
        p.attach()
        expect(() => p.setConfig({ motionScheme: 'bouncy' as never })).toThrow('Invalid motionScheme')
        expect(() => p.setConfig({ locale: 123 as never })).toThrow('Invalid locale')
    })

    it('successive setConfig calls accumulate and allow clearing locale', async () => {
        const mod = await Load()
        const p = mod.GlobalMDCContextProvider
        p.attach({ locale: 'ja-JP' })
        p.setConfig({ elevation: { disabled: true } })
        p.setConfig({ ripple: { disabled: true } })
        const v = Read(mod)!
        expect(v.elevation.disabled).toBe(true)
        expect(v.ripple.disabled).toBe(true)
        expect(v.locale).toBe('ja-JP')

        p.setConfig({ locale: '' })
        expect(Read(mod)!.locale).toBe('')
    })

    it('detach removes provider listeners and marks isAttached false', async () => {
        const mod = await Load()
        const p = mod.GlobalMDCContextProvider
        p.attach({ ripple: { disabled: true } })
        expect(p.isAttached).toBe(true)
        expect(Read(mod)).toBeDefined()

        p.detach()
        expect(p.isAttached).toBe(false)
        expect(Read(mod)).toBeUndefined()
    })

    it('reset detaches and clears config back to defaults', async () => {
        const mod = await Load()
        const p = mod.GlobalMDCContextProvider
        p.attach({
            ripple: { disabled: true },
            focusRing: { disabled: true },
            motionScheme: 'standard',
            locale: 'fr-FR',
            messages: { a: '1' },
            defaults: { 'mdc-button': { variant: 'text' } },
        })
        p.reset()
        expect(p.isAttached).toBe(false)
        expect(p.getConfig()).toEqual(DefaultConfig)
        expect(Read(mod)).toBeUndefined()

        p.attach()
        expect(Read(mod)).toEqual(DefaultConfig)
    })

    it('getConfig returns a deep defensive copy for nested defaults and messages', async () => {
        const mod = await Load()
        const p = mod.GlobalMDCContextProvider
        p.attach({
            ripple: { disabled: true },
            messages: { nested: { ok: 'OK' } },
            defaults: { 'mdc-button': { variant: 'outlined' } },
        })
        const snapshot = p.getConfig()
        snapshot.ripple.disabled = false
        snapshot.defaults['mdc-button']!.variant = 'text'
        ;(snapshot.messages.nested as Record<string, string>).ok = 'Mutated'

        const fresh = p.getConfig()
        expect(fresh.ripple.disabled).toBe(true)
        expect(fresh.defaults['mdc-button']!.variant).toBe('outlined')
        expect((fresh.messages.nested as Record<string, string>).ok).toBe('OK')
    })

    describe('resolveMotionScheme & resolveLocale', () => {
        it('resolveMotionScheme defaults to expressive and throws on invalid scheme', async () => {
            const mod = await Load()
            expect(mod.resolveMotionScheme(undefined)).toBe('expressive')
            expect(mod.resolveMotionScheme({})).toBe('expressive')
            expect(mod.resolveMotionScheme({ motionScheme: 'standard' })).toBe('standard')
            expect(mod.resolveMotionScheme({ motionScheme: 'expressive' })).toBe('expressive')
            expect(() => mod.resolveMotionScheme({ motionScheme: 'invalid' as never })).toThrow('Invalid motionScheme')
        })

        it('resolveLocale respects GlobalMDCContext.locale override > DOM [lang] > navigator.language', async () => {
            const mod = await Load()
            vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB')
            document.documentElement.setAttribute('lang', 'de-DE')

            const wrapper = document.createElement('div')
            wrapper.setAttribute('lang', 'fr-FR')
            const child = document.createElement('span')
            wrapper.appendChild(child)
            document.body.appendChild(wrapper)

            expect(mod.resolveLocale({ locale: 'zh-CN' })(child)).toBe('zh-CN')
            expect(mod.resolveLocale({ locale: '' })(child)).toBe('fr-FR')
            expect(mod.resolveLocale({})(child)).toBe('fr-FR')

            wrapper.removeAttribute('lang')
            expect(mod.resolveLocale({})(child)).toBe('de-DE')

            document.documentElement.removeAttribute('lang')
            expect(mod.resolveLocale({})(child)).toBe('en-GB')
        })

        it('resolveLocale crosses shadow DOM boundaries to find host [lang]', async () => {
            const mod = await Load()
            const host = document.createElement('div')
            host.setAttribute('lang', 'es-ES')
            const shadow = host.attachShadow({ mode: 'open' })
            const inner = document.createElement('div')
            shadow.appendChild(inner)
            document.body.appendChild(host)

            expect(mod.resolveLocale({})(inner)).toBe('es-ES')
        })
    })
})
