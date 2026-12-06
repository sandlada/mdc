/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from 'vitest'
import { isServer, type TemplateResult } from 'lit'
import { BottomSheet } from './bottom-sheet'

describe('BottomSheet', () => {
    it('instantiates with defaults', () => {
        const sheet = new BottomSheet()
        expect(sheet.variant).toBe('modal')
        expect(sheet.open).toBe(false)
        expect(sheet.detent).toBe('peek')
        expect(sheet.state).toBe('closed')
        expect(sheet.quick).toBe(false)
        expect(sheet.cancelable).toBe(true)
        expect(sheet.noFocusTrap).toBe(false)
        expect(sheet.returnValue).toBe('')
        expect(sheet.draggable).toBe(true)
        expect(sheet.hideDragHandle).toBe(false)
        expect(sheet.maxHeight).toBe(0)
    })

    it('allows updating properties', () => {
        const sheet = new BottomSheet()
        sheet.variant = 'standard'
        sheet.detent = 'full'
        sheet.cancelable = false
        sheet.draggable = false
        sheet.hideDragHandle = true
        sheet.maxHeight = 400
        sheet.state = 'full'
        expect(sheet.variant).toBe('standard')
        expect(sheet.detent).toBe('full')
        expect(sheet.state).toBe('full')
        expect(sheet.cancelable).toBe(false)
        expect(sheet.draggable).toBe(false)
        expect(sheet.hideDragHandle).toBe(true)
        expect(sheet.maxHeight).toBe(400)
    })

    it('runs willUpdate and render safely under isServer without children or querySelector', () => {
        expect(isServer).toBe(true)

        const sheet = new BottomSheet()
        sheet.open = true
        const internal = sheet as unknown as {
            willUpdate(changed: Map<PropertyKey, unknown>): void
            render(): TemplateResult
        }
        internal.willUpdate(new Map([['open', false]]))
        const result = internal.render()
        expect(Array.from(result.strings).join('')).toContain('<dialog')
    })
})