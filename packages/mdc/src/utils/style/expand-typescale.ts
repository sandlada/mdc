/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Pure functional token transformer expanding Typescale definitions into 5 typographic token properties:
 * - `${prefix}-font`
 * - `${prefix}-leading`
 * - `${prefix}-size`
 * - `${prefix}-tracking`
 * - `${prefix}-weight`
 */

import {
    extractTypography,
    normalizePrefix,
    typescaleTokenKey,
    validateTypescaleInput,
    type ExtractedTypography
} from './internal/typescale-helpers'

export type { ExtractedTypography }

/**
 * Shape representing a standard `@sandlada/mdk` Typescale instance or compatible duck-typed object.
 */
export interface MDKTypescaleLike {
    readonly Font?: unknown
    readonly FontSize?: unknown
    readonly Tracking?: unknown
    readonly LineHeight?: unknown
    readonly FontWeight?: unknown
}

/**
 * Shape representing a custom typography object supporting camelCase, snake_case, or alternative property names.
 */
export interface TypographyObject {
    readonly font?: unknown
    readonly fontFamily?: unknown
    readonly typeface?: unknown
    readonly fontSize?: unknown
    readonly size?: unknown
    readonly font_size?: unknown
    readonly lineHeight?: unknown
    readonly leading?: unknown
    readonly line_height?: unknown
    readonly tracking?: unknown
    readonly letterSpacing?: unknown
    readonly letter_spacing?: unknown
    readonly fontWeight?: unknown
    readonly weight?: unknown
    readonly font_weight?: unknown
    readonly [key: string]: unknown
}

/**
 * Union of single typescale inputs.
 */
export type SingleTypescaleValue = MDKTypescaleLike | TypographyObject

/**
 * Multi-state tuple of typescale values.
 */
export type TypescaleTuple<TValue = SingleTypescaleValue> = readonly (TValue | TypescaleTuple<TValue>)[]

/**
 * Multi-state record mapping state names to typescale values or tuples.
 */
export type TypescaleRecord<TValue = SingleTypescaleValue> = {
    readonly [state: string]: TValue | readonly TValue[] | undefined | null
}

/**
 * All supported input formats for expandTypescale.
 */
export type TypescaleValueInput =
    | SingleTypescaleValue
    | TypescaleTuple
    | TypescaleRecord

/**
 * Helper removing leading hyphens at type level.
 */
type StripLeadingHyphens<T extends string> =
    T extends `--${infer Rest}` ? StripLeadingHyphens<Rest> : T

/**
 * Helper removing trailing hyphens at type level.
 */
type StripTrailingHyphens<T extends string> =
    T extends `${infer Rest}-` ? StripTrailingHyphens<Rest> : T

/**
 * Helper cleaning prefix of leading and trailing hyphens.
 */
export type CleanTypescalePrefix<T extends string> =
    StripTrailingHyphens<StripLeadingHyphens<T>>

/**
 * Type-level normalization of prefix to ensure uniform base without suffix duplicates.
 */
export type NormalizeTypescalePrefix<TPrefix extends string> =
    CleanTypescalePrefix<TPrefix> extends `${infer Base}-${'typescale' | 'typography' | 'font' | 'leading' | 'size' | 'tracking' | 'weight'}`
        ? Base
        : CleanTypescalePrefix<TPrefix>

/**
 * 5 standard typographic property suffixes.
 */
export type TypescalePropSuffix = 'font' | 'leading' | 'size' | 'tracking' | 'weight'

/**
 * 5 typographic token property keys generated from a given prefix.
 *
 * An empty prefix yields the bare suffix (e.g. `font`) instead of a
 * leading-hyphen key (e.g. `-font`).
 */
export type TypescaleTokenKey<TPrefix extends string, TSuffix extends TypescalePropSuffix = TypescalePropSuffix> =
    NormalizeTypescalePrefix<TPrefix> extends infer TBase extends string
        ? TBase extends ''
            ? TSuffix
            : `${TBase}-${TSuffix}`
        : never

export type ExtractFont<T> =
    T extends { Font: infer V } ? V :
    T extends { font: infer V } ? V :
    T extends { fontFamily: infer V } ? V :
    T extends { typeface: infer V } ? V :
    string

