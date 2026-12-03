// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it, vi } from 'vitest'
import { dispatchActivationClick, forwardActivationClick, isActivationClick } from './activation'

const Probe = (el: HTMLElement) => {
    const results: boolean[] = []
    el.addEventListener('click', (e) => results.push(isActivationClick(e)))
    return results
}

describe('dispatchActivationClick', () => {
    it('dispatches a bubbling, non-composed MouseEvent and returns it', () => {
        const el = document.createElement('button')
        let got: MouseEvent | undefined
        el.addEventListener('click', (e) => (got = e))
        const returned = dispatchActivationClick(el)
        expect(got).toBe(returned)
        expect(returned).toBeInstanceOf(MouseEvent)
        expect(returned.bubbles).toBe(true)
        expect(returned.composed).toBe(false)
    })
})

describe('isActivationClick', () => {
    it('returns true for a direct click on the element', () => {
        const el = document.createElement('div')
        document.body.appendChild(el)
        const results = Probe(el)
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        expect(results).toEqual([true])
    })

    it('is stateless across consecutive synchronous clicks', () => {
        const el = document.createElement('div')
        document.body.appendChild(el)
        const results = Probe(el)
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        expect(results).toEqual([true, true])
    })

    it('returns false when the click originates from a descendant', () => {
        const el = document.createElement('div')
        const child = document.createElement('span')
        el.appendChild(child)
        document.body.appendChild(el)
        const results = Probe(el)
        child.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        expect(results).toEqual([false])
    })

    it('returns false when the target is disabled', () => {
        const el = document.createElement('div') as HTMLElement & { disabled: boolean }
        el.disabled = true
        document.body.appendChild(el)
        const results = Probe(el)
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        expect(results).toEqual([false])
    })

    it('returns false when the target is softDisabled', () => {
        const el = document.createElement('div') as HTMLElement & { softDisabled: boolean }
        el.softDisabled = true
        document.body.appendChild(el)
        const results = Probe(el)
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        expect(results).toEqual([false])
    })

    it('returns false when composedPath()[0] differs from target (retargeted)', () => {
        const host = document.createElement('div')
        const root = host.attachShadow({ mode: 'open' })
        const inner = document.createElement('button')
        root.appendChild(inner)
        document.body.appendChild(host)
        const results = Probe(host)
        inner.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
        expect(results).toEqual([false])
    })
})

describe('forwardActivationClick', () => {
    it('forwards an activation click to target and returns true', () => {
        const host = document.createElement('div')
        const target = document.createElement('button')
        document.body.appendChild(host)
        document.body.appendChild(target)

        const targetClick = vi.fn()
        target.addEventListener('click', targetClick)

        let forwarded = false
        host.addEventListener('click', (e) => {
            forwarded = forwardActivationClick(target, e)
        })

        host.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        expect(forwarded).toBe(true)
        expect(targetClick).toHaveBeenCalledTimes(1)
    })

    it('focuses focusTarget before dispatching activation click when provided', () => {
        const host = document.createElement('div')
        const target = document.createElement('button')
        const focusTarget = document.createElement('input')
        document.body.appendChild(host)
        document.body.appendChild(target)
        document.body.appendChild(focusTarget)

        const order: string[] = []
        focusTarget.focus = () => order.push('focus')
        target.addEventListener('click', () => order.push('click'))

        let forwarded = false
        host.addEventListener('click', (e) => {
            forwarded = forwardActivationClick(target, e, { focusTarget })
        })

        host.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        expect(forwarded).toBe(true)
        expect(order).toEqual(['focus', 'click'])
    })

    it('returns false and does not focus or click when target is null', () => {
        const host = document.createElement('div')
        const focusTarget = document.createElement('input')
        document.body.appendChild(host)

        const focusSpy = vi.spyOn(focusTarget, 'focus')
        let forwarded = true
        host.addEventListener('click', (e) => {
            forwarded = forwardActivationClick(null, e, { focusTarget })
        })

        host.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        expect(forwarded).toBe(false)
        expect(focusSpy).not.toHaveBeenCalled()
    })

    it('returns false and does not forward when event is not an activation click', () => {
        const host = document.createElement('div') as HTMLElement & { softDisabled: boolean }
        host.softDisabled = true
        const target = document.createElement('button')
        const focusTarget = document.createElement('input')
        document.body.appendChild(host)
        document.body.appendChild(target)

        const targetClick = vi.fn()
        const focusSpy = vi.spyOn(focusTarget, 'focus')
        target.addEventListener('click', targetClick)

        let forwarded = true
        host.addEventListener('click', (e) => {
            forwarded = forwardActivationClick(target, e, { focusTarget })
        })

        host.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        expect(forwarded).toBe(false)
        expect(focusSpy).not.toHaveBeenCalled()
        expect(targetClick).not.toHaveBeenCalled()
    })
})
