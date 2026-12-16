/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Shape } from '@sandlada/mdk'
import { describe, expect, it } from 'vitest'
import { serializeTimeFormValue } from './internal/time-picker-logic'
import { TimePicker } from './time-picker'
import { TimePickerDialDefinition, TimePickerInputDefinition } from './time-picker.definition'
import { TimePickerStyles } from './time-picker.style'

describe('mdc-time-picker component', () => {
    it('initializes with MD3 defaults', () => {
        const el = new TimePicker()
        expect(el.variant).toBe('dial')
        expect(el.orientation).toBe('vertical')
        expect(el.headline).toBe('Select time')
        expect(el.hour).toBe(12)
        expect(el.minute).toBe(0)
        expect(el.is24Hour).toBe(false)
        expect(el.selection).toBe('hour')
    })

    it('exposes dial tokens with 256px dial and 48px handle', () => {
        expect(TimePickerDialDefinition['dial-container-size']).toBe('256px')
        expect(TimePickerDialDefinition['dial-selector-handle-size']).toBe('48px')
        expect(TimePickerDialDefinition['dial-selector-center-size']).toBe('8px')
        expect(TimePickerDialDefinition['dial-selector-track-width']).toBe('2px')
        expect(TimePickerDialDefinition['time-selector-container-width']).toBe('96px')
        expect(TimePickerDialDefinition['period-selector-vertical-container-width']).toBe('52px')
        expect(TimePickerDialDefinition['period-selector-horizontal-container-width']).toBe('216px')
        expect(TimePickerInputDefinition['input-container-width']).toBe('96px')
    })

    it('rejects confirm when disabled', async () => {
        const el = new TimePicker()
        el.disabled = true
        await expect(el.confirm()).rejects.toThrowError('Time picker is disabled')
    })

    it('participates in form association with HH:MM submit value', () => {
        expect(TimePicker.formAssociated).toBe(true)
        const el = new TimePicker()
        expect(el.name).toBe('')
        el.hour = 9
        el.minute = 5
        expect(el.value).toBe('09:05')
        expect(serializeTimeFormValue({ hour: el.hour, minute: el.minute })).toBe('09:05')
    })

    it('supports disabling elevation and focus trap options', () => {
        const el = new TimePicker()
        expect(el.disableElevation).toBe(false)
        el.disableElevation = true
        expect(el.disableElevation).toBe(true)
        expect(el.noFocusTrap).toBe(false)
        el.noFocusTrap = true
        expect(el.noFocusTrap).toBe(true)
    })

    it('enforces zero CSS var() fallbacks in TimePickerStyles component layer', () => {
        const componentCss = TimePickerStyles[TimePickerStyles.length - 1]!.cssText
        expect(componentCss).not.toMatch(/var\([^)]*,/)
    })

    it('matches Figma M3 shape, error, and scrim tokens', () => {
        expect(TimePickerDialDefinition['time-selector-container-shape-start-start']).toBe(Shape.Small)
        expect(TimePickerDialDefinition['period-selector-container-shape']).toBe(Shape.Small)
        expect(TimePickerInputDefinition['input-container-shape']).toBe(Shape.Small)
        expect(TimePickerDialDefinition['scrim-color']).toBeDefined()
        expect(TimePickerDialDefinition['enabled-error-color']).toBeDefined()
    })

    it('supports AndroidX/Web APIs: value, setTime, showModeToggle, autoSwitchToMinute, and input headline', () => {
        const el = new TimePicker()
        expect(el.showModeToggle).toBe(true)
        expect(el.autoSwitchToMinute).toBe(true)
        expect(el.headline).toBe('Select time')
        el.variant = 'input'
        expect(el.headline).toBe('Enter time')

        el.setTime(7, 30)
        expect(el.hour).toBe(7)
        expect(el.minute).toBe(30)
        expect(el.value).toBe('07:30')

        el.value = '20:15'
        expect(el.hour).toBe(20)
        expect(el.minute).toBe(15)
        expect(() => el.setTime(24, 0)).toThrowError('Hour must be 0..23')
        expect(() => el.setTime(10, 60)).toThrowError('Minute must be 0..59')
    })
})