export type ExtractLeading<T> =
    T extends { LineHeight: infer V } ? V :
    T extends { lineHeight: infer V } ? V :
    T extends { leading: infer V } ? V :
    T extends { line_height: infer V } ? V :
    string | number

export type ExtractSize<T> =
    T extends { FontSize: infer V } ? V :
    T extends { fontSize: infer V } ? V :
    T extends { size: infer V } ? V :
    T extends { font_size: infer V } ? V :
    string | number

export type ExtractTracking<T> =
    T extends { Tracking: infer V } ? V :
    T extends { tracking: infer V } ? V :
    T extends { letterSpacing: infer V } ? V :
    T extends { letter_spacing: infer V } ? V :
    string | number

export type ExtractWeight<T> =
    T extends { FontWeight: infer V } ? V :
    T extends { fontWeight: infer V } ? V :
    T extends { weight: infer V } ? V :
    T extends { font_weight: infer V } ? V :
    string | number

type KnownTypographyKeys =
    | keyof MDKTypescaleLike
    | 'font' | 'fontFamily' | 'typeface'
    | 'fontSize' | 'size' | 'font_size'
    | 'lineHeight' | 'leading' | 'line_height'
    | 'tracking' | 'letterSpacing' | 'letter_spacing'
    | 'fontWeight' | 'weight' | 'font_weight'

type MapTypescaleLeaf<TNode, TExtractor extends TypescalePropSuffix> =
    TNode extends readonly any[]
        ? { readonly [I in keyof TNode]: MapTypescaleLeaf<TNode[I], TExtractor> }
        : TExtractor extends 'font' ? ExtractFont<TNode>
        : TExtractor extends 'leading' ? ExtractLeading<TNode>
        : TExtractor extends 'size' ? ExtractSize<TNode>
        : TExtractor extends 'tracking' ? ExtractTracking<TNode>
        : ExtractWeight<TNode>

/**
 * Strongly typed record structure returned by expandTypescale.
 */
export type ExpandedTypescaleResult<TPrefix extends string, TValue> =
    TValue extends readonly any[]
        ? {
            readonly [K in TypescaleTokenKey<TPrefix, 'font'>]: MapTypescaleLeaf<TValue, 'font'>
        } & {
            readonly [K in TypescaleTokenKey<TPrefix, 'leading'>]: MapTypescaleLeaf<TValue, 'leading'>
        } & {
            readonly [K in TypescaleTokenKey<TPrefix, 'size'>]: MapTypescaleLeaf<TValue, 'size'>
        } & {
            readonly [K in TypescaleTokenKey<TPrefix, 'tracking'>]: MapTypescaleLeaf<TValue, 'tracking'>
        } & {
            readonly [K in TypescaleTokenKey<TPrefix, 'weight'>]: MapTypescaleLeaf<TValue, 'weight'>
        }
        : [Extract<keyof TValue, KnownTypographyKeys>] extends [never]
            ? TValue extends Record<string, any>
                ? {
                    readonly [K in TypescaleTokenKey<TPrefix, 'font'>]: { readonly [S in keyof TValue]: MapTypescaleLeaf<TValue[S], 'font'> }
                } & {
                    readonly [K in TypescaleTokenKey<TPrefix, 'leading'>]: { readonly [S in keyof TValue]: MapTypescaleLeaf<TValue[S], 'leading'> }
                } & {
                    readonly [K in TypescaleTokenKey<TPrefix, 'size'>]: { readonly [S in keyof TValue]: MapTypescaleLeaf<TValue[S], 'size'> }
                } & {
                    readonly [K in TypescaleTokenKey<TPrefix, 'tracking'>]: { readonly [S in keyof TValue]: MapTypescaleLeaf<TValue[S], 'tracking'> }
                } & {
                    readonly [K in TypescaleTokenKey<TPrefix, 'weight'>]: { readonly [S in keyof TValue]: MapTypescaleLeaf<TValue[S], 'weight'> }
                }
                : {
                    readonly [K in TypescaleTokenKey<TPrefix>]: unknown
                }
            : {
                readonly [K in TypescaleTokenKey<TPrefix, 'font'>]: ExtractFont<TValue>
            } & {
                readonly [K in TypescaleTokenKey<TPrefix, 'leading'>]: ExtractLeading<TValue>
            } & {
                readonly [K in TypescaleTokenKey<TPrefix, 'size'>]: ExtractSize<TValue>
            } & {
                readonly [K in TypescaleTokenKey<TPrefix, 'tracking'>]: ExtractTracking<TValue>
            } & {
                readonly [K in TypescaleTokenKey<TPrefix, 'weight'>]: ExtractWeight<TValue>
            }

