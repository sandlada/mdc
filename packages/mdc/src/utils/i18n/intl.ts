/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * Zero-dependency `Intl`-based i18n/l10n helpers. Pure FP, data-last currying, fail-fast.
 */

export interface IDayPeriods {
    readonly am: string
    readonly pm: string
}

export type IntlWeekdayStyle = 'long' | 'short' | 'narrow'
export type IntlMonthStyle = 'long' | 'short' | 'narrow'

export interface IWeekdayNamesOptions {
    style?: IntlWeekdayStyle
    firstDayOfWeek?: number
}

interface IntlWeekInfo {
    readonly firstDay: number
    readonly weekend?: readonly number[]
    readonly minimalDays?: number
}

interface IntlLocaleLike {
    getWeekInfo?: () => IntlWeekInfo
    readonly weekInfo?: IntlWeekInfo
}

interface DateFormatSchema {
    readonly order: ReadonlyArray<'year' | 'month' | 'day'>
    readonly separators: readonly string[]
}

const BidiControlCharsRegex = /[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/g

const normalizeDigitsAndStripBidi = (input: string): string => {
    let result = input.replace(BidiControlCharsRegex, '')
    let out = ''
    for (let i = 0; i < result.length; i++) {
        const code = result.charCodeAt(i)
        if (code >= 0x0660 && code <= 0x0669) {
            out += String(code - 0x0660)
        } else if (code >= 0x06F0 && code <= 0x06F9) {
            out += String(code - 0x06F0)
        } else {
            out += result[i]
        }
    }
    return out
}

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Validates and constructs an `Intl.Locale` from a BCP-47 locale tag.
 *
 * @throws {Error} When `locale` is not a non-empty valid BCP-47 string.
 */
export const assertValidLocale = (locale: string): Intl.Locale => {
    if (typeof locale !== 'string' || locale.trim() === '') {
        throw new Error('Locale must be a non-empty BCP-47 string')
    }
    try {
        return new Intl.Locale(locale.trim())
    } catch (error) {
        throw new Error(`Invalid BCP-47 locale "${locale}": ${error instanceof Error ? error.message : String(error)}`)
    }
}

/**
 * Returns the locale's first day of the week (`0` = Sunday .. `6` = Saturday)
 * via Chrome 150+ `Intl.Locale.prototype.getWeekInfo()`.
 *
 * @throws {Error} When `locale` is invalid or `getWeekInfo` is unavailable.
 */
export const getFirstDayOfWeek = (locale: string): number => {
    const intlLocale = assertValidLocale(locale) as unknown as IntlLocaleLike
    const info = typeof intlLocale.getWeekInfo === 'function'
        ? intlLocale.getWeekInfo()
        : intlLocale.weekInfo
    if (!info || !Number.isInteger(info.firstDay) || info.firstDay < 1 || info.firstDay > 7) {
        throw new Error(`Unable to resolve week info for locale "${locale}"`)
    }
    return info.firstDay % 7
}

/**
 * Formats UTC-midnight millis into a locale-aware numeric short date string
 * (e.g. `08/17/2025` for `en-US`, `2025/08/17` for `zh-CN`, `17.08.2025` for `de-DE`).
 *
 * @throws {Error} When `locale` is invalid or `millis` is not an integer.
 */
export const formatLocalizedDate = (locale: string) => (millis: number): string => {
    const validated = assertValidLocale(locale)
    if (!Number.isInteger(millis)) {
        throw new Error('Millis must be an integer')
    }
    return new Intl.DateTimeFormat(validated.toString(), {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: 'UTC',
    }).format(new Date(millis))
}

const getDateFormatSchema = (locale: Intl.Locale): DateFormatSchema => {
    const parts = new Intl.DateTimeFormat(locale.toString(), {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: 'UTC',
    }).formatToParts(new Date(Date.UTC(2025, 7, 17)))

    const order: Array<'year' | 'month' | 'day'> = []
    const separators: string[] = []
    let seenFirstField = false

    for (const part of parts) {
        if (part.type === 'year' || part.type === 'month' || part.type === 'day') {
            order.push(part.type)
            seenFirstField = true
        } else if (part.type === 'literal' && seenFirstField && order.length < 3) {
            const cleaned = normalizeDigitsAndStripBidi(part.value).trim()
            if (cleaned !== '') {
                separators.push(cleaned)
            }
        }
    }

    if (order.length !== 3) {
        throw new Error(`Unsupported numeric date format for locale "${locale.toString()}"`)
    }
    return { order, separators }
}

/**
 * Returns a localized input placeholder hint derived from `Intl.DateTimeFormat`
 * part order and separators (e.g. `'mm/dd/yyyy'`, `'yyyy/mm/dd'`, `'dd.mm.yyyy'`).
 */
export const getDateInputPlaceholder = (locale: string): string => {
    const validated = assertValidLocale(locale)
    const parts = new Intl.DateTimeFormat(validated.toString(), {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: 'UTC',
    }).formatToParts(new Date(Date.UTC(2025, 7, 17)))

    let hint = ''
    for (const part of parts) {
        if (part.type === 'year') hint += 'yyyy'
        else if (part.type === 'month') hint += 'mm'
        else if (part.type === 'day') hint += 'dd'
        else if (part.type === 'literal') {
            hint += normalizeDigitsAndStripBidi(part.value).trim()
        }
    }
    return hint
}

const daysInMonthUTC = (year: number, month: number): number => {
    return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/**
 * Parses a localized short date string (including Eastern Arabic / Arabic-Indic numerals
 * and bidi directional marks) into UTC-midnight millis according to `locale`.
 *
 * @throws {Error} When `locale` is invalid, `input` does not match the locale date pattern,
 *                 or the calendar date is out of bounds.
 */
export const parseLocalizedDate = (locale: string) => (input: string): number => {
    const validated = assertValidLocale(locale)
    if (typeof input !== 'string') {
        throw new Error('Date input must be a string')
    }
    const normalized = normalizeDigitsAndStripBidi(input).trim()
    if (normalized === '') {
        throw new Error('Date input must not be empty')
    }

    const schema = getDateFormatSchema(validated)
    const sep0 = schema.separators[0] ?? '/'
    const sep1 = schema.separators[1] ?? sep0
    const tokenPattern = (type: 'year' | 'month' | 'day'): string =>
        type === 'year' ? '(\\d{4})' : '(\\d{1,2})'

    const pattern = new RegExp(
        `^${tokenPattern(schema.order[0])}\\s*${escapeRegExp(sep0)}\\s*${tokenPattern(schema.order[1])}\\s*${escapeRegExp(sep1)}\\s*${tokenPattern(schema.order[2])}$`,
    )
    const match = pattern.exec(normalized)
    if (!match) {
        throw new Error(`Date "${input}" does not match locale format "${getDateInputPlaceholder(locale)}"`)
    }

    const parsed: Record<'year' | 'month' | 'day', number> = { year: 0, month: 0, day: 0 }
    parsed[schema.order[0]] = Number(match[1])
    parsed[schema.order[1]] = Number(match[2])
    parsed[schema.order[2]] = Number(match[3])

    if (!Number.isInteger(parsed.month) || parsed.month < 1 || parsed.month > 12) {
        throw new Error('Month must be in 1..12')
    }
    const dim = daysInMonthUTC(parsed.year, parsed.month)
    if (!Number.isInteger(parsed.day) || parsed.day < 1 || parsed.day > dim) {
        throw new Error('Day out of range for month')
    }

    return Date.UTC(parsed.year, parsed.month - 1, parsed.day)
}

/**
 * Returns the 7 localized weekday labels starting at `firstDayOfWeek`
 * (which defaults to `getFirstDayOfWeek(locale)`).
 *
 * @throws {Error} When `locale` is invalid or `firstDayOfWeek` is not in `0..6`.
 */
export const getWeekdayNames = (
    locale: string,
    options: IWeekdayNamesOptions = {},
): string[] => {
    const validated = assertValidLocale(locale)
    const firstDay = options.firstDayOfWeek ?? getFirstDayOfWeek(validated.toString())
    if (!Number.isInteger(firstDay) || firstDay < 0 || firstDay > 6) {
        throw new Error('firstDayOfWeek must be an integer in 0..6')
    }
    const style = options.style ?? 'narrow'
    const formatter = new Intl.DateTimeFormat(validated.toString(), {
        weekday: style,
        timeZone: 'UTC',
    })
    // 2026-01-04 is a Sunday (getUTCDay() === 0).
    const baseSunday = Date.UTC(2026, 0, 4)
    const names: string[] = []
    for (let i = 0; i < 7; i++) {
        const dayIndex = (firstDay + i) % 7
        names.push(formatter.format(new Date(baseSunday + dayIndex * 86400000)))
    }
    return names
}

/**
 * Returns the 12 localized month names (`January`..`December` order) via `Intl.DateTimeFormat`.
 *
 * @throws {Error} When `locale` is invalid.
 */
export const getMonthNames = (
    locale: string,
    style: IntlMonthStyle = 'long',
): string[] => {
    const validated = assertValidLocale(locale)
    const formatter = new Intl.DateTimeFormat(validated.toString(), {
        month: style,
        timeZone: 'UTC',
    })
    const names: string[] = []
    for (let m = 0; m < 12; m++) {
        names.push(formatter.format(new Date(Date.UTC(2026, m, 15))))
    }
    return names
}

/**
 * Returns localized `{ am, pm }` day period labels via `Intl.DateTimeFormat`.
 *
 * @throws {Error} When `locale` is invalid.
 */
export const getDayPeriods = (locale: string): IDayPeriods => {
    const validated = assertValidLocale(locale)
    const formatter = new Intl.DateTimeFormat(validated.toString(), {
        hour: 'numeric',
        hour12: true,
        timeZone: 'UTC',
    })
    const extractPeriod = (hour: number, fallback: string): string => {
        const parts = formatter.formatToParts(new Date(Date.UTC(2025, 0, 1, hour, 0)))
        const periodPart = parts.find((p) => p.type === 'dayPeriod')
        return periodPart?.value.trim() || fallback
    }
    return {
        am: extractPeriod(9, 'AM'),
        pm: extractPeriod(15, 'PM'),
    }
}

/**
 * Determines whether a locale uses a 24-hour clock by default via `Intl.DateTimeFormat.resolvedOptions().hourCycle`.
 *
 * @throws {Error} When `locale` is invalid.
 */
export const is24HourLocale = (locale: string): boolean => {
    const validated = assertValidLocale(locale)
    const options = new Intl.DateTimeFormat(validated.toString(), {
        hour: 'numeric',
    }).resolvedOptions()
    if (options.hourCycle) {
        return options.hourCycle === 'h23' || options.hourCycle === 'h24'
    }
    return options.hour12 === false
}
