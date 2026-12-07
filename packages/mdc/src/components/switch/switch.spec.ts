/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from 'vitest'
import { Color } from '../../utils/color'
import { MDCSwitch } from './switch'
import { SwitchDefinition } from './switch.definition'

describe('MDCSwitch', () => {
    it('pairs enabled selected icon color with on-primary handle', () => {
        expect(SwitchDefinition['enabled-handle-color-selected']).toBe(Color.OnPrimary)
        expect(SwitchDefinition['enabled-icon-color-selected']).toBe(Color.Primary)
        expect(SwitchDefinition['hovered-handle-color-selected']).toBe(Color.PrimaryContainer)
        expect(SwitchDefinition['hovered-icon-color-selected']).toBe(Color.OnPrimaryContainer)
    })

    it('instantiates with defaults', () => {
        const sw = new MDCSwitch()
        expect(sw.selected).toBe(false)
        expect(sw.required).toBe(false)
        expect(sw.value).toBe('on')
        expect(sw.hideSelectedIcon).toBe(false)
        expect(sw.showUnselectedIcon).toBe(false)
        expect(sw.disabled).toBe(false)
        expect(sw.name).toBe('')
    })

    it('exposes an input root in render output', () => {
        const sw = new MDCSwitch()
        const rendered = (sw as unknown as { render(): { strings: unknown } }).render()
        const html = Array.from(rendered.strings as string[]).join('')
        expect(html).toContain('<div')
    })
})