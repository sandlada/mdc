/**
 * @license
 * Copyright 2025 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
// @vitest-environment happy-dom
import { LitElement, type PropertyValues } from 'lit'
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import { hasMixin } from '../compose-mixin'
import type { AriaMixinStrict } from './aria'
import { mixinDelegatesAria } from './delegate'

// Vitest resolves lit's `node` export where `isServer` is true; force browser.
vi.mock('lit', async (importOriginal) => ({
    ...(await importOriginal<typeof import('lit')>()),
    isServer: false,
}))

class Host extends mixinDelegatesAria(LitElement) {
    lastChangedProperties?: PropertyValues

    protected override willUpdate(changedProperties: PropertyValues): void {
        super.willUpdate(changedProperties)
        this.lastChangedProperties = new Map(changedProperties)
    }
}
customElements.define('aria-delegate-host', Host)

const Make = (html = '') => {
    const container = document.createElement('div')
    container.innerHTML = html || '<aria-delegate-host></aria-delegate-host>'
    document.body.appendChild(container)
    return container.firstElementChild as Host
}

afterEach(() => {
    document.body.innerHTML = ''
})

describe('mixinDelegatesAria', () => {
    it('is branded with defineMixin and is idempotent', () => {
        const el = Make()
        expect(hasMixin(Host, mixinDelegatesAria)).toBe(true)
        expect(hasMixin(el, mixinDelegatesAria)).toBe(true)

        const Once = mixinDelegatesAria(LitElement)
        const Twice = mixinDelegatesAria(Once)
        expect(Twice).toBe(Once)
    })

    it('natively types hosts with AriaMixinStrict without casts', () => {
        expectTypeOf<Host['ariaChecked']>().toEqualTypeOf<
            AriaMixinStrict['ariaChecked']
        >()
        expectTypeOf<Host['ariaPressed']>().toEqualTypeOf<
            AriaMixinStrict['ariaPressed']
        >()
        expectTypeOf<Host['ariaInvalid']>().toEqualTypeOf<
            AriaMixinStrict['ariaInvalid']
        >()
        expectTypeOf<Host['role']>().toEqualTypeOf<AriaMixinStrict['role']>()
    })

    it('shifts an aria attribute from the host to a data attribute', () => {
        const el = Make()
        el.setAttribute('aria-label', 'Plus')
        expect(Element.prototype.hasAttribute.call(el, 'aria-label')).toBe(false)
        expect(el.hasAttribute('aria-label')).toBe(true)
        expect(el.dataset.ariaLabel).toBe('Plus')
        expect(el.getAttribute('data-aria-label')).toBe('Plus')
    })

    it('getAttribute and hasAttribute read aria attributes through the data attribute', () => {
        const el = Make()
        expect(el.hasAttribute('aria-label')).toBe(false)
        expect(el.getAttribute('aria-label')).toBeNull()

        el.setAttribute('aria-label', 'x')
        expect(el.hasAttribute('aria-label')).toBe(true)
        expect(el.getAttribute('aria-label')).toBe('x')
    })

    it('non-aria attributes are untouched', () => {
        const el = Make()
        el.setAttribute('title', 't')
        expect(el.getAttribute('title')).toBe('t')
        expect(el.hasAttribute('title')).toBe(true)
    })

    it('aria properties read from the data attribute', () => {
        const el = Make()
        el.setAttribute('aria-label', 'abc')
        expect(el.ariaLabel).toBe('abc')
    })

    it('aria properties default to null', () => {
        expect(Make().ariaLabel).toBeNull()
    })

    it('setting an aria property writes the data attribute and not the raw aria attribute', () => {
        const el = Make()
        el.ariaLabel = 'hi'
        expect(el.dataset.ariaLabel).toBe('hi')
        expect(Element.prototype.hasAttribute.call(el, 'aria-label')).toBe(false)
        expect(el.hasAttribute('aria-label')).toBe(true)
    })

    it('setting an aria property to null removes the data attribute', () => {
        const el = Make()
        el.ariaLabel = 'hi'
        el.ariaLabel = null
        expect(el.dataset.ariaLabel).toBeUndefined()
        expect(el.ariaLabel).toBeNull()
        expect(el.hasAttribute('aria-label')).toBe(false)
    })

    it('setting the same value does not request an update', () => {
        const el = Make()
        el.ariaLabel = 'same'
        const spy = vi.spyOn(el, 'requestUpdate')
        el.ariaLabel = 'same'
        expect(spy).not.toHaveBeenCalled()
    })

    it('setting a new value requests an update with the previous value', () => {
        const el = Make()
        const spy = vi.spyOn(el, 'requestUpdate')
        el.ariaLabel = 'a'
        expect(spy).toHaveBeenCalledWith('ariaLabel', null)
    })

    it('passes meta.property (not dataProperty) to requestUpdate and changedProperties', async () => {
        const el = Make()
        await el.updateComplete

        const spy = vi.spyOn(el, 'requestUpdate')
        el.setAttribute('aria-haspopup', 'menu')
        expect(spy).toHaveBeenCalledWith('ariaHasPopup', null)
        await el.updateComplete
        expect(el.lastChangedProperties?.has('ariaHasPopup')).toBe(true)
        expect(el.lastChangedProperties?.has('ariaHaspopup')).toBe(false)
        expect(el.lastChangedProperties?.get('ariaHasPopup')).toBeNull()

        el.ariaHasPopup = 'dialog'
        await el.updateComplete
        expect(el.lastChangedProperties?.get('ariaHasPopup')).toBe('menu')

        el.removeAttribute('aria-haspopup')
        await el.updateComplete
        expect(el.lastChangedProperties?.has('ariaHasPopup')).toBe(true)
        expect(el.lastChangedProperties?.get('ariaHasPopup')).toBe('dialog')
    })

    it('removeAttribute clears both attribute forms and requests an update', () => {
        const el = Make()
        el.setAttribute('aria-label', 'x')
        const spy = vi.spyOn(el, 'requestUpdate')
        el.removeAttribute('aria-label')
        expect(el.dataset.ariaLabel).toBeUndefined()
        expect(el.getAttribute('aria-label')).toBeNull()
        expect(el.hasAttribute('aria-label')).toBe(false)
        expect(spy).toHaveBeenCalledWith('ariaLabel', 'x')
    })

    it('shifts attributes present in initial markup (hydration/parse)', () => {
        const el = Make(
            '<aria-delegate-host aria-label="L" aria-hidden="true"></aria-delegate-host>',
        )
        expect(Element.prototype.hasAttribute.call(el, 'aria-label')).toBe(false)
        expect(el.hasAttribute('aria-label')).toBe(true)
        expect(el.ariaLabel).toBe('L')
        expect(el.ariaHidden).toBe('true')
    })

    it('handles several aria attributes independently', () => {
        const el = Make()
        el.setAttribute('aria-label', 'a')
        el.setAttribute('aria-expanded', 'true')
        expect(el.ariaLabel).toBe('a')
        expect(el.ariaExpanded).toBe('true')
    })

    it('handles role as a delegated attribute', () => {
        const el = Make()
        el.setAttribute('role', 'button')
        expect(Element.prototype.hasAttribute.call(el, 'role')).toBe(false)
        expect(el.hasAttribute('role')).toBe(true)
        expect(el.getAttribute('role')).toBe('button')
        expect(el.role).toBe('button')
    })
})
