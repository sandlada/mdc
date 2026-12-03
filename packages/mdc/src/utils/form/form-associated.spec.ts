// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2025 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { LitElement } from 'lit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Internals, mixinElementInternals } from '../behaviors/element-internals'
import { hasMixin, composeMixin } from '../compose-mixin'
import {
    FormRestoreReasons,
    GetFormState,
    GetFormValue,
    mixinFormAssociated,
    type FormRestoreReason,
    type FormRestoreState,
} from './form-associated'

let MockIsServer = false
vi.mock('lit', async (importOriginal) => ({
    ...(await importOriginal<typeof import('lit')>()),
    get isServer() {
        return MockIsServer
    },
}))

const Base = composeMixin(mixinFormAssociated)(LitElement)

class Control extends Base {
    public value = 'v'
    public state: string | null = null
    public override [GetFormValue]() {
        return this.value
    }
    public override [GetFormState]() {
        return this.state ?? this.value
    }
    public override formResetCallback() {
        this.value = 'reset'
    }
    public override formStateRestoreCallback(
        state: FormRestoreState | null,
        _reason: FormRestoreReason,
    ) {
        this.value = String(state)
    }
}
customElements.define('test-form-control', Control)

class NoValue extends Base {
    public override formResetCallback() {}
    public override formStateRestoreCallback() {}
}
customElements.define('test-form-novalue', NoValue)

describe('mixinFormAssociated', () => {
    beforeEach(() => {
        MockIsServer = false
    })

    afterEach(() => {
        MockIsServer = false
        vi.restoreAllMocks()
    })

    it('exports FormRestoreReasons constants', () => {
        expect(FormRestoreReasons).toEqual({
            Restore: 'restore',
            Autocomplete: 'autocomplete',
        })
    })

    it('auto-composes mixinElementInternals and is idempotent via defineMixin', () => {
        expect(hasMixin(Control, mixinFormAssociated)).toBe(true)
        expect(hasMixin(Control, mixinElementInternals)).toBe(true)
        expect(mixinFormAssociated(Control as never)).toBe(Control)
    })

    it('declares formAssociated = true', () => {
        expect(Control.formAssociated).toBe(true)
    })

    it('name reflects to attribute and defaults to empty string', () => {
        const el = new Control()
        expect(el.name).toBe('')
        el.name = 'x'
        expect(el.getAttribute('name')).toBe('x')
        expect(el.name).toBe('x')
    })

    it('disabled is attribute-backed and synchronous', () => {
        const el = new Control()
        expect(el.disabled).toBe(false)
        el.disabled = true
        expect(el.hasAttribute('disabled')).toBe(true)
        el.disabled = false
        expect(el.hasAttribute('disabled')).toBe(false)
    })

    it('formDisabledCallback toggles disabled', () => {
        const el = new Control()
        el.formDisabledCallback(true)
        expect(el.disabled).toBe(true)
        el.formDisabledCallback(false)
        expect(el.disabled).toBe(false)
    })

    it('pushes form value and state to internals on requestUpdate', () => {
        const el = new Control()
        const spy = vi.spyOn(el[Internals], 'setFormValue')
        el.value = 'abc'
        el.requestUpdate()
        expect(spy).toHaveBeenLastCalledWith('abc', 'abc')
    })

    it('guards setFormValue with !isServer in requestUpdate', () => {
        const el = new Control()
        const spy = vi.spyOn(el[Internals], 'setFormValue')
        MockIsServer = true
        el.value = 'ssr'
        el.requestUpdate()
        expect(spy).not.toHaveBeenCalled()
    })

    it('uses the form value as state by default', () => {
        const el = new Control()
        el.state = null
        expect(el[GetFormState]()).toBe(el[GetFormValue]())
    })

    it('setting name/disabled triggers a form value sync', () => {
        const el = new Control()
        const spy = vi.spyOn(el[Internals], 'setFormValue')
        el.name = 'n'
        expect(spy).toHaveBeenCalled()
    })

    it('exposes form and labels from internals', () => {
        const el = new Control()
        expect(el.form).toBe(el[Internals].form)
        expect(el.labels).toBe(el[Internals].labels)
    })

    it('throws on construction when [GetFormValue] is not implemented', () => {
        expect(() => new NoValue()).toThrow('Implement [GetFormValue]()')
    })

    it('reset and restore callbacks are invoked by subclass', () => {
        const el = new Control()
        el.formResetCallback()
        expect(el.value).toBe('reset')
        el.formStateRestoreCallback('restored', FormRestoreReasons.Restore)
        expect(el.value).toBe('restored')
    })
})
