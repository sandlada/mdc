// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it, vi } from 'vitest'
import { redispatchEvent } from './redispatch'

describe('redispatchEvent', () => {
    it('re-dispatches an event from the target element and returns true when not canceled', () => {
        const host = document.createElement('div')
        const listener = vi.fn()
        host.addEventListener('change', listener)

        const original = new Event('change', { bubbles: true, cancelable: true })
        const dispatched = redispatchEvent(host, original)

        expect(listener).toHaveBeenCalledTimes(1)
        expect(dispatched).toBe(true)
        expect(original.defaultPrevented).toBe(false)
    })

    it('returns false and propagates preventDefault back to original event when canceled', () => {
        const host = document.createElement('div')
        host.addEventListener('change', (e) => e.preventDefault())

        const original = new Event('change', { bubbles: true, cancelable: true })
        const dispatched = redispatchEvent(host, original)

        expect(dispatched).toBe(false)
        expect(original.defaultPrevented).toBe(true)
    })

    it('preserves CustomEvent subclass and detail via Reflect.construct', () => {
        const host = document.createElement('div')
        let received: Event | undefined
        host.addEventListener('custom', (e) => {
            received = e
        })

        const original = new CustomEvent('custom', {
            detail: { value: 42 },
            bubbles: true,
            cancelable: true,
        })
        redispatchEvent(host, original)

        expect(received).toBeInstanceOf(CustomEvent)
        expect((received as CustomEvent<{ value: number }>).detail).toEqual({ value: 42 })
    })
})
