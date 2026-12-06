/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import { SelectOptionDefinitions } from './select-option.definition'
import { SelectOptionGroupDefinitions } from './select-option-group.definition'
import { SelectOptionGroupStyles } from './select-option-group.style'
import { SelectOptionStyles } from './select-option.style'
import { MDCSelectOption } from './select-option'
import { MDCSelectOptionGroup } from './select-option-group'
import { SelectDefinitions } from './select.definition'
import { SelectStyles } from './select.style'
import { MDCSelect } from './select'

describe('MDCSelect', () => {
    it('instantiates with defaults', () => {
        const select = new MDCSelect()
        expect(select.variant).toBe('filled')
        expect(select.value).toBe('')
        expect(select.selectedIndex).toBe(-1)
        expect(select.name).toBe('')
        expect(select.label).toBe('')
        expect(select.placeholder).toBe('')
        expect(select.supportingText).toBe('')
        expect(select.errorText).toBe('')
        expect(select.error).toBe(false)
        expect(select.prefixText).toBe('')
        expect(select.suffixText).toBe('')
        expect(select.disabled).toBe(false)
        expect(select.required).toBe(false)
        expect(select.noAsterisk).toBe(false)
        expect(select.open).toBe(false)
        expect(select.quick).toBe(false)
        expect(select.floatingLabelBehavior).toBe('auto')
        expect(select.alignEnd).toBe(false)
        expect(select.clampMenuWidth).toBe(false)
        expect(select.menuPlacement).toBe('bottom-start')
        expect(select.menuColorStyle).toBe('standard')
        expect(select.typeaheadDelay).toBe(500)
        expect(select.autoValidate).toBe(false)
        expect(select.multiple).toBe(false)
        expect(select.values).toEqual([])
        expect(select.clearable).toBe(false)
        expect(select.closeOnSelect).toBe(false)
        expect(select.displayMode).toBe('chips')
        expect(select.clearLabel).toBe('')
        expect(select.locale).toBe('')
    })

    it('participates in form association', () => {
        expect((MDCSelect as unknown as { formAssociated: boolean }).formAssociated).toBe(true)
    })

    it('throws on unsupported variant, menuPlacement, or menuColorStyle', () => {
        const select = new MDCSelect()
        ;(select as unknown as { variant: string }).variant = 'invalid'
        expect(() => (select as unknown as { willUpdate(p: Map<string, unknown>): void }).willUpdate(new Map())).toThrow()

        const select2 = new MDCSelect()
        ;(select2 as unknown as { menuPlacement: string }).menuPlacement = 'left'
        expect(() => (select2 as unknown as { willUpdate(p: Map<string, unknown>): void }).willUpdate(new Map())).toThrow()

        const select3 = new MDCSelect()
        ;(select3 as unknown as { menuColorStyle: string }).menuColorStyle = 'neon'
        expect(() => (select3 as unknown as { willUpdate(p: Map<string, unknown>): void }).willUpdate(new Map())).toThrow()

        const select4 = new MDCSelect()
        ;(select4 as unknown as { displayMode: string }).displayMode = 'invalid'
        expect(() => (select4 as unknown as { willUpdate(p: Map<string, unknown>): void }).willUpdate(new Map())).toThrow()
    })

    it('enforces z-index constraint [-1, 0, 1] in SelectStyles, SelectOptionStyles, and SelectOptionGroupStyles', () => {
        const allCss = [...SelectStyles, ...SelectOptionStyles, ...SelectOptionGroupStyles].map((s) => s.cssText).join('\n')
        const matches = [...allCss.matchAll(/z-index\s*:\s*([^;]+);/g)]
        for (const match of matches) {
            const val = match[1].trim()
            expect(['-1', '0', '1']).toContain(val)
        }
    })

    it('uses leading instead of line-height in token definitions', () => {
        for (const def of [
            SelectDefinitions.Standard,
            SelectDefinitions.Vibrant,
            SelectOptionDefinitions.Standard,
            SelectOptionDefinitions.Vibrant,
            SelectOptionGroupDefinitions.Standard,
            SelectOptionGroupDefinitions.Vibrant,
        ]) {
            for (const key of Object.keys(def)) {
                expect(key.endsWith('line-height')).toBe(false)
            }
        }
    })

    it('disables transition on .menu:popover-open under prefers-reduced-motion', () => {
        const css = SelectStyles.map((s) => s.cssText).join('\n')
        const reducedBlock = css.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\}\s*\}/)?.[0] ?? ''
        expect(reducedBlock).toContain('.menu:popover-open')
    })
})

describe('MDCSelectOptionGroup', () => {
    it('instantiates with defaults', () => {
        const group = new MDCSelectOptionGroup()
        expect(group.label).toBe('')
        expect(group.disabled).toBe(false)
        expect(group.variant).toBe('standard')
    })

    it('throws on unsupported variant', () => {
        const group = new MDCSelectOptionGroup()
        ;(group as unknown as { variant: string }).variant = 'invalid'
        expect(() => (group as unknown as { willUpdate(p: Map<string, unknown>): void }).willUpdate(new Map())).toThrow()
    })
})

describe('MDCSelectOption', () => {
    it('instantiates with defaults', () => {
        const option = new MDCSelectOption()
        expect(option.value).toBe('')
        expect(option.disabled).toBe(false)
        expect(option.selected).toBe(false)
        expect(option.displayText).toBe('')
        expect(option.supportingText).toBe('')
        expect(option.active).toBe(false)
        expect(option.variant).toBe('standard')
    })

    it('throws on unsupported variant', () => {
        const option = new MDCSelectOption()
        ;(option as unknown as { variant: string }).variant = 'invalid'
        expect(() => (option as unknown as { willUpdate(p: Map<string, unknown>): void }).willUpdate(new Map())).toThrow()
    })
})

describe('SSR safety (Node / isServer)', () => {
    it('safely executes willUpdate and render without children or childNodes', () => {
        const select = new MDCSelect() as unknown as {
            children: undefined
            willUpdate(p: Map<string, unknown>): void
            render(): unknown
            selectedOptions: unknown[]
        }
        Object.defineProperty(select, 'children', { value: undefined, configurable: true })
        expect(() => select.willUpdate(new Map())).not.toThrow()
        expect(() => select.selectedOptions).not.toThrow()
        expect(() => select.render()).not.toThrow()

        const group = new MDCSelectOptionGroup() as unknown as {
            children: undefined
            willUpdate(p: Map<string, unknown>): void
            render(): unknown
        }
        Object.defineProperty(group, 'children', { value: undefined, configurable: true })
        expect(() => group.willUpdate(new Map())).not.toThrow()
        expect(() => group.render()).not.toThrow()

        const option = new MDCSelectOption() as unknown as {
            childNodes: undefined
            headlineText: string
            willUpdate(p: Map<string, unknown>): void
            render(): unknown
        }
        Object.defineProperty(option, 'childNodes', { value: undefined, configurable: true })
        expect(() => option.willUpdate(new Map())).not.toThrow()
        expect(option.headlineText).toBe('')
        expect(() => option.render()).not.toThrow()
    })
})
