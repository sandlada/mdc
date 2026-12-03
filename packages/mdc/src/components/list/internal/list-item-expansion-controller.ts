/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { ExpansionController } from '../../../utils/expansion'
import {
    ListItemExpandChangeEvent,
    type IMDCListItem,
    type IMDCListItemExpandChangeDetail,
    type ListItemPosition,
    type ListSelectionMode,
    type ListVariant,
} from '../list.interface'

export const ListItemChildrenChangeEvent = 'mdc-list-item-children-change'

export interface IListItemExpansionHost extends ReactiveControllerHost, HTMLElement {
    expanded: boolean
    disabled: boolean
    variant: ListVariant
    selectionMode: ListSelectionMode
    position: ListItemPosition
    listManaged: boolean
    hasChildren: boolean
    readonly isExpandable: boolean
    readonly isDisabled: boolean
    getCollapseElement: () => HTMLElement | null
    getAssignedChildren: () => IMDCListItem[]
}

/**
 * Coordinates disclosure animation (via {@link ExpansionController}), slotted
 * child `mdc-list-item` tracking, and standalone segmented position syncing
 * for `BaseListItem`.
 */
export class ListItemExpansionController implements ReactiveController {
    private readonly host: IListItemExpansionHost
    private readonly expansionController: ExpansionController
    private cachedChildItems: IMDCListItem[] = []

    public constructor(host: IListItemExpansionHost) {
        this.host = host
        this.expansionController = new ExpansionController(host, {
            getCollapseElement: () => host.getCollapseElement(),
        })
        host.addController(this)
    }

    public hostConnected(): void {
        // Initial slot discovery is driven by @slotchange on the children slot.
    }

    public hostDisconnected(): void {
        // Underlying ExpansionController handles its own disconnect cleanup.
    }

    /** Slotted child `mdc-list-item` elements in the `children` slot. */
    public get childItems(): IMDCListItem[] {
        return this.cachedChildItems
    }

    /** Overrides the cached child items (used by internal unit test hooks). */
    public setChildItems(items: IMDCListItem[]): void {
        this.cachedChildItems = items
    }

    public readonly handleTransitionEnd = (event: TransitionEvent): void => {
        this.expansionController.handleTransitionEnd(event)
    }

    public readonly handleChildrenSlotChange = (): void => {
        this.cachedChildItems = this.host.getAssignedChildren()
        this.host.hasChildren = this.cachedChildItems.length > 0
        if (!this.host.listManaged) {
            this.syncStandaloneChildren()
        }
        this.host.dispatchEvent(new CustomEvent(ListItemChildrenChangeEvent, {
            bubbles: true,
            composed: true,
        }))
    }

    /** Syncs variant, selectionMode, position, and disabled state when not managed by `mdc-list`. */
    public syncStandaloneChildren(): void {
        const children = this.cachedChildItems
        if (this.host.isExpandable && this.host.expanded && children.length > 0) {
            this.host.position = 'first'
            children.forEach((child, index) => {
                child.variant = this.host.variant
                child.selectionMode = this.host.selectionMode
                child.position = index === children.length - 1 ? 'last' : 'middle'
                ;(child as unknown as { listDisabled: boolean }).listDisabled = this.host.isDisabled
            })
        } else if (this.host.isExpandable) {
            this.host.position = 'single'
        }
    }

    /** Toggles expansion and dispatches `list-item-expand-change`. */
    public toggleAndDispatch(): void {
        this.expansionController.requestToggle()
        this.host.dispatchEvent(new CustomEvent<IMDCListItemExpandChangeDetail>(
            ListItemExpandChangeEvent,
            {
                detail: { item: this.host as unknown as IMDCListItem, expanded: this.host.expanded },
                bubbles: true,
                composed: true,
            }
        ))
    }
}
