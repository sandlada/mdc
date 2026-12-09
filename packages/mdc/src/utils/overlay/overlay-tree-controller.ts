/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { findNearestAncestorOverlayId, OverlayIdAttribute } from './overlay-boundary'
import { getOverlayTree, type OverlayTreeManager } from './overlay-tree'
import { OverlayDismissReasons, type IOverlayTreeCollaborator } from './overlay-types'

let NextOverlayUid = 0

export interface IOverlayTreeControllerOptions {
    /** Optional explicit node ID; auto-generated when omitted. */
    readonly id?: string
    /** Optional OverlayTree instance; defaults to the host document's tree. */
    readonly tree?: OverlayTreeManager
    /** Optional sibling exclusion group name (e.g. `'mdc-context-menu'`). */
    readonly exclusiveGroup?: string
    /** Optional explicit parent overlay ID; auto-discovered from DOM ancestry when omitted. */
    readonly getParentOverlayId?: () => string | null | undefined
    /** Optional surface getter used to track open descendant boundaries. */
    readonly getSurfaceElement?: () => HTMLElement | null | undefined
    /** Optional callback invoked when the tree requests closing this node. */
    readonly onClose?: (reason: OverlayDismissReasons) => Promise<void> | void
}

export class OverlayTreeController implements ReactiveController, IOverlayTreeCollaborator {
    public readonly overlayId: string

    private readonly host: ReactiveControllerHost & HTMLElement
    private readonly options: IOverlayTreeControllerOptions

    private tree: OverlayTreeManager | null = null
    private closeHandler: ((reason: OverlayDismissReasons) => Promise<void> | void) | null = null

    public constructor(
        host: ReactiveControllerHost & HTMLElement,
        options: IOverlayTreeControllerOptions = {},
    ) {
        this.host = host
        this.options = options
        this.overlayId = options.id ?? `mdc-overlay-${++NextOverlayUid}`
        host.addController(this)
    }

    public get manager(): OverlayTreeManager | null {
        return this.tree
    }

    public hostConnected(): void {
        const doc = this.host.ownerDocument
        if (!doc) {
            return
        }
        const tree = this.options.tree ?? getOverlayTree(doc)
        this.host.setAttribute?.(OverlayIdAttribute, this.overlayId)
        tree.register(this.overlayId, {
            parentId: this.resolveParentOverlayId(),
            group: this.options.exclusiveGroup ?? null,
            getSurface: () => this.options.getSurfaceElement?.(),
            onClose: async (reason) => {
                const dismissReason = reason as OverlayDismissReasons
                await this.options.onClose?.(dismissReason)
                await this.closeHandler?.(dismissReason)
            },
        })
        this.tree = tree
    }

    public hostDisconnected(): void {
        this.tree?.unregister(this.overlayId)
        this.tree = null
    }

    public setCloseHandler(handler: (reason: OverlayDismissReasons) => Promise<void> | void): void {
        this.closeHandler = handler
    }

    public async markOpen(): Promise<void> {
        if (!this.tree) {
            return
        }
        this.tree.setParent(this.overlayId, this.resolveParentOverlayId())
        const surface = this.options.getSurfaceElement?.()
        surface?.setAttribute?.(OverlayIdAttribute, this.overlayId)
        await this.tree.markOpen(this.overlayId)
    }

    public async markClosed(reason: OverlayDismissReasons = OverlayDismissReasons.Programmatic): Promise<void> {
        if (!this.tree) {
            return
        }
        await this.tree.markClosed(this.overlayId, reason)
    }

    public isRegisteredOpen(): boolean {
        return this.tree?.snapshot.get(this.overlayId)?.open === true
    }

    public isDeepestLeaf(): boolean {
        return this.tree?.getDeepestActiveLeafId() === this.overlayId
    }

    public getOpenDescendantSurfaces(): HTMLElement[] {
        return this.tree?.getOpenDescendantSurfaces(this.overlayId) ?? []
    }

    private resolveParentOverlayId(): string | null {
        const explicit = this.options.getParentOverlayId?.()
        return explicit === undefined ? findNearestAncestorOverlayId(this.host, this.overlayId) : explicit
    }
}
