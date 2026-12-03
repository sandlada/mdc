/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from 'vitest'
import { NavigationStateStore } from './navigation-state-store'

describe('NavigationStateStore', () => {
    it('tracks active value per scope and notifies subscribers', () => {
        const store = NavigationStateStore.Instance
        const scope = `test-scope-${Math.random()}`
        const listener = vi.fn()

        const unsubscribe = store.subscribe(scope, listener)
        expect(store.getActive(scope)).toBeNull()

        store.setActive(scope, '/home', { source: 'user', trigger: 'pointer' })
        expect(store.getActive(scope)).toBe('/home')
        expect(listener).toHaveBeenCalledTimes(1)
        expect(listener).toHaveBeenCalledWith(
            expect.objectContaining({
                scope,
                activeValue: '/home',
                previousValue: null,
                changed: true,
                source: 'user',
                trigger: 'pointer',
            })
        )

        unsubscribe()
        store.setActive(scope, '/settings')
        expect(listener).toHaveBeenCalledTimes(1)
        store.clearScope(scope)
    })

    it('returns undefined for uninitialized scope without mutating internal map', () => {
        const store = NavigationStateStore.Instance
        const scope = `uninitialized-${Math.random()}`

        expect(store.getActive(scope)).toBeUndefined()
        expect((store as unknown as { scopes: Map<string, unknown> }).scopes.has(scope)).toBe(false)
    })

    it('throws on empty or whitespace scope', () => {
        const store = NavigationStateStore.Instance

        expect(() => store.getActive('')).toThrow(/non-empty/)
        expect(() => store.getActive('   ')).toThrow(/non-empty/)
        expect(() => store.setActive('  ', '/home')).toThrow(/non-empty/)
        expect(() => store.subscribe('', () => {})).toThrow(/non-empty/)
    })

    it('unsubscribes automatically when AbortSignal aborts', () => {
        const store = NavigationStateStore.Instance
        const scope = `abort-scope-${Math.random()}`
        const controller = new AbortController()
        const listener = vi.fn()

        store.subscribe(scope, listener, { signal: controller.signal })
        store.setActive(scope, '/a')
        expect(listener).toHaveBeenCalledTimes(1)

        controller.abort()
        store.setActive(scope, '/b')
        expect(listener).toHaveBeenCalledTimes(1)

        const preAborted = new AbortController()
        preAborted.abort()
        const lateListener = vi.fn()
        store.subscribe(scope, lateListener, { signal: preAborted.signal })
        store.setActive(scope, '/c')
        expect(lateListener).not.toHaveBeenCalled()

        store.clearScope(scope)
    })
})
