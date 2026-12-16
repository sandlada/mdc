/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Shape } from '@sandlada/mdk'
import { describe, expect, it } from 'vitest'
import { Color } from '../../utils/color'
import { MDCList } from './list'
import { MDCListItem } from './list-item'
import { ListDefinition, ListItemDefinition } from './list.definition'

describe('ListDefinition & ListItemDefinition', () => {
    it('defines MD3 Expressive list and list-item tokens', () => {
        expect(ListDefinition['enabled-segmented-gap']).toBe('2px')
        expect(ListDefinition['enabled-standard-gap']).toBe('0px')

        expect(ListItemDefinition['one-line-container-height']).toBe('56px')
        expect(ListItemDefinition['two-line-container-height']).toBe('72px')
        expect(ListItemDefinition['three-line-container-height']).toBe('88px')

        expect(ListItemDefinition['enabled-container-padding-block-start']).toBe('10px')
        expect(ListItemDefinition['enabled-container-padding-block-end']).toBe('10px')
        expect(ListItemDefinition['enabled-container-padding-inline-start']).toBe('16px')
        expect(ListItemDefinition['enabled-container-padding-inline-end']).toBe('16px')
        expect(ListItemDefinition['enabled-between-space']).toBe('12px')

        expect(ListItemDefinition['enabled-segmented-first-container-shape-start-start']).toBe(Shape.Large)
        expect(ListItemDefinition['enabled-segmented-first-container-shape-end-start']).toBe(Shape.ExtraSmall)
        expect(ListItemDefinition['enabled-segmented-middle-container-shape-start-start']).toBe(Shape.ExtraSmall)
        expect(ListItemDefinition['enabled-segmented-last-container-shape-end-end']).toBe(Shape.Large)
        expect(ListItemDefinition['hovered-container-shape-start-start']).toBe(Shape.Medium)
        expect(ListItemDefinition['focused-container-shape-start-start']).toBe(Shape.Large)
        expect(ListItemDefinition['pressed-container-shape-start-start']).toBe(Shape.Large)
        expect(ListItemDefinition['enabled-selected-container-shape-start-start']).toBe(Shape.Large)

        expect(ListItemDefinition['enabled-overline-color']).toBe(Color.OnSurfaceVariant)
        expect(ListItemDefinition['enabled-segmented-container-color']).toBe(Color.Surface)
        expect(ListItemDefinition['enabled-container-color-selected']).toBe(Color.SecondaryContainer)

        expect(ListItemDefinition['expand-indicator-width']).toBe('32px')
        expect(ListItemDefinition['expand-indicator-height']).toBe('40px')
        expect(ListItemDefinition['enabled-expand-indicator-container-color-expanded']).toBe(Color.SurfaceContainer)

        expect(ListItemDefinition['enabled-swiped-container-color']).toBe(Color.SurfaceContainer)
        expect(ListItemDefinition['enabled-swiped-container-shape-start-start']).toBe(Shape.Large)
        expect(ListItemDefinition['enabled-swipe-gap']).toBe('4px')
        expect(ListItemDefinition['enabled-swipe-actions-gap']).toBe('4px')
        expect(ListItemDefinition['enabled-swipe-primary-action-container-color']).toBe(Color.Primary)
    })
})

describe('MDCList & MDCListItem defaults', () => {
    it('instantiates with MD3 defaults', () => {
        const list = new MDCList()
        expect(list.items).toEqual([])
        expect(list.selectedItems).toEqual([])
        expect(list.selectedIndexes).toEqual([])
        expect(list.variant).toBe('standard')
        expect(list.selectionMode).toBe('none')
        expect(list.selectionRequired).toBe(false)
        expect(list.disabled).toBe(false)

        const item = new MDCListItem()
        expect(item.type).toBe('text')
        expect(item.disabled).toBe(false)
        expect(item.softDisabled).toBe(false)
        expect(item.href).toBe('')
        expect(item.target).toBe('')
        expect(item.selected).toBe(false)
        expect(item.variant).toBe('standard')
        expect(item.position).toBe('single')
        expect(item.expandable).toBe(false)
        expect(item.expanded).toBe(false)
        expect(item.swipeState).toBe('closed')
        expect(item.swipePrimaryMode).toBe('none')
        expect(item.swipeDisabled).toBe(false)
        expect(item.listTabIndex).toBe(0)
        expect(item.isInteractive).toBe(false)
        expect(item.isDisabled).toBe(false)
        expect(item.isDisabledOrSoftDisabled).toBe(false)
        expect(item.isExpandable).toBe(false)
        expect(item.hasSwipeActions).toBe(false)
        expect(item.childItems).toEqual([])
    })

    it('guards openSwipe when no actions are present or item is disabled', () => {
        const item = new MDCListItem()
        item.openSwipe('end')
        expect(item.swipeState).toBe('closed')

        item.swipeDisabled = true
        item.openSwipe('start')
        expect(item.swipeState).toBe('closed')

        item.swipeDisabled = false
        item.disabled = true
        item.openSwipe('end')
        expect(item.swipeState).toBe('closed')
    })
})