/**
 * Record structure returned by expandTypescale (generic default).
 */
export type ExpandedTypescaleTokens<TPrefix extends string = string, TValue = any> = {
    readonly [K in TypescaleTokenKey<TPrefix>]: TValue
}

/**
 * Pure functional curried transformer that expands an MDK Typescale instance, typography object,
 * multi-state tuple, or multi-state record into 5 standard typographic token properties:
 * - `${prefix}-font`: Typeface / font family
 * - `${prefix}-leading`: Line height / leading
 * - `${prefix}-size`: Font size
 * - `${prefix}-tracking`: Letter spacing / tracking
 * - `${prefix}-weight`: Font weight
 *
 * An empty prefix drops the separator, yielding unprefixed keys
 * (`font`, `leading`, `size`, `tracking`, `weight`).
 *
 * @param prefix - The token key prefix (e.g. `'label'`, `'headline'`, `'extra-small-label'`, `''`).
 * @returns A data-last function accepting a Typescale instance, object, tuple, or state record with full type inference.
 *
 * @throws {Error} If prefix is not a string.
 * @throws {Error} If typescaleValue is null, undefined, or not an object.
 * @throws {Error} If tuple is empty or object has no properties.
 *
 * @example Single MDK Typescale instance
 * ```typescript
 * import { Typescale } from '@sandlada/mdk'
 * import { expandTypescale } from '../../utils/style'
 *
 * const tokens = expandTypescale('label')(Typescale.LabelLarge)
 * // Inferred Type:
 * // {
 * //     readonly 'label-font': string
 * //     readonly 'label-leading': string
 * //     readonly 'label-size': string
 * //     readonly 'label-tracking': string
 * //     readonly 'label-weight': number
 * // }
 * ```
 *
 * @example Empty prefix (unprefixed keys)
 * ```typescript
 * import { Typescale } from '@sandlada/mdk'
 * import { expandTypescale } from '../../utils/style'
 *
 * const tokens = expandTypescale('')(Typescale.LabelLarge)
 * // Inferred Type:
 * // {
 * //     readonly 'font': string
 * //     readonly 'leading': string
 * //     readonly 'size': string
 * //     readonly 'tracking': string
 * //     readonly 'weight': number
 * // }
 * ```
 *
 * @example Multi-state Tuple
 * ```typescript
 * import { Typescale } from '@sandlada/mdk'
 * import { expandTypescale } from '../../utils/style'
 *
 * const tokens = expandTypescale('label')([
 *     Typescale.LabelSmall,
 *     Typescale.LabelMedium
 * ])
 * ```
 *
 * @example Multi-state Record
 * ```typescript
 * import { Typescale } from '@sandlada/mdk'
 * import { expandTypescale } from '../../utils/style'
 *
 * const tokens = expandTypescale('headline')({
 *     enabled: Typescale.TitleMedium,
 *     selected: Typescale.TitleLarge
 * })
 * ```
 */
/**
 * Maps typography leaves preserving array nesting, so joint n-dimensional
 * values (`[[TypescaleA, TypescaleB], ...]`) project per property into
 * matching n-dimensional arrays.
 */
const mapTypescaleLeaves = (node: unknown, pick: (leaf: unknown) => unknown): unknown =>
    Array.isArray(node)
        ? Object.freeze(node.map(item => mapTypescaleLeaves(item, pick)))
        : pick(node)

