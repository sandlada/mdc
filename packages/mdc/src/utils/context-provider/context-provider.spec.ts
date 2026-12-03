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
    return value as Record<string, Record<string, boolean>> | undefined
}

describe('GlobalMDCContextProvider', () => {
    beforeEach(() => vi.resetModules())
    afterEach(() => {
        currentProvider?.reset()
        currentProvider = null
        vi.doUnmock('lit')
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
        mod.GlobalMDCContextProvider.attach({ ripple: { disabled: true } })
        expect(mod.GlobalMDCContextProvider.isAttached).toBe(false)
        expect(mod.GlobalMDCContextProvider.getConfig()).toEqual({
            ripple: {},
            focusRing: {},
            elevation: {},
        })
    })

    it('attach provides defaults with empty sections', async () => {
        const mod = await Load()
        expect(mod.GlobalMDCContextProvider.isAttached).toBe(false)
        mod.GlobalMDCContextProvider.attach()
        expect(mod.GlobalMDCContextProvider.isAttached).toBe(true)
        expect(Read(mod)).toEqual({ ripple: {}, focusRing: {}, elevation: {} })
    })

    it('attach applies initial config', async () => {
        const mod = await Load()
        mod.GlobalMDCContextProvider.attach({ ripple: { disabled: true } })
        expect(Read(mod)!.ripple).toEqual({ disabled: true })
        expect(mod.GlobalMDCContextProvider.getConfig().ripple).toEqual({ disabled: true })
    })

    it('second attach is ignored', async () => {
        const mod = await Load()
        mod.GlobalMDCContextProvider.attach({ ripple: { disabled: true } })
        mod.GlobalMDCContextProvider.attach({ ripple: { disabled: false } })
        expect(Read(mod)!.ripple.disabled).toBe(true)
    })

    it('setConfig merges per-section and keeps other keys', async () => {
        const mod = await Load()
        const p = mod.GlobalMDCContextProvider
        p.attach({ ripple: { disabled: true, disablePressStateLayer: true } })
        p.setConfig({ ripple: { disabled: false }, focusRing: { disabled: true } })
        expect(Read(mod)).toEqual({
            ripple: { disabled: false, disablePressStateLayer: true },
            focusRing: { disabled: true },
            elevation: {},
        })
    })

    it('successive setConfig calls accumulate', async () => {
        const mod = await Load()
        const p = mod.GlobalMDCContextProvider
        p.attach()
        p.setConfig({ elevation: { disabled: true } })
        p.setConfig({ ripple: { disabled: true } })
        const v = Read(mod)!
        expect(v.elevation.disabled).toBe(true)
        expect(v.ripple.disabled).toBe(true)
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
        p.attach({ ripple: { disabled: true }, focusRing: { disabled: true } })
        p.reset()
        expect(p.isAttached).toBe(false)
        expect(p.getConfig()).toEqual({
            ripple: {},
            focusRing: {},
            elevation: {},
        })
        expect(Read(mod)).toBeUndefined()

        p.attach()
        expect(Read(mod)).toEqual({
            ripple: {},
            focusRing: {},
            elevation: {},
        })
    })

    it('getConfig returns a defensive copy', async () => {
        const mod = await Load()
        const p = mod.GlobalMDCContextProvider
        p.attach({ ripple: { disabled: true } })
        const snapshot = p.getConfig()
        snapshot.ripple.disabled = false
        expect(p.getConfig().ripple.disabled).toBe(true)
    })
})
