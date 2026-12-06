/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import { MDCCombobox } from './combobox'
import { ComboboxDefinitions } from './combobox.definition'
import { ComboboxStyles } from './combobox.style'

describe('MDCCombobox', () => {
    it('instantiates with defaults', () => {
        const cb = new MDCCombobox()
        expect(cb.variant).toBe('filled')
        expect(cb.value).toBe('')
        expect(cb.values).toEqual([])
        expect(cb.inputValue).toBe('')
        expect(cb.options).toEqual([])
        expect(cb.name).toBe('')
        expect(cb.label).toBe('')
        expect(cb.placeholder).toBe('')
        expect(cb.disabled).toBe(false)
        expect(cb.readOnly).toBe(false)
        expect(cb.required).toBe(false)
        expect(cb.open).toBe(false)
        expect(cb.quick).toBe(false)
        expect(cb.multiple).toBe(false)
        expect(cb.freeSolo).toBe(false)
        expect(cb.manualFilter).toBe(false)
        expect(cb.loading).toBe(false)
        expect(cb.clearable).toBe(false)
        expect(cb.closeOnSelect).toBe(false)
        expect(cb.menuPlacement).toBe('bottom-start')
        expect(cb.menuColorStyle).toBe('standard')
        expect(cb.autoValidate).toBe(false)
        expect(cb.locale).toBe('')
    })

    it('participates in form association', () => {
        expect((MDCCombobox as unknown as { formAssociated: boolean }).formAssociated).toBe(true)
    })

    it('throws on unsupported variant, menuPlacement, or menuColorStyle', () => {
        const cb1 = new MDCCombobox()
        ;(cb1 as unknown as { variant: string }).variant = 'invalid'
        expect(() => (cb1 as unknown as { willUpdate(p: Map<string, unknown>): void }).willUpdate(new Map())).toThrow()

        const cb2 = new MDCCombobox()
        ;(cb2 as unknown as { menuPlacement: string }).menuPlacement = 'left'
        expect(() => (cb2 as unknown as { willUpdate(p: Map<string, unknown>): void }).willUpdate(new Map())).toThrow()

        const cb3 = new MDCCombobox()
        ;(cb3 as unknown as { menuColorStyle: string }).menuColorStyle = 'neon'
        expect(() => (cb3 as unknown as { willUpdate(p: Map<string, unknown>): void }).willUpdate(new Map())).toThrow()
    })

    it('enforces z-index constraint [-1, 0, 1] in ComboboxStyles', () => {
        const allCss = ComboboxStyles.map((s) => s.cssText).join('\n')
        const matches = [...allCss.matchAll(/z-index\s*:\s*([^;]+);/g)]
        for (const match of matches) {
            expect(['-1', '0', '1']).toContain(match[1].trim())
        }
    })

    it('uses leading instead of line-height in token definitions', () => {
        for (const def of [ComboboxDefinitions.Standard, ComboboxDefinitions.Vibrant]) {
            for (const key of Object.keys(def)) {
                expect(key.endsWith('line-height')).toBe(false)
            }
        }
    })

    it('includes density scale and WCAG 2.2+ media queries in ComboboxStyles', () => {
        const css = ComboboxStyles.map((s) => s.cssText).join('\n')
        expect(css).toContain('--md-sys-density-scale')
        expect(css).toContain('prefers-reduced-motion: reduce')
        expect(css).toContain('prefers-reduced-transparency: reduce')
        expect(css).toContain('prefers-contrast: more')
        expect(css).toContain('forced-colors: active')
        expect(css).toContain('.menu:popover-open')
    })

    it('safely executes willUpdate and render under SSR without children', () => {
        const cb = new MDCCombobox() as unknown as {
            children: undefined
            willUpdate(p: Map<string, unknown>): void
            render(): unknown
        }
        Object.defineProperty(cb, 'children', { value: undefined, configurable: true })
        expect(() => cb.willUpdate(new Map())).not.toThrow()
        expect(() => cb.render()).not.toThrow()
    })
})
