/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { isPrimitiveValue } from './token-helpers'

export type EdgeKind = 'margin' | 'padding'

export const EdgeObjectKeys = new Set([
    'all',
    'block',
    'inline',
    'blockStart',
    'blockEnd',
    'inlineStart',
    'inlineEnd',
    'block-start',
    'block-end',
    'inline-start',
    'inline-end'
])

export interface ResolvedEdgeQuad {
    blockStart?: any
    blockEnd?: any
    inlineStart?: any
    inlineEnd?: any
}

export function isEdgeObject(val: unknown): val is Record<string, any> {
    if (typeof val !== 'object' || val === null || Array.isArray(val)) {
        return false
    }
    const keys = Object.keys(val)
    return keys.some(k => EdgeObjectKeys.has(k))
}

const getLabels = (kind: EdgeKind) => kind === 'margin'
    ? { tag: '[expandMargin]', cap: 'Margin', lower: 'margin' }
    : { tag: '[expandPadding]', cap: 'Padding', lower: 'padding' }

export function resolveEdgeQuad(kind: EdgeKind, val: unknown): ResolvedEdgeQuad {
    const { tag, cap, lower } = getLabels(kind)

    if (val === null || val === undefined) {
        throw new Error(`${tag} ${cap} value cannot be null or undefined.`)
    }

    // 1. Primitive scalar
    if (isPrimitiveValue(val)) {
        return {
            blockStart: val,
            blockEnd: val,
            inlineStart: val,
            inlineEnd: val
        }
    }

    // 2. Tuple
    if (Array.isArray(val)) {
        if (val.length === 2) {
            return {
                blockStart: val[0],
                blockEnd: val[0],
                inlineStart: val[1],
                inlineEnd: val[1]
            }
        }
        if (val.length === 4) {
            return {
                blockStart: val[0],
                blockEnd: val[1],
                inlineStart: val[2],
                inlineEnd: val[3]
            }
        }
        throw new Error(
            `${tag} Array input must have length 2 (axis [block, inline]) or 4 (edges [block-start, block-end, inline-start, inline-end]), got length ${val.length}.`
        )
    }

    // 3. Edge Object
    if (typeof val === 'object') {
        const keys = Object.keys(val)
        if (keys.length === 0) {
            throw new Error(`${tag} ${cap} object cannot be empty.`)
        }

        const obj = val as Record<string, any>
        const defaultBlock = obj['block'] ?? obj['all']
        const defaultInline = obj['inline'] ?? obj['all']

        const blockStart = obj['block-start'] ?? obj['blockStart'] ?? defaultBlock
        const blockEnd = obj['block-end'] ?? obj['blockEnd'] ?? defaultBlock
        const inlineStart = obj['inline-start'] ?? obj['inlineStart'] ?? defaultInline
        const inlineEnd = obj['inline-end'] ?? obj['inlineEnd'] ?? defaultInline

        const result: ResolvedEdgeQuad = {}
        if (blockStart !== undefined) result.blockStart = blockStart
        if (blockEnd !== undefined) result.blockEnd = blockEnd
        if (inlineStart !== undefined) result.inlineStart = inlineStart
        if (inlineEnd !== undefined) result.inlineEnd = inlineEnd

        return result
    }

    throw new Error(`${tag} Invalid ${lower} value.`)
}

