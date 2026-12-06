/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import { isServer, type TemplateResult } from 'lit'
import { MDCTreeItem } from './tree-item'
import { MDCTreeView } from './tree-view'
import { TreeItemStyles } from './tree-item.style'
import { TreeViewStyles } from './tree-view.style'
import {
    filterTreeKeys,
    findVisibleTreeIndex,
    getVisibleTreeRecords,
    toggleTreeSelection,
    type ITreeRecord,
} from './internal/tree-view-utils'

const Records: ITreeRecord[] = [
    { key: 'root', parentKey: null, level: 1, hasChildren: true, expanded: true },
    { key: 'a', parentKey: 'root', level: 2, hasChildren: true, expanded: false },
    { key: 'a-1', parentKey: 'a', level: 3, hasChildren: false, expanded: false },
    { key: 'b', parentKey: 'root', level: 2, hasChildren: false, expanded: false },
]

describe('tree view utilities', () => {
    it('returns only records whose ancestors are expanded', () => {
        const visible = getVisibleTreeRecords(Records)
        expect(visible.map((record) => record.key)).toEqual(['root', 'a', 'b'])
    })

    it('finds the next and previous visible index with wrapping', () => {
        expect(findVisibleTreeIndex(Records)(0, 1)).toBe(1)
        expect(findVisibleTreeIndex(Records)(2, -1)).toBe(1)
        expect(findVisibleTreeIndex(Records)(0, -1)).toBe(2)
        expect(findVisibleTreeIndex(Records)(2, 1)).toBe(0)
    })

    it('toggles single and multiple tree selection', () => {
        expect(toggleTreeSelection({ selectionMode: 'single', selectionRequired: false })('a', []))
            .toEqual(['a'])
        expect(toggleTreeSelection({ selectionMode: 'single', selectionRequired: false })('a', ['a']))
            .toEqual([])
        expect(toggleTreeSelection({ selectionMode: 'single', selectionRequired: true })('a', ['a']))
            .toEqual(['a'])
        expect(toggleTreeSelection({ selectionMode: 'multiple', selectionRequired: false })('b', ['a']))
            .toEqual(['a', 'b'])
        expect(toggleTreeSelection({ selectionMode: 'multiple', selectionRequired: false })('a', ['a', 'b']))
            .toEqual(['b'])
        expect(toggleTreeSelection({ selectionMode: 'multiple', selectionRequired: true })('b', ['b']))
            .toEqual(['b'])
        expect(toggleTreeSelection({ selectionMode: 'none', selectionRequired: false })('a', []))
            .toEqual([])
    })

    it('filters matching records, ancestors, and descendants', () => {
        const visibleKeys = filterTreeKeys(Records)((record) => record.key === 'a-1')
        expect([...visibleKeys].sort()).toEqual(['a', 'a-1', 'root'])

        const rootKeys = filterTreeKeys(Records)((record) => record.key === 'root')
        expect([...rootKeys].sort()).toEqual(['a', 'a-1', 'b', 'root'])
    })

    it('includes WCAG 2.2+ media queries, hidden rules, and zero private var() fallbacks', () => {
        for (const styles of [TreeViewStyles, TreeItemStyles]) {
            const cssText = styles.map((s) => s.cssText).join('\n')
            expect(cssText).toContain(':host([hidden])')
            expect(cssText).toContain('forced-colors: active')
            expect(cssText).toContain('prefers-contrast: more')
            expect(cssText).toContain('prefers-contrast: less')
            expect(cssText).toContain('prefers-reduced-motion: reduce')
            expect(cssText).toContain('prefers-reduced-transparency: reduce')
            expect(cssText).not.toMatch(/var\(--_[^),]+,/)
        }
    })

    it('runs willUpdate and render safely under isServer without querySelector or querySelectorAll', () => {
        expect(isServer).toBe(true)

        const treeView = new MDCTreeView()
        const treeItem = new MDCTreeItem()
        treeItem.label = 'Root'
        expect(treeItem.hasChildren).toBe(false)

        for (const el of [treeView, treeItem]) {
            const internal = el as unknown as {
                willUpdate(changed: Map<PropertyKey, unknown>): void
                render(): TemplateResult
            }
            internal.willUpdate(new Map([['selectionMode', undefined]]))
            const result = internal.render()
            expect(Array.from(result.strings).join('')).toContain('<')
        }
    })
})
