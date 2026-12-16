/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Shape } from '@sandlada/mdk'
import { describe, expect, it } from 'vitest'
import { DatePicker } from './date-picker'
import { DatePickerDockedDefinition, DatePickerInputDefinition, DatePickerModalDefinition } from './date-picker.definition'
import { DatePickerStyles } from './date-picker.style'
import {
    formatDateHeadline,
    formatInputHeadline,
    serializeDateFormValue,
    shouldShowClearButton,
} from './internal/date-picker-logic'

describe('mdc-date-picker component', () => {
    it('initializes with MD3 defaults', () => {
        const el = new DatePicker()
        expect(el.variant).toBe('modal')
        expect(el.selection).toBe('single')
        expect(el.displayMode).toBe('calendar')
        expect(el.open).toBe(false)
        expect(el.supportingText).toBe('Select date')
        expect(el.confirmLabel).toBe('OK')
        expect(el.dismissLabel).toBe('Cancel')
        expect(el.clearLabel).toBe('Clear')
        expect(el.firstDayOfWeek).toBe(0)
    })

    it('exposes modal tokens with day, range and docked widths', () => {
        expect(DatePickerModalDefinition['container-shape-start-start']).toBeDefined()
        expect(DatePickerModalDefinition['day-container-size']).toBe('48px')
        expect(DatePickerModalDefinition['day-node-size']).toBe('40px')
        expect(DatePickerModalDefinition['enabled-selected-day-label-color']).toBeDefined()
        expect(DatePickerModalDefinition['enabled-range-container-color']).toBeDefined()
        expect(DatePickerDockedDefinition['container-min-width']).toBe('360px')
        expect(DatePickerInputDefinition['enabled-container-color']).toBeDefined()
    })

    it('rejects confirm when required value missing', async () => {
        const el = new DatePicker()
        el.required = true
        el.selection = 'single'
        await expect(el.confirm()).rejects.toThrowError('Date value is required')
    })

    it('rejects confirm when required range is incomplete', async () => {
        const el = new DatePicker()
        el.required = true
        el.selection = 'range'
        el.handleDayClick(Date.UTC(2025, 7, 17))
        await expect(el.confirm()).rejects.toThrowError('Range start and end are required')
    })

    it('rejects confirm when disabled', async () => {
        const el = new DatePicker()
        el.disabled = true
        await expect(el.confirm()).rejects.toThrowError('Date picker is disabled')
    })

    it('falls back to month headline instead of duplicating supporting text', () => {
        const text = formatDateHeadline({
            headline: '',
            selection: 'single',
            locale: 'en-US',
            pendingValue: null,
            pendingStart: null,
            pendingEnd: null,
            pendingMonth: Date.UTC(2026, 9, 1),
        })
        expect(text).toBe('October 2026')
        expect(text).not.toBe('Select date')
    })

    it('renders MD3E headlines without a year for single and range selection', () => {
        const single = Date.UTC(2025, 7, 17)
        const singleText = formatDateHeadline({
            headline: '',
            selection: 'single',
            locale: 'en-US',
            pendingValue: single,
            pendingStart: null,
            pendingEnd: null,
            pendingMonth: Date.UTC(2025, 7, 1),
        })
        expect(singleText).toContain('Aug 17')
        expect(singleText).not.toContain('2025')

        const rangeText = formatDateHeadline({
            headline: '',
            selection: 'range',
            locale: 'en-US',
            pendingValue: null,
            pendingStart: single,
            pendingEnd: Date.UTC(2025, 7, 23),
            pendingMonth: Date.UTC(2025, 7, 1),
        })
        expect(rangeText).toBe('Aug 17 – Aug 23')
    })

    it('labels manual entry per MD3E and determines clear button visibility', () => {
        expect(formatInputHeadline({
            headline: '',
            selection: 'range',
            enterDateLabel: 'Enter date',
            enterDatesLabel: 'Enter dates',
        })).toBe('Enter dates')
        expect(formatInputHeadline({
            headline: '',
            selection: 'single',
            enterDateLabel: 'Enter date',
            enterDatesLabel: 'Enter dates',
        })).toBe('Enter date')

        expect(shouldShowClearButton({ showClearButton: true, variant: 'modal', displayMode: 'calendar' })).toBe(true)
        expect(shouldShowClearButton({ showClearButton: true, variant: 'docked', displayMode: 'calendar' })).toBe(false)
        expect(shouldShowClearButton({ showClearButton: true, variant: 'modal', displayMode: 'input' })).toBe(false)
    })

    it('participates in form association with ISO submit value', () => {
        expect(DatePicker.formAssociated).toBe(true)
        const el = new DatePicker()
        expect(el.name).toBe('')
        expect(serializeDateFormValue('single')({ value: null, range: { start: null, end: null } })).toBeNull()
        const oct5 = Date.UTC(2026, 9, 5)
        expect(serializeDateFormValue('single')({ value: oct5, range: { start: null, end: null } })).toBe('2026-10-05')
    })

    it('supports disabling elevation via property', () => {
        const el = new DatePicker()
        expect(el.disableElevation).toBe(false)
        el.disableElevation = true
        expect(el.disableElevation).toBe(true)
    })

    it('enforces zero CSS var() fallbacks in DatePickerStyles component layer', () => {
        const componentCss = DatePickerStyles[DatePickerStyles.length - 1]!.cssText
        expect(componentCss).not.toMatch(/var\([^)]*,/)
    })

    it('matches Figma M3 dimensions and shape tokens', () => {
        expect(DatePickerDockedDefinition['container-shape-start-start']).toBe(Shape.Large)
        expect(DatePickerInputDefinition['container-min-width']).toBe('328px')
        expect(DatePickerModalDefinition['year-container-width']).toBe('72px')
        expect(DatePickerModalDefinition['year-container-height']).toBe('36px')
        expect(DatePickerModalDefinition['scrim-color']).toBeDefined()
        expect(DatePickerModalDefinition['enabled-error-color']).toBeDefined()
    })

    it('supports AndroidX SelectableDates, yearRange, showClearButton, and clears selection', () => {
        const el = new DatePicker()
        expect(el.showClearButton).toBe(true)
        expect(el.yearRange).toEqual({ minYear: 1900, maxYear: 2100 })
        expect(el.errorText).toBe('')

        const blocked = Date.UTC(2025, 7, 17)
        const allowed = Date.UTC(2025, 7, 18)
        el.selectableDates = {
            isSelectableDate: (millis) => millis !== blocked,
            isSelectableYear: (year) => year >= 2020,
        }
        el.handleDayClick(blocked)
        expect(el.value).toBeNull()
        el.handleDayClick(allowed)
        el.clear()
        expect(el.value).toBeNull()
    })
})