export function createEdgeExpander<TKind extends EdgeKind>(kind: TKind) {
    const { tag, cap } = getLabels(kind)

    return <const TPrefix extends string>(prefix: TPrefix) => {
        if (typeof prefix !== 'string') {
            throw new Error(`${tag} Prefix must be a string.`)
        }

        const cleanPrefix = prefix.trim().replace(/^--/, '').replace(/-+$/, '')

        const basePrefix = cleanPrefix.length === 0
            ? kind
            : cleanPrefix.endsWith(`-${kind}`)
                ? cleanPrefix
                : cleanPrefix === kind
                    ? kind
                    : `${cleanPrefix}-${kind}`

        const keyBlockStart = `${basePrefix}-block-start`
        const keyBlockEnd = `${basePrefix}-block-end`
        const keyInlineStart = `${basePrefix}-inline-start`
        const keyInlineEnd = `${basePrefix}-inline-end`

        return (value: unknown): Record<string, any> => {
            if (value === null || value === undefined) {
                throw new Error(`${tag} ${cap} value cannot be null or undefined.`)
            }

            // Case A: Multi-state Array (Array of tuples / objects)
            if (
                Array.isArray(value) &&
                value.some(item => Array.isArray(item) || (typeof item === 'object' && item !== null && isEdgeObject(item)))
            ) {
                const blockStartList: any[] = []
                const blockEndList: any[] = []
                const inlineStartList: any[] = []
                const inlineEndList: any[] = []

                for (const item of value) {
                    const quad = resolveEdgeQuad(kind, item)
                    blockStartList.push(quad.blockStart)
                    blockEndList.push(quad.blockEnd)
                    inlineStartList.push(quad.inlineStart)
                    inlineEndList.push(quad.inlineEnd)
                }

                const result: Record<string, any> = {}
                if (blockStartList.some(v => v !== undefined)) result[keyBlockStart] = Object.freeze(blockStartList)
                if (blockEndList.some(v => v !== undefined)) result[keyBlockEnd] = Object.freeze(blockEndList)
                if (inlineStartList.some(v => v !== undefined)) result[keyInlineStart] = Object.freeze(inlineStartList)
                if (inlineEndList.some(v => v !== undefined)) result[keyInlineEnd] = Object.freeze(inlineEndList)

                return Object.freeze(result)
            }

            // Case B: Multi-state Record (Object without edge keys)
            if (
                typeof value === 'object' &&
                !Array.isArray(value) &&
                !isPrimitiveValue(value) &&
                !isEdgeObject(value)
            ) {
                const keys = Object.keys(value)
                if (keys.length === 0) {
                    throw new Error(`${tag} ${cap} object cannot be empty.`)
                }

                const blockStartRecord: Record<string, any> = {}
                const blockEndRecord: Record<string, any> = {}
                const inlineStartRecord: Record<string, any> = {}
                const inlineEndRecord: Record<string, any> = {}

                for (const [stateKey, stateVal] of Object.entries(value)) {
                    if (stateVal === null || stateVal === undefined) {
                        continue
                    }
                    const quad = resolveEdgeQuad(kind, stateVal)
                    if (quad.blockStart !== undefined) blockStartRecord[stateKey] = quad.blockStart
                    if (quad.blockEnd !== undefined) blockEndRecord[stateKey] = quad.blockEnd
                    if (quad.inlineStart !== undefined) inlineStartRecord[stateKey] = quad.inlineStart
                    if (quad.inlineEnd !== undefined) inlineEndRecord[stateKey] = quad.inlineEnd
                }

                const result: Record<string, any> = {}
                if (Object.keys(blockStartRecord).length > 0) result[keyBlockStart] = Object.freeze(blockStartRecord)
                if (Object.keys(blockEndRecord).length > 0) result[keyBlockEnd] = Object.freeze(blockEndRecord)
                if (Object.keys(inlineStartRecord).length > 0) result[keyInlineStart] = Object.freeze(inlineStartRecord)
                if (Object.keys(inlineEndRecord).length > 0) result[keyInlineEnd] = Object.freeze(inlineEndRecord)

                if (Object.keys(result).length === 0) {
                    throw new Error(`${tag} ${cap} object cannot be empty.`)
                }

                return Object.freeze(result)
            }

            // Case C: Single Value (Scalar, 2-axis tuple, 4-edge tuple, EdgeObject)
            const quad = resolveEdgeQuad(kind, value)
            const result: Record<string, any> = {}

            if (quad.blockStart !== undefined) result[keyBlockStart] = quad.blockStart
            if (quad.blockEnd !== undefined) result[keyBlockEnd] = quad.blockEnd
            if (quad.inlineStart !== undefined) result[keyInlineStart] = quad.inlineStart
            if (quad.inlineEnd !== undefined) result[keyInlineEnd] = quad.inlineEnd

            return Object.freeze(result)
        }
    }
}
