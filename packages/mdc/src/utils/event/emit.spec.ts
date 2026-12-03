// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, expectTypeOf, it } from 'vitest'
import { createEventEmitter, emitEvent } from './emit'

interface TestEvents {
    'open': Event
    'value-change': CustomEvent<{ value: number }>
    'optional-detail': CustomEvent<{ note: string } | undefined>
}

describe('emitEvent', () => {
    it('dispatches a plain Event with default flags when detail is omitted or undefined', () => {
        const target = document.createElement('div')
        let received: Event | undefined
        target.addEventListener('ping', (e) => {
            received = e
        })

        const result = emitEvent(target, 'ping')

        expect(result).toBe(true)
        expect(received).toBeInstanceOf(Event)
        expect(received).not.toBeInstanceOf(CustomEvent)
        expect(received?.bubbles).toBe(true)
        expect(received?.composed).toBe(true)
        expect(received?.cancelable).toBe(false)
    })

    it('dispatches a CustomEvent when detail is provided (including falsy/null values)', () => {
        const target = document.createElement('div')
        let received: Event | undefined
        target.addEventListener('count', (e) => {
            received = e
        })

        emitEvent(target, 'count', { detail: 0 })

        expect(received).toBeInstanceOf(CustomEvent)
        expect((received as CustomEvent<number>).detail).toBe(0)
    })

    it('respects bubbles, composed, and cancelable overrides and returns false when canceled', () => {
        const target = document.createElement('div')
        let received: Event | undefined
        target.addEventListener('cancel-me', (e) => {
            received = e
            e.preventDefault()
        })

        const dispatched = emitEvent(target, 'cancel-me', {
            bubbles: false,
            composed: false,
            cancelable: true,
        })

        expect(dispatched).toBe(false)
        expect(received?.bubbles).toBe(false)
        expect(received?.composed).toBe(false)
        expect(received?.cancelable).toBe(true)
        expect(received?.defaultPrevented).toBe(true)
    })
})

describe('createEventEmitter', () => {
    it('emits typed Event and CustomEvent payloads against an EventMap interface', () => {
        const target = document.createElement('div')
        const emit = createEventEmitter<TestEvents>(target)

        let openEvent: Event | undefined
        let changeEvent: CustomEvent<{ value: number }> | undefined

        target.addEventListener('open', (e) => {
            openEvent = e
        })
        target.addEventListener('value-change', (e) => {
            changeEvent = e as CustomEvent<{ value: number }>
        })

        expect(emit('open')).toBe(true)
        expect(emit('value-change', { detail: { value: 7 } })).toBe(true)
        expect(emit('optional-detail')).toBe(true)

        expect(openEvent).toBeInstanceOf(Event)
        expect(openEvent).not.toBeInstanceOf(CustomEvent)
        expect(changeEvent).toBeInstanceOf(CustomEvent)
        expect(changeEvent?.detail).toEqual({ value: 7 })
    })

    it('enforces event names and detail payloads at compile time', () => {
        const target = new EventTarget()
        const emit = createEventEmitter<TestEvents>(target)

        expectTypeOf(emit).parameter(0).toEqualTypeOf<keyof TestEvents>()
        // @ts-expect-error unknown event name
        emit('unknown')
        // @ts-expect-error missing required detail
        emit('value-change')
        // @ts-expect-error wrong detail payload type
        emit('value-change', { detail: { value: 'wrong' } })
    })
})
