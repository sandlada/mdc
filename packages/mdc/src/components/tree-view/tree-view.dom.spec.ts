// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fixture, getActiveElement, oneEvent } from '../../utils/testing/fixture'
import './tree-view'
import type { MDCTreeItem } from './tree-item'
import type { MDCTreeView } from './tree-view'

const createTree = async (): Promise<MDCTreeView> => fixture<MDCTreeView>(html`
    <mdc-tree-view selection-mode="multiple" .selectedKeys=${['root']}>
        <mdc-tree-item id="root-item" value="root" label="Inbox" expanded>
            <mdc-tree-item id="alpha-item" value="alpha" label="Alpha"></mdc-tree-item>
            <mdc-tree-item id="beta-item" value="beta" label="Beta"></mdc-tree-item>
        </mdc-tree-item>
    </mdc-tree-view>
`)

const getRow = (item: MDCTreeItem) => item.shadowRoot!.querySelector('[role="treeitem"]')!

afterEach(() => {
    document.body.innerHTML = ''
})

describe('mdc-tree-view (DOM)', () => {
    it('renders tree and nested group semantics with computed positions', async () => {
        const el = await createTree()
        await el.updateComplete

        const rootItem = el.querySelector<MDCTreeItem>('#root-item')!
        const alphaItem = el.querySelector<MDCTreeItem>('#alpha-item')!
        const betaItem = el.querySelector<MDCTreeItem>('#beta-item')!

        expect(el.shadowRoot!.querySelector('[role="tree"]')).not.toBeNull()
        expect(el.shadowRoot!.querySelector('[role="tree"]')?.getAttribute('aria-multiselectable'))
            .toBe('true')

        expect(getRow(rootItem).getAttribute('aria-level')).toBe('1')
        expect(getRow(rootItem).getAttribute('aria-posinset')).toBe('1')
        expect(getRow(rootItem).getAttribute('aria-setsize')).toBe('1')
        expect(getRow(rootItem).getAttribute('aria-selected')).toBe('true')
        expect(getRow(rootItem).getAttribute('aria-expanded')).toBe('true')

        expect(getRow(alphaItem).getAttribute('aria-level')).toBe('2')
        expect(getRow(alphaItem).getAttribute('aria-posinset')).toBe('1')
        expect(getRow(betaItem).getAttribute('aria-posinset')).toBe('2')
        expect(getRow(alphaItem).getAttribute('aria-setsize')).toBe('2')
        expect(rootItem.shadowRoot!.querySelector('[role="group"]')).not.toBeNull()
        expect(el.getSelectedItems()).toEqual(['Inbox'])
    })

    it('toggles multiple selection through item clicks', async () => {
        const el = await createTree()
        await el.updateComplete
        const alphaItem = el.querySelector<MDCTreeItem>('#alpha-item')!

        const eventPromise = oneEvent<CustomEvent>(el, 'selection-change')
        getRow(alphaItem).dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
        const event = await eventPromise
        await el.updateComplete

        expect(event.detail.selectedKeys).toEqual(['root', 'alpha'])
        expect(el.selectedKeys).toEqual(['root', 'alpha'])
        expect(getRow(alphaItem).getAttribute('aria-selected')).toBe('true')
    })

    it('expands collapsed items with ArrowRight and moves focus with ArrowDown', async () => {
        const el = await createTree()
        const rootItem = el.querySelector<MDCTreeItem>('#root-item')!
        rootItem.expanded = false
        await el.updateComplete
        const alphaItem = el.querySelector<MDCTreeItem>('#alpha-item')!

        const expandPromise = oneEvent<CustomEvent>(el, 'expand-change')
        rootItem.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'ArrowRight',
            bubbles: true,
            composed: true,
            cancelable: true,
        }))
        const expandEvent = await expandPromise
        await el.updateComplete

        expect(expandEvent.detail.key).toBe('root')
        expect(expandEvent.detail.expanded).toBe(true)
        expect(rootItem.expanded).toBe(true)

        rootItem.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'ArrowDown',
            bubbles: true,
            composed: true,
            cancelable: true,
        }))
        await el.updateComplete
        expect(getActiveElement(document)).toBe(getRow(alphaItem))
    })

    it('supports cancelable lazy expansion', async () => {
        const el = await createTree()
        const rootItem = el.querySelector<MDCTreeItem>('#root-item')!
        rootItem.expanded = false
        await el.updateComplete

        const cancel = vi.fn((event: Event) => event.preventDefault())
        rootItem.addEventListener('tree-item-expand', cancel)
        rootItem.toggleExpansion()
        await el.updateComplete

        expect(cancel).toHaveBeenCalledOnce()
        expect(rootItem.expanded).toBe(false)
    })

    it('filters matching descendants and preserves their ancestors', async () => {
        const el = await createTree()
        await el.updateComplete
        const rootItem = el.querySelector<MDCTreeItem>('#root-item')!
        const alphaItem = el.querySelector<MDCTreeItem>('#alpha-item')!
        const betaItem = el.querySelector<MDCTreeItem>('#beta-item')!

        el.filterText = 'beta'
        await el.updateComplete

        expect(rootItem.hidden).toBe(false)
        expect(alphaItem.hidden).toBe(true)
        expect(betaItem.hidden).toBe(false)

        el.filterText = ''
        await el.updateComplete
        expect(alphaItem.hidden).toBe(false)
        expect(betaItem.hidden).toBe(false)
    })

    it('supports Asterisk (*) sibling expansion, typeahead navigation, and Home/End/ArrowLeft', async () => {
        const el = await fixture<MDCTreeView>(html`
            <mdc-tree-view selection-mode="none">
                <mdc-tree-item id="f1" value="f1" label="Folder One">
                    <mdc-tree-item value="f1-child" label="One Child"></mdc-tree-item>
                </mdc-tree-item>
                <mdc-tree-item id="f2" value="f2" label="Folder Two">
                    <mdc-tree-item value="f2-child" label="Two Child"></mdc-tree-item>
                </mdc-tree-item>
                <mdc-tree-item id="f3" value="f3" label="Notes"></mdc-tree-item>
            </mdc-tree-view>
        `)
        await el.updateComplete

        const f1 = el.querySelector<MDCTreeItem>('#f1')!
        const f2 = el.querySelector<MDCTreeItem>('#f2')!
        const f3 = el.querySelector<MDCTreeItem>('#f3')!

        // selection-mode="none" omits aria-selected
        expect(getRow(f1).getAttribute('aria-selected')).toBeNull()

        // * expands all sibling branches
        f1.dispatchEvent(new KeyboardEvent('keydown', { key: '*', bubbles: true, composed: true, cancelable: true }))
        await el.updateComplete
        expect(f1.expanded).toBe(true)
        expect(f2.expanded).toBe(true)

        // Typeahead moves focus to Notes
        f1.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true, composed: true, cancelable: true }))
        await el.updateComplete
        expect(getActiveElement(document)).toBe(getRow(f3))

        // Home moves focus back to first visible item
        f3.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, composed: true, cancelable: true }))
        await el.updateComplete
        expect(getActiveElement(document)).toBe(getRow(f1))

        // ArrowLeft collapses expanded parent
        f1.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, composed: true, cancelable: true }))
        await el.updateComplete
        expect(f1.expanded).toBe(false)
    })

    it('detects dynamically appended lazy-load child tree items via slotchange', async () => {
        const el = await fixture<MDCTreeView>(html`
            <mdc-tree-view selection-mode="single" selection-required .selectedKeys=${['parent']}>
                <mdc-tree-item id="parent" value="parent" label="Parent" expanded></mdc-tree-item>
            </mdc-tree-view>
        `)
        await el.updateComplete

        const parent = el.querySelector<MDCTreeItem>('#parent')!
        expect(parent.hasChildren).toBe(false)

        const child = document.createElement('mdc-tree-item') as MDCTreeItem
        child.value = 'lazy-child'
        child.label = 'Lazy Child'
        parent.appendChild(child)

        await parent.updateComplete
        await el.updateComplete

        expect(parent.hasChildren).toBe(true)
        expect(el.itemCount).toBe(2)
        expect(getRow(child).getAttribute('aria-level')).toBe('2')

        // selection-required prevents clearing single selection
        getRow(parent).dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
        await el.updateComplete
        expect(el.selectedKeys).toEqual(['parent'])
    })
})
