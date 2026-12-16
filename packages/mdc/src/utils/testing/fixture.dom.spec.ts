// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html, LitElement } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
    createFormFixture,
    fixture,
    mockElementAnimate,
    mockIntersectionObserver,
    mockMatchMedia,
    mockResizeObserver,
    simulatePointerDrag,
} from './fixture'
import { getAttachedInternals } from './setup'

class BadAttrElement extends HTMLElement {
    constructor() {
        super()
        this.setAttribute('role', 'button')
    }
}
customElements.define('mdc-test-bad-attr', BadAttrElement)

class BadChildElement extends HTMLElement {
    constructor() {
        super()
        this.appendChild(document.createElement('span'))
    }
}
customElements.define('mdc-test-bad-child', BadChildElement)

class CompliantCeElement extends LitElement {
    protected override render() {
        return html`<span>ok</span>`
    }
}
customElements.define('mdc-test-compliant-ce', CompliantCeElement)

class NonMdcAttrElement extends HTMLElement {
    constructor() {
        super()
        this.setAttribute('data-non-mdc', '1')
    }
}
customElements.define('test-non-mdc-attr', NonMdcAttrElement)

class StatefulFormControl extends LitElement {
    public static readonly formAssociated = true
    public readonly internals: ElementInternals
    public value = 'initial'
    public required = false

    constructor() {
        super()
        this.internals = this.attachInternals()
    }

    public setValue(next: string): void {
        this.value = next
        this.internals.setFormValue(next)
        this.syncValidity()
    }

    public setRequired(required: boolean): void {
        this.required = required
        this.syncValidity()
    }

    public checkValidity(): boolean {
        this.syncValidity()
        return this.internals.checkValidity()
    }

    public formResetCallback(): void {
        this.setValue(this.getAttribute('value') ?? '')
    }

    private syncValidity(): void {
        if (this.required && !this.value) {
            this.internals.setValidity({ valueMissing: true }, 'Field is required', this)
        } else {
            this.internals.setValidity({})
        }
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        this.internals.setFormValue(this.value)
        this.syncValidity()
    }
}
customElements.define('mdc-test-form-control', StatefulFormControl)

class MultiValueFormControl extends LitElement {
    public static readonly formAssociated = true
    public readonly internals: ElementInternals

    constructor() {
        super()
        this.internals = this.attachInternals()
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        const fd = new FormData()
        fd.append('tags', 'alpha')
        fd.append('tags', 'beta')
        this.internals.setFormValue(fd)
    }
}
customElements.define('mdc-test-multi-form-control', MultiValueFormControl)

describe('setup.ts CE constructor spec guard', () => {
    it('throws NotSupportedError when an mdc-* constructor sets attributes', () => {
        expect(() => document.createElement('mdc-test-bad-attr')).toThrowError(
            "Failed to construct 'HTMLElement': The result must not have attributes or children on 'mdc-test-bad-attr'",
        )
        try {
            document.createElement('MDC-TEST-BAD-ATTR')
        } catch (err) {
            expect(err).toBeInstanceOf(DOMException)
            expect((err as DOMException).name).toBe('NotSupportedError')
        }
    })

    it('throws NotSupportedError when an mdc-* constructor appends light-DOM children', () => {
        expect(() => document.createElement('mdc-test-bad-child')).toThrowError(
            "Failed to construct 'HTMLElement': The result must not have attributes or children on 'mdc-test-bad-child'",
        )
    })

    it('allows compliant mdc-* elements with shadow DOM and non-mdc elements', async () => {
        const el = document.createElement('mdc-test-compliant-ce') as CompliantCeElement
        document.body.appendChild(el)
        await el.updateComplete
        expect(el.shadowRoot?.textContent).toContain('ok')

        const plain = document.createElement('test-non-mdc-attr')
        expect(plain.getAttribute('data-non-mdc')).toBe('1')
    })
})