export const expandTypescale = <const TPrefix extends string>(prefix: TPrefix) => <const TValue extends TypescaleValueInput>(
    typescaleValue: TValue
): ExpandedTypescaleResult<TPrefix, TValue> => {
    const cleanPrefix = normalizePrefix(prefix)
    validateTypescaleInput(typescaleValue)

    if (Array.isArray(typescaleValue)) {
        if (typescaleValue.length === 0) {
            throw new Error('[expandTypescale] Tuple of typescale values cannot be empty.')
        }
        const projectLeaf = (pick: (extracted: ExtractedTypography) => unknown) =>
            mapTypescaleLeaves(typescaleValue, item => pick(extractTypography(item)))
        return Object.freeze({
            [typescaleTokenKey(cleanPrefix, 'font')]: projectLeaf(e => e.font),
            [typescaleTokenKey(cleanPrefix, 'leading')]: projectLeaf(e => e.leading),
            [typescaleTokenKey(cleanPrefix, 'size')]: projectLeaf(e => e.size),
            [typescaleTokenKey(cleanPrefix, 'tracking')]: projectLeaf(e => e.tracking),
            [typescaleTokenKey(cleanPrefix, 'weight')]: projectLeaf(e => e.weight)
        }) as unknown as ExpandedTypescaleResult<TPrefix, TValue>
    }

    const extracted = extractTypography(typescaleValue)
    const hasTypographyProp =
        extracted.font !== undefined ||
        extracted.leading !== undefined ||
        extracted.size !== undefined ||
        extracted.tracking !== undefined ||
        extracted.weight !== undefined

    if (hasTypographyProp) {
        return Object.freeze({
            [typescaleTokenKey(cleanPrefix, 'font')]: extracted.font,
            [typescaleTokenKey(cleanPrefix, 'leading')]: extracted.leading,
            [typescaleTokenKey(cleanPrefix, 'size')]: extracted.size,
            [typescaleTokenKey(cleanPrefix, 'tracking')]: extracted.tracking,
            [typescaleTokenKey(cleanPrefix, 'weight')]: extracted.weight
        }) as unknown as ExpandedTypescaleResult<TPrefix, TValue>
    }

    const entries = Object.entries(typescaleValue as Record<string, any>)
    if (entries.length === 0) {
        throw new Error('[expandTypescale] Typescale value object cannot be empty.')
    }

    const fontRecord: Record<string, any> = {}
    const leadingRecord: Record<string, any> = {}
    const sizeRecord: Record<string, any> = {}
    const trackingRecord: Record<string, any> = {}
    const weightRecord: Record<string, any> = {}

    for (const [stateKey, stateVal] of entries) {
        if (Array.isArray(stateVal)) {
            fontRecord[stateKey] = mapTypescaleLeaves(stateVal, item => extractTypography(item).font)
            leadingRecord[stateKey] = mapTypescaleLeaves(stateVal, item => extractTypography(item).leading)
            sizeRecord[stateKey] = mapTypescaleLeaves(stateVal, item => extractTypography(item).size)
            trackingRecord[stateKey] = mapTypescaleLeaves(stateVal, item => extractTypography(item).tracking)
            weightRecord[stateKey] = mapTypescaleLeaves(stateVal, item => extractTypography(item).weight)
        } else {
            const itemExtracted = extractTypography(stateVal)
            fontRecord[stateKey] = itemExtracted.font
            leadingRecord[stateKey] = itemExtracted.leading
            sizeRecord[stateKey] = itemExtracted.size
            trackingRecord[stateKey] = itemExtracted.tracking
            weightRecord[stateKey] = itemExtracted.weight
        }
    }

    return Object.freeze({
        [typescaleTokenKey(cleanPrefix, 'font')]: Object.freeze(fontRecord),
        [typescaleTokenKey(cleanPrefix, 'leading')]: Object.freeze(leadingRecord),
        [typescaleTokenKey(cleanPrefix, 'size')]: Object.freeze(sizeRecord),
        [typescaleTokenKey(cleanPrefix, 'tracking')]: Object.freeze(trackingRecord),
        [typescaleTokenKey(cleanPrefix, 'weight')]: Object.freeze(weightRecord)
    }) as unknown as ExpandedTypescaleResult<TPrefix, TValue>
}
