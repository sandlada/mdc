// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2025 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { LitElement } from 'lit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Internals, mixinElementInternals } from '../behaviors/element-internals'
import { composeMixin, hasMixin } from '../compose-mixin'
import { FormSubmitterTypes, mixinFormSubmitter } from './form-submitter'

let MockIsServer = false
vi.mock('lit', async (importOriginal) => ({
    ...(await importOriginal<typeof import('lit')>()),
    get isServer() {
        return MockIsServer
    },
}))

const FakeForm = () => {
    const target = new EventTarget()
    return {
        reset: vi.fn(),
        requestSubmit: vi.fn(),
        addEventListener: vi.fn(
            (
                type: string,
                listener: EventListenerOrEventListenerObject | null,
                options?: boolean | AddEventListenerOptions,
            ) => target.addEventListener(type, listener, options),
        ),
        dispatchEvent: (event: Event) => target.dispatchEvent(event),
    }
}

let CurrentForm: ReturnType<typeof FakeForm> | null = null

class Submitter extends composeMixin(mixinFormSubmitter)(LitElement) {}
customElements.define('test-form-submitter', Submitter)

class SoftDisableableSubmitter extends composeMixin(mixinFormSubmitter)(LitElement) {
    public softDisabled = false
}
customElements.define('test-soft-disabled-submitter', SoftDisableableSubmitter)