describe('setup.ts stateful attachInternals polyfill', () => {
    it('tracks _formValue, states Set, validity flags, validationMessage, and willValidate', async () => {
        const form = document.createElement('form')
        const el = document.createElement('mdc-test-form-control') as StatefulFormControl
        form.appendChild(el)
        document.body.appendChild(form)
        await el.updateComplete

        const tracked = getAttachedInternals(el)!
        expect(tracked).toBe(el.internals)
        expect(tracked.form).toBe(form)
        expect(tracked._formValue).toBe('initial')
        expect(tracked.willValidate).toBe(true)
        expect(tracked.validity.valid).toBe(true)

        tracked.states.add('active')
        expect(el.internals.states.has('active')).toBe(true)

        el.setValue('')
        el.setRequired(true)
        expect(el.internals.validity.valueMissing).toBe(true)
        expect(el.internals.validity.valid).toBe(false)
        expect(el.internals.validationMessage).toBe('Field is required')

        let invalidFired = 0
        el.addEventListener('invalid', (ev) => {
            invalidFired++
            expect(ev.cancelable).toBe(true)
            expect(ev.bubbles).toBe(false)
        })
        expect(el.internals.checkValidity()).toBe(false)
        expect(el.internals.reportValidity()).toBe(false)
        expect(invalidFired).toBe(2)

        el.setAttribute('disabled', '')
        expect(el.internals.willValidate).toBe(false)
        expect(el.internals.validationMessage).toBe('')
        expect(el.internals.checkValidity()).toBe(true)

        el.removeAttribute('disabled')
        el.setValue('filled')
        expect(el.internals.validity.valid).toBe(true)
        expect(el.internals.validationMessage).toBe('')
        expect(el.internals.checkValidity()).toBe(true)
    })

    it('throws NotSupportedError if attachInternals() is called twice on the same element', () => {
        const el = document.createElement('mdc-test-compliant-ce')
        el.attachInternals()
        expect(() => el.attachInternals()).toThrow(DOMException)
    })
})

