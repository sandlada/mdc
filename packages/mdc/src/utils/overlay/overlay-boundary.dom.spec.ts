// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { afterEach, describe, expect, it } from 'vitest'
import { findNearestAncestorOverlayId, isOutsideComposedPath, OverlayIdAttribute } from './overlay-boundary'

describe('overlay-boundary', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('isOutsideComposedPath ignores nullish boundaries and detects hits', () => {
        const a = document.createElement('div')
        const b = document.createElement('button')
        expect(isOutsideComposedPath([b], [null, undefined, a])).toBe(true)
        expect(isOutsideComposedPath([b, a], [null, a])).toBe(false)
    })

    it('findNearestAncestorOverlayId crosses ShadowRoot and assignedSlot boundaries', () => {
        const outer = document.createElement('div')
        outer.setAttribute(OverlayIdAttribute, 'outer-id')
        const host = document.createElement('div')
        const shadow = host.attachShadow({ mode: 'open' })
        const slot = document.createElement('slot')
        shadow.append(slot)

        const slotted = document.createElement('span')
        slotted.setAttribute(OverlayIdAttribute, 'self-id')
        const leaf = document.createElement('button')
        slotted.append(leaf)
        host.append(slotted)
        outer.append(host)
        document.body.append(outer)

        expect(findNearestAncestorOverlayId(leaf, 'self-id')).toBe('outer-id')
        expect(findNearestAncestorOverlayId(leaf, 'other-id')).toBe('self-id')

        const detached = document.createElement('div')
        expect(findNearestAncestorOverlayId(detached, 'x')).toBeNull()
        expect(findNearestAncestorOverlayId(null, 'x')).toBeNull()
    })
})
