/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import { DatePickerStyles } from '../../components/date-picker/date-picker.style'
import { NavigationDrawerStyles } from '../../components/navigation-drawer/navigation-drawer.style'
import { NavigationRailStyles } from '../../components/navigation-rail/navigation-rail.style'
import { SideSheetStyles } from '../../components/side-sheet/side-sheet.style'
import { TooltipStyles } from '../../components/tooltip/tooltip.style'
import {
    assertValidLocale,
    DefaultMDCLocaleMessages,
    formatLocalizedDate,
    formatMessage,
    getDateInputPlaceholder,
    getDayPeriods,
    getFirstDayOfWeek,
    getMonthNames,
    getWeekdayNames,
    is24HourLocale,
    parseLocalizedDate,
    resolveComponentMessage,
} from './index'

const SupportedLocales = ['en-US', 'zh-CN', 'ar-EG', 'de-DE'] as const

const cssTextOf = (styles: unknown): string => {
    if (Array.isArray(styles)) {
        return styles.map((s) => cssTextOf(s)).join('\n')
    }
    if (styles && typeof styles === 'object' && 'cssText' in styles) {
        return String((styles as { cssText: string }).cssText)
    }
    return String(styles ?? '')
}

describe('i18n Intl helpers (node)', () => {
    describe('assertValidLocale', () => {
        it.each(SupportedLocales)('accepts valid BCP-47 locale "%s"', (locale) => {
            const parsed = assertValidLocale(locale)
            expect(parsed.baseName).toBe(locale)
        })

        it.each(['', '   ', 'invalid_locale_$$$', '123', null as never, undefined as never])(
            'rejects invalid locale %p fail-fast',
            (invalid) => {
                expect(() => assertValidLocale(invalid)).toThrowError()
            },
        )
    })

    describe('getFirstDayOfWeek', () => {
        it.each([
            ['en-US', 0],
            ['zh-CN', 1],
            ['ar-EG', 6],
            ['de-DE', 1],
        ] as const)('resolves firstDayOfWeek for %s -> %i', (locale, expected) => {
            expect(getFirstDayOfWeek(locale)).toBe(expected)
        })

        it('throws on invalid locale', () => {
            expect(() => getFirstDayOfWeek('')).toThrowError()
            expect(() => getFirstDayOfWeek('not valid')).toThrowError()
        })
    })

    describe('formatLocalizedDate & parseLocalizedDate', () => {
        const aug17 = Date.UTC(2025, 7, 17)

        it.each([
            ['en-US', '08/17/2025'],
            ['zh-CN', '2025/08/17'],
            ['de-DE', '17.08.2025'],
            ['ar-EG', '١٧\u200F/٠٨\u200F/٢٠٢٥'],
        ] as const)('formats and round-trips %s -> %s', (locale, expected) => {
            const formatted = formatLocalizedDate(locale)(aug17)
            expect(formatted).toBe(expected)
            expect(parseLocalizedDate(locale)(formatted)).toBe(aug17)
        })

        it('parses single-digit day/month and ASCII digits in ar-EG', () => {
            const aug7 = Date.UTC(2025, 7, 7)
            expect(parseLocalizedDate('en-US')('8/7/2025')).toBe(aug7)
            expect(parseLocalizedDate('zh-CN')('2025/8/7')).toBe(aug7)
            expect(parseLocalizedDate('de-DE')('7.8.2025')).toBe(aug7)
            expect(parseLocalizedDate('ar-EG')('7/8/2025')).toBe(aug7)
        })

        it('rejects mismatched locale formats, invalid calendar dates, and non-integer millis', () => {
            expect(() => formatLocalizedDate('en-US')(Number.NaN)).toThrowError()
            expect(() => formatLocalizedDate('en-US')(12.5)).toThrowError()
            expect(() => formatLocalizedDate('bad_locale')(aug17)).toThrowError()

            expect(() => parseLocalizedDate('en-US')('')).toThrowError()
            expect(() => parseLocalizedDate('en-US')('2025-08-17')).toThrowError()
            expect(() => parseLocalizedDate('en-US')('13/01/2025')).toThrowError()
            expect(() => parseLocalizedDate('en-US')('02/30/2025')).toThrowError()
            expect(() => parseLocalizedDate('de-DE')('08/17/2025')).toThrowError()
            expect(() => parseLocalizedDate('zh-CN')('17/08/2025')).toThrowError()
            expect(() => parseLocalizedDate('ar-EG')('17/13/2025')).toThrowError()
            expect(() => parseLocalizedDate('')('08/17/2025')).toThrowError()
        })
    })

    describe('getDateInputPlaceholder', () => {
        it.each([
            ['en-US', 'mm/dd/yyyy'],
            ['zh-CN', 'yyyy/mm/dd'],
            ['de-DE', 'dd.mm.yyyy'],
            ['ar-EG', 'dd/mm/yyyy'],
        ] as const)('derives placeholder hint for %s -> %s', (locale, expected) => {
            expect(getDateInputPlaceholder(locale)).toBe(expected)
        })
    })

    describe('getWeekdayNames & getMonthNames', () => {
        it.each(SupportedLocales)('returns 7 weekday names and 12 month names for %s', (locale) => {
            const weekdays = getWeekdayNames(locale)
            expect(weekdays).toHaveLength(7)
            expect(weekdays.every((w) => w.length > 0)).toBe(true)

            const months = getMonthNames(locale)
            expect(months).toHaveLength(12)
            expect(months.every((m) => m.length > 0)).toBe(true)
        })

        it('orders weekday names starting from locale firstDayOfWeek', () => {
            const enShort = getWeekdayNames('en-US', { style: 'short' })
            expect(enShort[0]).toBe('Sun')
            expect(enShort[6]).toBe('Sat')

            const deShort = getWeekdayNames('de-DE', { style: 'short' })
            expect(deShort[0]).toBe('Mo')
            expect(deShort[6]).toBe('So')

            const arShort = getWeekdayNames('ar-EG', { style: 'short' })
            const arSundayFirst = getWeekdayNames('ar-EG', { style: 'short', firstDayOfWeek: 0 })
            expect(arShort[0]).toBe(arSundayFirst[6])
        })

        it('rejects invalid firstDayOfWeek and invalid locale', () => {
            expect(() => getWeekdayNames('en-US', { firstDayOfWeek: -1 })).toThrowError()
            expect(() => getWeekdayNames('en-US', { firstDayOfWeek: 7 })).toThrowError()
            expect(() => getWeekdayNames('en-US', { firstDayOfWeek: 1.5 })).toThrowError()
            expect(() => getWeekdayNames('')).toThrowError()
            expect(() => getMonthNames('')).toThrowError()
        })
    })

    describe('getDayPeriods & is24HourLocale', () => {
        it.each([
            ['en-US', { am: 'AM', pm: 'PM' }, false],
            ['zh-CN', { am: '上午', pm: '下午' }, true],
            ['ar-EG', { am: 'ص', pm: 'م' }, false],
            ['de-DE', { am: 'AM', pm: 'PM' }, true],
        ] as const)('resolves day periods and 24h mode for %s', (locale, expectedPeriods, expected24h) => {
            expect(getDayPeriods(locale)).toEqual(expectedPeriods)
            expect(is24HourLocale(locale)).toBe(expected24h)
        })

        it('respects Unicode -u-hc-* hour cycle extensions', () => {
            expect(is24HourLocale('en-US-u-hc-h23')).toBe(true)
            expect(is24HourLocale('de-DE-u-hc-h12')).toBe(false)
        })

        it('throws on invalid locale', () => {
            expect(() => getDayPeriods('not valid')).toThrowError()
            expect(() => is24HourLocale('not valid')).toThrowError()
        })
    })

    describe('IMDCLocaleMessages & message resolution', () => {
        it('provides complete English defaults across all 8 sections', () => {
            expect(DefaultMDCLocaleMessages.common).toEqual({
                close: 'Close',
                ok: 'OK',
                cancel: 'Cancel',
                clear: 'Clear',
                save: 'Save',
            })
            expect(Object.keys(DefaultMDCLocaleMessages)).toEqual([
                'common',
                'datePicker',
                'timePicker',
                'pagination',
                'dataTable',
                'search',
                'dialog',
                'snackbar',
                'select',
                'textField',
                'combobox',
                'numberField',
                'otpInput',
                'rating',
                'stepper',
                'treeView',
                'pullToRefresh',
            ])
        })

        it('provides live announcement message templates with placeholder formatting', () => {
            expect(formatMessage(DefaultMDCLocaleMessages.dataTable.sortAscending)({ label: 'Calories' })).toBe('Sorted by Calories ascending')
            expect(formatMessage(DefaultMDCLocaleMessages.dataTable.filterResults)({ count: 3 })).toBe('3 results')
            expect(formatMessage(DefaultMDCLocaleMessages.dataTable.pageChanged)({ page: 2, total: 5 })).toBe('Page 2 of 5')
            expect(formatMessage(DefaultMDCLocaleMessages.datePicker.selectedDate)({ date: 'August 17, 2025' })).toBe('Selected August 17, 2025')
            expect(formatMessage(DefaultMDCLocaleMessages.datePicker.rangeSelected)({ start: 'Aug 10', end: 'Aug 15' })).toBe('Selected range Aug 10 to Aug 15')
            expect(formatMessage(DefaultMDCLocaleMessages.combobox.resultsCount)({ count: 4 })).toBe('4 results available')
            expect(formatMessage(DefaultMDCLocaleMessages.select.selectedOption)({ label: 'Apple' })).toBe('Apple selected')
            expect(DefaultMDCLocaleMessages.pullToRefresh).toEqual({
                pull: 'Pull to refresh',
                release: 'Release to refresh',
                refreshing: 'Refreshing',
                complete: 'Refresh complete',
            })
        })

        it('resolves explicit prop > GlobalMDCContext.messages override > fallback section > default', () => {
            const messages = {
                common: { close: '关闭', ok: '确定' },
                dialog: { close: '关闭对话框' },
            }
            expect(resolveComponentMessage('dialog', 'close', 'common', 'close')(messages)('Explicit')).toBe('Explicit')
            expect(resolveComponentMessage('dialog', 'close', 'common', 'close')(messages)(undefined)).toBe('关闭对话框')
            expect(resolveComponentMessage('snackbar', 'close', 'common', 'close')(messages)(undefined)).toBe('关闭')
            expect(resolveComponentMessage('common', 'cancel')(messages)(undefined)).toBe('Cancel')
        })

        it('ignores prototype-chain keys in formatMessage', () => {
            expect(formatMessage('{count} selected')({ count: 3 })).toBe('3 selected')
            expect(formatMessage('{toString} {constructor}')({ count: 1 })).toBe('{toString} {constructor}')
            expect(() => formatMessage(null as never)({})).toThrowError()
        })
    })

    describe('RTL logical CSS offsets', () => {
        it('uses logical inset-inline-end without physical right: in logical styles', () => {
            for (const styles of [DatePickerStyles, NavigationDrawerStyles, NavigationRailStyles]) {
                const text = cssTextOf(styles)
                expect(text).not.toMatch(/\bright\s*:/)
                expect(text).toContain('inset-inline-end')
            }
        })

        it('keeps intentional physical right: offsets on SideSheetStyles and TooltipStyles', () => {
            expect(cssTextOf(SideSheetStyles)).toMatch(/\bright\s*:/)
            expect(cssTextOf(TooltipStyles)).toMatch(/\bright\s*:/)
        })
    })
})
