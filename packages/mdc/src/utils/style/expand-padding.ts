/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Pure functional token transformer expanding padding definitions into 4 CSS logical edge properties:
 * - `${prefix}-padding-block-start`
 * - `${prefix}-padding-block-end`
 * - `${prefix}-padding-inline-start`
 * - `${prefix}-padding-inline-end`
 */

import type { CSSLike } from './css-like'
import { createEdgeExpander } from './internal/edge-expander'

/**
 * Supported primitive padding value types.
 */
export type PrimitivePaddingValue = string | number | CSSLike | { ToCSSVariable: () => string }

/**
 * 2-axis tuple representing `[block, inline]` padding.
 */
export type PaddingAxisTuple<TValue = PrimitivePaddingValue> = readonly [
    block: TValue,
    inline: TValue
]

/**
 * 4-edge tuple representing `[block-start, block-end, inline-start, inline-end]` padding.
 */
export type PaddingEdgeTuple<TValue = PrimitivePaddingValue> = readonly [
    blockStart: TValue,
    blockEnd: TValue,
    inlineStart: TValue,
    inlineEnd: TValue
]

/**
 * Object representation of padding allowing axis shorthands and individual edge overrides.
 */
export interface PaddingObject<TValue = PrimitivePaddingValue> {
    readonly all?: TValue
    readonly block?: TValue
    readonly inline?: TValue
    readonly blockStart?: TValue
    readonly blockEnd?: TValue
    readonly inlineStart?: TValue
    readonly inlineEnd?: TValue
    readonly 'block-start'?: TValue
    readonly 'block-end'?: TValue
    readonly 'inline-start'?: TValue
    readonly 'inline-end'?: TValue
}

/**
 * Single-state padding definition.
 */
export type SinglePaddingValue<TValue = PrimitivePaddingValue> =
    | TValue
    | PaddingAxisTuple<TValue>
    | PaddingEdgeTuple<TValue>
    | PaddingObject<TValue>

/**
 * Multi-state array of padding definitions.
 */
export type MultiStatePaddingTuple<TValue = PrimitivePaddingValue> = readonly SinglePaddingValue<TValue>[]

/**
 * Multi-state record of padding definitions keyed by state name.
 */
export type MultiStatePaddingRecord<TValue = PrimitivePaddingValue> = {
    readonly [state: string]: SinglePaddingValue<TValue> | undefined | null
}

/**
 * All valid input formats accepted by `expandPadding`.
 */
export type ExpandPaddingInput<TValue = PrimitivePaddingValue> =
    | SinglePaddingValue<TValue>
    | MultiStatePaddingTuple<TValue>
    | MultiStatePaddingRecord<TValue>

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
export type CleanPaddingPrefix<T extends string> =
    StripTrailingHyphens<StripLeadingHyphens<T>>

/**
 * Type-level normalization of prefix to ensure uniform `-padding` base.
 *
 * An empty prefix yields the bare `padding` base (e.g. `padding-block-start`).
 */
export type NormalizePaddingPrefix<TPrefix extends string> =
    CleanPaddingPrefix<TPrefix> extends infer TBase extends string
        ? TBase extends `${infer Base}-padding`
            ? `${Base}-padding`
            : TBase extends 'padding'
                ? 'padding'
                : TBase extends ''
                    ? 'padding'
                    : `${TBase}-padding`
        : never

/**
 * 4 logical padding edge suffixes.
 */
export type PaddingEdgeSuffix = 'block-start' | 'block-end' | 'inline-start' | 'inline-end'

/**
 * 4 padding token keys generated from a given prefix.
 */
export type PaddingTokenKey<TPrefix extends string> = `${NormalizePaddingPrefix<TPrefix>}-${PaddingEdgeSuffix}`

/**
 * Type-level check if an object is an axis or edge padding shorthand object.
 */
export type IsPaddingObject<T> =
    T extends { block?: any } | { inline?: any } | { all?: any } | { blockStart?: any } | { blockEnd?: any } | { inlineStart?: any } | { inlineEnd?: any } | { 'block-start'?: any } | { 'block-end'?: any } | { 'inline-start'?: any } | { 'inline-end'?: any }
        ? keyof T extends 'all' | 'block' | 'inline' | 'blockStart' | 'blockEnd' | 'inlineStart' | 'inlineEnd' | 'block-start' | 'block-end' | 'inline-start' | 'inline-end'
            ? true
            : false
        : false

