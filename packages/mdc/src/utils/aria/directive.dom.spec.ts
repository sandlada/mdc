// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html, render } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import type { AriaMixinStrict, AriaProperty } from './aria'
import { delegateAria, syncAriaLabelledBy } from './directive'

afterEach(() => {
    document.body.innerHTML = ''
})

describe('delegateAria', () => {
    it('forwards non-null delegated ARIA attributes onto the target element', () => {
        const container = document.createElement('div')
        const source = {
            ariaLabel: 'Submit form',
            ariaChecked: 'mixed',
            ariaExpanded: null,
            role: 'button',
        } as unknown as AriaMixinStrict

        render(
            html`<button ${delegateAria(source, ['ariaLabel', 'ariaChecked', 'ariaExpanded', 'role'])}></button>`,
            container,
        )

        const button = container.querySelector('button')!
        expect(button.getAttribute('aria-label')).toBe('Submit form')
        expect(button.getAttribute('aria-checked')).toBe('mixed')
        expect(button.hasAttribute('aria-expanded')).toBe(false)
        expect(button.getAttribute('role')).toBe('button')
    })

    it('removes previously set attributes when source properties become null', () => {
        const container = document.createElement('div')
        const source = {
            ariaLabel: 'Initial',
            ariaDisabled: 'true',
        } as unknown as AriaMixinStrict

        const template = () =>
            html`<button ${delegateAria(source, ['ariaLabel', 'ariaDisabled'])}></button>`

        render(template(), container)
        const button = container.querySelector('button')!
        expect(button.getAttribute('aria-label')).toBe('Initial')
        expect(button.getAttribute('aria-disabled')).toBe('true')

        source.ariaLabel = null
        source.ariaDisabled = null
        render(template(), container)
        expect(button.hasAttribute('aria-label')).toBe(false)
        expect(button.hasAttribute('aria-disabled')).toBe(false)
    })

    it('only touches properties listed in the properties array', () => {
        const container = document.createElement('div')
        const source = {
            ariaLabel: 'Allowed',
            ariaHidden: 'true',
        } as unknown as AriaMixinStrict

        render(
            html`<button ${delegateAria(source, ['ariaLabel'])}></button>`,
            container,
        )

        const button = container.querySelector('button')!
        expect(button.getAttribute('aria-label')).toBe('Allowed')
        expect(button.hasAttribute('aria-hidden')).toBe(false)
    })

    it('throws when used on a non-element part', () => {
        const container = document.createElement('div')
        const source = { ariaLabel: 'x' } as unknown as AriaMixinStrict

        expect(() =>
            render(
                html`<div title=${delegateAria(source, ['ariaLabel'])}></div>`,
                container,
            ),
        ).toThrow(/element part/)
    })

    it('throws on an unknown ARIA property', () => {
        const container = document.createElement('div')
        const source = {} as unknown as AriaMixinStrict

        expect(() =>
            render(
                html`<button ${delegateAria(source, ['ariaUnknown' as AriaProperty])}></button>`,
                container,
            ),
        ).toThrow(/Unknown ARIA property/)
    })
})

describe('syncAriaLabelledBy', () => {
    it('sets ariaLabelledByElements to Element instances when no explicitLabel is provided', () => {
        const host = document.createElement('div')
        host.innerHTML = '<label id="l1">First</label>text<label id="l2">Second</label>'
        const target = document.createElement('input')

        syncAriaLabelledBy(target, host.childNodes)

        expect(target.ariaLabelledByElements).toHaveLength(2)
        expect(target.ariaLabelledByElements?.[0]).toBe(host.querySelector('#l1'))
        expect(target.ariaLabelledByElements?.[1]).toBe(host.querySelector('#l2'))
    })

    it('clears ariaLabelledByElements to null when explicitLabel is truthy', () => {
        const host = document.createElement('div')
        host.innerHTML = '<label id="l1">First</label>'
        const target = document.createElement('input')

        syncAriaLabelledBy(target, host.childNodes, 'Explicit label')

        expect(target.ariaLabelledByElements).toBeNull()
    })

    it('sets ariaLabelledByElements to null when labels are empty, null, or undefined', () => {
        const target = document.createElement('input')
        const label = document.createElement('label')
        target.ariaLabelledByElements = [label]

        syncAriaLabelledBy(target, null)
        expect(target.ariaLabelledByElements).toBeNull()

        target.ariaLabelledByElements = [label]
        syncAriaLabelledBy(target, undefined)
        expect(target.ariaLabelledByElements).toBeNull()

        target.ariaLabelledByElements = [label]
        const empty = document.createElement('div')
        syncAriaLabelledBy(target, empty.childNodes)
        expect(target.ariaLabelledByElements).toBeNull()
    })

    it('no-ops safely when target is null', () => {
        const host = document.createElement('div')
        host.innerHTML = '<label>Label</label>'
        expect(() => syncAriaLabelledBy(null, host.childNodes)).not.toThrow()
    })
})