describe('fixture.ts black-box helpers', () => {
    const cleanups: Array<() => void> = []

    afterEach(() => {
        while (cleanups.length > 0) {
            cleanups.pop()!()
        }
    })

    it('simulatePointerDrag dispatches pointerdown, interpolated pointermove steps, and pointerup/pointercancel', () => {
        const target = document.createElement('div')
        document.body.appendChild(target)
        const events: Array<{ type: string; x: number; y: number; pointerId: number; buttons: number }> = []
        for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const) {
            target.addEventListener(type, (e) => {
                const pe = e as PointerEvent
                events.push({ type: pe.type, x: pe.clientX, y: pe.clientY, pointerId: pe.pointerId, buttons: pe.buttons })
            })
        }

        simulatePointerDrag(target, {
            from: { x: 0, y: 10 },
            to: { x: 100, y: 50 },
            steps: 2,
            pointerId: 7,
        })

        expect(events).toEqual([
            { type: 'pointerdown', x: 0, y: 10, pointerId: 7, buttons: 1 },
            { type: 'pointermove', x: 50, y: 30, pointerId: 7, buttons: 1 },
            { type: 'pointermove', x: 100, y: 50, pointerId: 7, buttons: 1 },
            { type: 'pointerup', x: 100, y: 50, pointerId: 7, buttons: 0 },
        ])

        events.length = 0
        simulatePointerDrag(target, {
            from: { x: 10, y: 10 },
            to: { x: 20, y: 20 },
            steps: 1,
            cancel: true,
        })
        expect(events.at(-1)).toMatchObject({ type: 'pointercancel', x: 20, y: 20, buttons: 0 })

        expect(() => simulatePointerDrag(target, { from: { x: 0, y: 0 }, to: { x: 10, y: 10 }, steps: 0 })).toThrow(
            'positive integer',
        )
    })

    it('createFormFixture integrates FormData, reset(), and constraint-validated submit()', async () => {
        const ff = await createFormFixture<StatefulFormControl>(html`
            <mdc-test-form-control name="username" value="reset-default"></mdc-test-form-control>
        `)

        expect(ff.form).toBeInstanceOf(HTMLFormElement)
        expect(ff.getFormData().get('username')).toBe('initial')

        ff.element.setValue('alice')
        expect(ff.getFormData().get('username')).toBe('alice')

        ff.element.setValue('')
        ff.element.setRequired(true)

        let submitCalls = 0
        ff.form.addEventListener('submit', (e) => {
            e.preventDefault()
            submitCalls++
        })
        expect(await ff.submit()).toBe(false)
        expect(submitCalls).toBe(0)

        await ff.reset()
        expect(ff.getFormData().get('username')).toBe('reset-default')
        expect(await ff.submit()).toBe(true)
        expect(submitCalls).toBe(1)

        ff.element.setAttribute('disabled', '')
        expect(ff.getFormData().has('username')).toBe(false)
    })

    it('createFormFixture supports explicit <form> wrappers and FormData multi-values', async () => {
        const ff = await createFormFixture<MultiValueFormControl>(html`
            <form>
                <input name="native" value="yes" />
                <mdc-test-multi-form-control name="ignored"></mdc-test-multi-form-control>
            </form>
        `)
        const data = ff.getFormData()
        expect(data.get('native')).toBe('yes')
        expect(data.getAll('tags')).toEqual(['alpha', 'beta'])
    })

    it('mockMatchMedia toggles matches, dispatches change events, and restores cleanly', () => {
        const original = window.matchMedia
        const mm = mockMatchMedia(false)
        cleanups.push(() => mm.restore())

        const mql = window.matchMedia('(prefers-reduced-motion: reduce)')
        expect(mql.matches).toBe(false)

        const seen: boolean[] = []
        mql.addEventListener('change', (ev) => seen.push((ev as MediaQueryListEvent).matches))
        mm.setMatches(true)

        expect(mql.matches).toBe(true)
        expect(seen).toEqual([true])

        mm.restore()
        expect(window.matchMedia).toBe(original)
    })

    it('mockResizeObserver triggers callbacks deterministically and restores', () => {
        const original = globalThis.ResizeObserver
        const ro = mockResizeObserver()
        cleanups.push(() => ro.restore())

        const box = document.createElement('div')
        const cb = vi.fn()
        const observer = new ResizeObserver(cb)
        observer.observe(box)

        expect(ro.getObservedElements()).toEqual([box])
        ro.trigger(box, { width: 320, height: 180 })

        expect(cb).toHaveBeenCalledTimes(1)
        const entry = cb.mock.calls[0][0][0] as ResizeObserverEntry
        expect(entry.contentRect.width).toBe(320)
        expect(entry.borderBoxSize[0].inlineSize).toBe(320)

        observer.unobserve(box)
        ro.trigger(box, { width: 100, height: 100 })
        expect(cb).toHaveBeenCalledTimes(1)

        ro.restore()
        expect(globalThis.ResizeObserver).toBe(original)
    })

    it('mockIntersectionObserver triggers entries deterministically and restores', () => {
        const original = globalThis.IntersectionObserver
        const io = mockIntersectionObserver()
        cleanups.push(() => io.restore())

        const target = document.createElement('div')
        const cb = vi.fn()
        const observer = new IntersectionObserver(cb, { threshold: [0, 0.5, 1] })
        observer.observe(target)

        expect(observer.thresholds).toEqual([0, 0.5, 1])
        io.trigger(target, { isIntersecting: true, intersectionRatio: 0.75 })
        expect(cb).toHaveBeenCalledTimes(1)
        const entry = cb.mock.calls[0][0][0] as IntersectionObserverEntry
        expect(entry.isIntersecting).toBe(true)
        expect(entry.intersectionRatio).toBe(0.75)

        io.restore()
        expect(globalThis.IntersectionObserver).toBe(original)
    })

    it('mockElementAnimate controls finish/cancel states and restores Element.prototype.animate', async () => {
        const original = Element.prototype.animate
        const animMock = mockElementAnimate()
        cleanups.push(() => animMock.restore())

        const el = await fixture<CompliantCeElement>('<mdc-test-compliant-ce></mdc-test-compliant-ce>')
        const anim1 = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 })
        expect(anim1.playState).toBe('running')
        expect(animMock.getAnimations(el)).toHaveLength(1)

        let finishedEvent = false
        anim1.addEventListener('finish', () => {
            finishedEvent = true
        })
        anim1.commitStyles()
        expect(animMock.animations[0].committed).toBe(true)

        animMock.finishAll(el)
        await expect(anim1.finished).resolves.toBe(anim1)
        expect(anim1.playState).toBe('finished')
        expect(finishedEvent).toBe(true)

        const anim2 = el.animate([{ opacity: 1 }, { opacity: 0 }], 150)
        let canceledEvent = false
        anim2.addEventListener('cancel', () => {
            canceledEvent = true
        })
        animMock.cancelAll()
        await expect(anim2.finished).rejects.toThrow()
        expect(anim2.playState).toBe('idle')
        expect(canceledEvent).toBe(true)

        animMock.restore()
        expect(Element.prototype.animate).toBe(original)
    })
})
