// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, LitElement } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { afterEach, describe, expect, it } from 'vitest'
import { composeMixin } from '../compose-mixin'
import { GlobalMDCContextProvider, DefaultPropsController, mixinContextDefaults } from './index'

@customElement('test-standalone-defaults-el')
class TestStandaloneDefaultsElement extends LitElement {
    @property({ type: String })
    public variant: string = 'filled'

    public readonly defaultProps = new DefaultPropsController(this)

    protected override render() {
        return html`<span>${this.variant}</span>`
    }
}

@customElement('test-context-defaults-el')
class TestContextDefaultsElement extends composeMixin(mixinContextDefaults)(LitElement) {
    @property({ type: String, reflect: true })
    public variant: string = 'filled'

    @property({ type: String })
    public size: string = 'small'

    @property({ type: Boolean, attribute: 'trailing-icon' })
    public trailingIcon: boolean = false

    @property({ type: Number })
    public count: number = 0

    @property({ type: String })
    public optional?: string = undefined

    private _customProp: string = 'initial'
    @property({ type: String, noAccessor: true })
    public get customProp(): string {
        return this._customProp
    }
    public set customProp(value: string) {
        const old = this._customProp
        this._customProp = value
        this.requestUpdate('customProp', old)
    }

    protected override render() {
        return html`<span>${this.variant}-${this.size}</span>`
    }
}