/**
 * Inferred single padding value extractor.
 */
export type ExtractSinglePaddingValue<T> =
    T extends readonly [infer B, infer I] ? B | I :
    T extends readonly [infer BS, infer BE, infer IS, infer IE] ? BS | BE | IS | IE :
    T extends readonly (infer E)[] ? E :
    T extends PaddingObject<infer V> ? V :
    T

/**
 * Inferred multi-state or single padding value type.
 */
export type ExtractPaddingEdgeValue<T> =
    T extends readonly (infer Item)[]
        ? Item extends readonly any[]
            ? { readonly [I in keyof T]: ExtractSinglePaddingValue<T[I]> }
            : ExtractSinglePaddingValue<Item> extends infer S
                ? readonly S[]
                : never
        : IsPaddingObject<T> extends true
            ? ExtractSinglePaddingValue<T>
            : T extends Record<string, any>
                ? { readonly [K in keyof T]: ExtractSinglePaddingValue<T[K]> }
                : T

/**
 * Result shape of expandPadding with 4 logical edge keys and strongly inferred value types.
 */
export type ExpandedPaddingResult<TPrefix extends string, TValue = PrimitivePaddingValue> = {
    readonly [K in PaddingTokenKey<TPrefix>]: ExtractPaddingEdgeValue<TValue>
}

/**
 * Pure functional, curried, data-last token transformer that expands padding definitions into 4 CSS logical properties.
 *
 * @template TPrefix - String literal type of the token prefix.
 *
 * @param prefix - Base token prefix (e.g. `'container'`, `'container-padding'`, `'padding'`, `'extra-small-container'`, `''`).
 * @returns A curried function accepting a padding value and returning a record containing the 4 expanded logical padding token properties.
 *
 * An empty prefix yields the bare `padding` base (e.g. `padding-block-start`).
 *
 * @throws {Error} If prefix is not a string.
 * @throws {Error} If padding value is null, undefined, or contains an invalid array length (not 2 or 4).
 *
 * @example
 * ```typescript
 * import { expandPadding } from '../../utils/style'
 *
 * // 1. Single scalar:
 * expandPadding('container')('16px')
 * // => {
 * //   'container-padding-block-start': '16px',
 * //   'container-padding-block-end': '16px',
 * //   'container-padding-inline-start': '16px',
 * //   'container-padding-inline-end': '16px'
 * // }
 *
 * // 2. 2-axis tuple [block, inline]:
 * expandPadding('container')(['8px', '16px'])
 * // => {
 * //   'container-padding-block-start': '8px',
 * //   'container-padding-block-end': '8px',
 * //   'container-padding-inline-start': '16px',
 * //   'container-padding-inline-end': '16px'
 * // }
 *
 * // 3. 4-edge tuple [block-start, block-end, inline-start, inline-end]:
 * expandPadding('container')(['4px', '8px', '12px', '16px'])
 *
 * // 4. Padding object with overrides:
 * expandPadding('container')({ block: '8px', inlineStart: '12px', inlineEnd: '16px' })
 *
 * // 5. Multi-state tuple:
 * expandPadding('container')([
 *     ['0px', '12px'],
 *     ['0px', '16px']
 * ])
 * // => {
 * //   'container-padding-block-start': ['0px', '0px'],
 * //   'container-padding-block-end': ['0px', '0px'],
 * //   'container-padding-inline-start': ['12px', '16px'],
 * //   'container-padding-inline-end': ['12px', '16px']
 * // }
 * ```
 */
const expandPaddingImpl = createEdgeExpander('padding')

export function expandPadding<const TPrefix extends string>(prefix: TPrefix) {
    const expander = expandPaddingImpl(prefix)

    return <const TValue extends ExpandPaddingInput>(paddingValue: TValue): ExpandedPaddingResult<TPrefix, TValue> =>
        expander(paddingValue) as unknown as ExpandedPaddingResult<TPrefix, TValue>
}
