/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { isServer, type TemplateResult } from 'lit'
import { describe, expect, it } from 'vitest'
import { MDCEmptyState } from './empty-state'

describe('MDCEmptyState SSR safety', () => {
    it('renders safely under isServer without children', () => {
        expect(isServer).toBe(true)

        const emptyState = new MDCEmptyState()
        const internal = emptyState as unknown as {
            render(): TemplateResult
        }
        const result = internal.render()
        const markup = Array.from(result.strings).join('')
        expect(markup).toContain('<slot name="illustration"')
        expect(markup).toContain('<slot name="headline"')
    })
})
