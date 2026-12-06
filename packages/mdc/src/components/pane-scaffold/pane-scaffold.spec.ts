/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { isServer, type TemplateResult } from 'lit'
import { describe, expect, it } from 'vitest'
import { AdaptiveBreakpointSource } from '../../utils/adaptive'
import { MDCPaneScaffold } from './pane-scaffold'
import { PaneScaffoldRole } from './pane-scaffold.interface'

describe('MDCPaneScaffold SSR safety', () => {
    it('runs willUpdate and render safely under isServer without children or ownerDocument', () => {
        expect(isServer).toBe(true)

        const scaffold = new MDCPaneScaffold()
        const internal = scaffold as unknown as {
            willUpdate(changed: Map<PropertyKey, unknown>): void
            render(): TemplateResult
        }
        internal.willUpdate(new Map([['pattern', undefined]]))
        const result = internal.render()
        expect(Array.from(result.strings).join('')).toContain('class=')

        scaffold.breakpointSource = AdaptiveBreakpointSource.Viewport
        scaffold.scaffoldValue = {
            destination: { pane: PaneScaffoldRole.List },
            expandedPanes: [PaneScaffoldRole.List, PaneScaffoldRole.Detail],
        }
        internal.willUpdate(new Map([['breakpointSource', AdaptiveBreakpointSource.Container], ['scaffoldValue', undefined]]))
        const controlledResult = internal.render()
        expect(Array.from(controlledResult.strings).join('')).toContain('<div class=')
    })
})