describe('mixinFormSubmitter', () => {
    let setFormValue: ReturnType<typeof vi.fn>
    const FakeLabels = {} as NodeList

    beforeEach(() => {
        MockIsServer = false
        CurrentForm = FakeForm()
        setFormValue = vi.fn()
        vi.spyOn(HTMLElement.prototype, 'attachInternals').mockImplementation(
            () => ({ form: CurrentForm, labels: FakeLabels, setFormValue }) as unknown as ElementInternals,
        )
    })

    afterEach(() => {
        MockIsServer = false
        vi.restoreAllMocks()
    })

    const DispatchClick = (el: HTMLElement, init?: EventInit) => {
        const e = new MouseEvent('click', { bubbles: true, cancelable: true, ...init })
        el.dispatchEvent(e)
        return e
    }

    it('exports FormSubmitterTypes constants', () => {
        expect(FormSubmitterTypes).toEqual({
            Submit: 'submit',
            Reset: 'reset',
            Button: 'button',
        })
    })

    it('auto-composes mixinElementInternals and is idempotent via defineMixin', () => {
        expect(hasMixin(Submitter, mixinFormSubmitter)).toBe(true)
        expect(hasMixin(Submitter, mixinElementInternals)).toBe(true)
        expect(mixinFormSubmitter(Submitter as never)).toBe(Submitter)
    })

    it('declares formAssociated = true and exposes form, labels, name, disabled, type, value', () => {
        expect(Submitter.formAssociated).toBe(true)
        const el = new Submitter()
        expect(el.form).toBe(CurrentForm)
        expect(el.labels).toBe(FakeLabels)
        expect(el.type).toBe(FormSubmitterTypes.Submit)
        expect(el.value).toBe('')
        expect(el.name).toBe('')
        expect(el.disabled).toBe(false)

        el.name = 'action'
        expect(el.getAttribute('name')).toBe('action')
        expect(el.name).toBe('action')

        el.formDisabledCallback(true)
        expect(el.disabled).toBe(true)
        expect(el.hasAttribute('disabled')).toBe(true)
        el.formDisabledCallback(false)
        expect(el.disabled).toBe(false)
        expect(el.hasAttribute('disabled')).toBe(false)
    })

    it('submit type: synchronously sets form value during requestSubmit and resets it in finally', () => {
        const el = new Submitter()
        el.value = 'val'
        const callOrder: string[] = []
        setFormValue.mockImplementation((v: string | null) => {
            callOrder.push(`setFormValue:${String(v)}`)
        })
        CurrentForm!.requestSubmit.mockImplementation(() => {
            callOrder.push('requestSubmit')
        })

        DispatchClick(el)

        expect(callOrder).toEqual([
            'setFormValue:val',
            'requestSubmit',
            'setFormValue:null',
        ])
        expect(CurrentForm!.requestSubmit).toHaveBeenCalledTimes(1)
        expect(CurrentForm!.reset).not.toHaveBeenCalled()
    })

    it('reset type: synchronously resets the form and does not submit', () => {
        const el = new Submitter()
        el.type = FormSubmitterTypes.Reset
        DispatchClick(el)
        expect(CurrentForm!.reset).toHaveBeenCalledTimes(1)
        expect(CurrentForm!.requestSubmit).not.toHaveBeenCalled()
    })

    it('button type: does nothing', () => {
        const el = new Submitter()
        el.type = FormSubmitterTypes.Button
        DispatchClick(el)
        expect(CurrentForm!.requestSubmit).not.toHaveBeenCalled()
        expect(CurrentForm!.reset).not.toHaveBeenCalled()
        expect(setFormValue).not.toHaveBeenCalled()
    })

    it('does nothing without an associated form', () => {
        CurrentForm = null
        const el = new Submitter()
        expect(() => DispatchClick(el)).not.toThrow()
        expect(setFormValue).not.toHaveBeenCalled()
    })

    it('respects defaultPrevented set by later bubbling listeners synchronously', () => {
        const el = new Submitter()
        el.addEventListener('click', (e) => e.preventDefault())
        DispatchClick(el)
        expect(CurrentForm!.requestSubmit).not.toHaveBeenCalled()
        expect(setFormValue).not.toHaveBeenCalled()
    })

    it('blocks submission when disabled is true', () => {
        const el = new Submitter()
        el.disabled = true
        DispatchClick(el)
        expect(CurrentForm!.requestSubmit).not.toHaveBeenCalled()
        expect(setFormValue).not.toHaveBeenCalled()
    })

    it('blocks submission when softDisabled is true', () => {
        const el = new SoftDisableableSubmitter()
        el.softDisabled = true
        DispatchClick(el)
        expect(CurrentForm!.requestSubmit).not.toHaveBeenCalled()
        expect(setFormValue).not.toHaveBeenCalled()
    })

    it('patches submit event with submitter when requestSubmit dispatches submit', () => {
        const el = new Submitter()
        let capturedSubmitter: unknown
        CurrentForm!.addEventListener('submit', (e) => {
            capturedSubmitter = (e as SubmitEvent).submitter
        })
        CurrentForm!.requestSubmit.mockImplementation(() => {
            CurrentForm!.dispatchEvent(new Event('submit', { cancelable: true }))
        })

        DispatchClick(el)

        expect(capturedSubmitter).toBe(el)
        const [, , opts] = CurrentForm!.addEventListener.mock.calls.at(-1)!
        expect(opts).toMatchObject({ capture: true, once: true })
        expect((opts as AddEventListenerOptions).signal?.aborted).toBe(true)
    })

    it('aborts submit listener and clears form value when form is invalid (no submit event dispatched)', () => {
        const el = new Submitter()
        el.value = 'stale'
        // requestSubmit does not dispatch 'submit' (simulating constraint validation failure)
        DispatchClick(el)

        const [, , opts] = CurrentForm!.addEventListener.mock.calls[0]
        expect((opts as AddEventListenerOptions).signal?.aborted).toBe(true)
        expect(setFormValue).toHaveBeenLastCalledWith(null)

        // A subsequent submit event from elsewhere must not have submitter patched to el
        const laterSubmit = new Event('submit', { cancelable: true })
        CurrentForm!.dispatchEvent(laterSubmit)
        expect((laterSubmit as SubmitEvent).submitter).toBeUndefined()
    })

    it('clears form value and aborts listener even if requestSubmit throws', () => {
        const el = new Submitter()
        el.value = 'val'
        CurrentForm!.requestSubmit.mockImplementation(() => {
            throw new Error('submit failed')
        })

        expect(() => DispatchClick(el)).toThrow('submit failed')
        const [, , opts] = CurrentForm!.addEventListener.mock.calls[0]
        expect((opts as AddEventListenerOptions).signal?.aborted).toBe(true)
        expect(setFormValue).toHaveBeenLastCalledWith(null)
    })

    it('does not attach click listener when isServer is true', () => {
        MockIsServer = true
        const el = new Submitter()
        DispatchClick(el)
        expect(CurrentForm!.requestSubmit).not.toHaveBeenCalled()
        expect(el[Internals]).toBeDefined()
    })
})