describe('DefaultPropsController & mixinContextDefaults (DOM)', () => {
    afterEach(() => {
        GlobalMDCContextProvider.reset()
        document.body.innerHTML = ''
    })

    it('uses component defaults when GlobalMDCContextProvider is not attached', async () => {
        const el = document.createElement('test-context-defaults-el') as TestContextDefaultsElement
        document.body.appendChild(el)
        await el.updateComplete

        expect(el.variant).toBe('filled')
        expect(el.size).toBe('small')
        expect(el.trailingIcon).toBe(false)
        expect(el.count).toBe(0)
        expect(el.optional).toBeUndefined()
        expect(el.customProp).toBe('initial')
    })

    it('applies GlobalMDCContext.defaults[tagName] via property name and kebab-case attribute name', async () => {
        GlobalMDCContextProvider.attach({
            defaults: {
                'test-context-defaults-el': {
                    variant: 'outlined',
                    size: 'large',
                    'trailing-icon': true,
                    count: 5,
                    optional: 'configured',
                    customProp: 'override',
                },
            },
        })

        const el = document.createElement('test-context-defaults-el') as TestContextDefaultsElement
        document.body.appendChild(el)
        await el.updateComplete

        expect(el.variant).toBe('outlined')
        expect(el.getAttribute('variant')).toBe('outlined')
        expect(el.size).toBe('large')
        expect(el.trailingIcon).toBe(true)
        expect(el.count).toBe(5)
        expect(el.optional).toBe('configured')
        expect(el.customProp).toBe('override')
    })

    it('preserves explicit HTML attribute over GlobalMDCContext.defaults even when matching component default', async () => {
        GlobalMDCContextProvider.attach({
            defaults: {
                'test-context-defaults-el': {
                    variant: 'outlined',
                    size: 'large',
                    'trailing-icon': true,
                },
            },
        })

        const container = document.createElement('div')
        container.innerHTML = `<test-context-defaults-el variant="filled" size="medium"></test-context-defaults-el>`
        document.body.appendChild(container)
        const el = container.querySelector('test-context-defaults-el') as TestContextDefaultsElement
        await el.updateComplete

        expect(el.variant).toBe('filled')
        expect(el.size).toBe('medium')
        expect(el.trailingIcon).toBe(true)
    })

    it('preserves explicit JS property set before connect (even when equal to component default)', async () => {
        GlobalMDCContextProvider.attach({
            defaults: {
                'test-context-defaults-el': {
                    variant: 'outlined',
                    size: 'large',
                    customProp: 'global',
                },
            },
        })

        const el = document.createElement('test-context-defaults-el') as TestContextDefaultsElement
        el.variant = 'filled'
        el.size = 'extra-small'
        el.customProp = 'initial'
        document.body.appendChild(el)
        await el.updateComplete

        expect(el.variant).toBe('filled')
        expect(el.size).toBe('extra-small')
        expect(el.customProp).toBe('initial')
    })

    it('updates non-explicit defaults reactively when setConfig changes, and keeps explicit overrides', async () => {
        GlobalMDCContextProvider.attach({
            defaults: {
                'test-context-defaults-el': {
                    variant: 'outlined',
                    size: 'medium',
                },
            },
        })

        const el = document.createElement('test-context-defaults-el') as TestContextDefaultsElement
        document.body.appendChild(el)
        await el.updateComplete

        expect(el.variant).toBe('outlined')
        expect(el.size).toBe('medium')

        el.size = 'extra-large'
        await el.updateComplete

        GlobalMDCContextProvider.setConfig({
            defaults: {
                'test-context-defaults-el': {
                    variant: 'text',
                    size: 'small',
                },
            },
        })
        await el.updateComplete

        expect(el.variant).toBe('text')
        expect(el.size).toBe('extra-large')
    })

    it('restores component default when GlobalMDCContext.defaults entry is unset via undefined', async () => {
        GlobalMDCContextProvider.attach({
            defaults: {
                'test-context-defaults-el': {
                    variant: 'outlined',
                    size: 'large',
                },
            },
        })

        const el = document.createElement('test-context-defaults-el') as TestContextDefaultsElement
        document.body.appendChild(el)
        await el.updateComplete
        expect(el.variant).toBe('outlined')

        GlobalMDCContextProvider.setConfig({
            defaults: {
                'test-context-defaults-el': {
                    variant: undefined,
                },
            },
        })
        await el.updateComplete

        expect(el.variant).toBe('filled')
        expect(el.size).toBe('large')
    })

    it('respects ignore-global-config attribute', async () => {
        GlobalMDCContextProvider.attach({
            defaults: {
                'test-context-defaults-el': {
                    variant: 'outlined',
                    size: 'large',
                },
            },
        })

        const el = document.createElement('test-context-defaults-el') as TestContextDefaultsElement
        el.setAttribute('ignore-global-config', '')
        document.body.appendChild(el)
        await el.updateComplete

        expect(el.variant).toBe('filled')
        expect(el.size).toBe('small')
    })

    it('ignores unknown keys and prototype keys in defaults safely', async () => {
        const malicious = JSON.parse('{"unknownProp":"x","constructor":"bad","toString":"bad"}')
        GlobalMDCContextProvider.attach({
            defaults: {
                'test-context-defaults-el': malicious,
            },
        })

        const el = document.createElement('test-context-defaults-el') as TestContextDefaultsElement
        document.body.appendChild(el)
        await el.updateComplete

        expect((el as unknown as Record<string, unknown>).unknownProp).toBeUndefined()
        expect(el.toString()).toContain('<test-context-defaults-el')
        expect(el.constructor).toBe(TestContextDefaultsElement)
    })

    it('works when DefaultPropsController is used standalone without mixinContextDefaults', async () => {
        GlobalMDCContextProvider.attach({
            defaults: {
                'test-standalone-defaults-el': {
                    variant: 'outlined',
                },
            },
        })

        const implicitEl = document.createElement('test-standalone-defaults-el') as TestStandaloneDefaultsElement
        document.body.appendChild(implicitEl)
        await implicitEl.updateComplete
        expect(implicitEl.variant).toBe('outlined')

        const explicitEl = document.createElement('test-standalone-defaults-el') as TestStandaloneDefaultsElement
        explicitEl.variant = 'filled'
        document.body.appendChild(explicitEl)
        await explicitEl.updateComplete
        expect(explicitEl.variant).toBe('filled')
    })
})
