/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { OverlayDismissReasons, type IOverlayFocusReturnCollaborator } from './overlay-types'

const getFocusedElementDeep = (doc: Document): HTMLElement | null => {
    let active: Element | null = doc.activeElement
    while (active?.shadowRoot?.activeElement) {
        active = active.shadowRoot.activeElement
    }
    return active && 'focus' in active ? (active as HTMLElement) : null
}

export interface IOverlayFocusReturnControllerOptions {
    /** Predicate deciding whether focus should be restored for the given dismiss reason. Defaults to `Escape` and `Programmatic`. */
    readonly shouldRestore?: (reason: OverlayDismissReasons) => boolean
    /** Optional anchor element preferred over the captured `activeElement` on restore. */
    readonly preferAnchor?: () => HTMLElement | null | undefined
}

export class OverlayFocusReturnController implements ReactiveController, IOverlayFocusReturnCollaborator {
    private readonly host: ReactiveControllerHost & HTMLElement
    private readonly options: IOverlayFocusReturnControllerOptions

    private capturedElement: HTMLElement | null = null

    public constructor(
        host: ReactiveControllerHost & HTMLElement,
        options: IOverlayFocusReturnControllerOptions = {},
    ) {
        this.host = host
        this.options = options
        host.addController(this)
    }

    public hostDisconnected(): void {
        this.clear()
    }

    public capture(): void {
        const doc = this.host.ownerDocument
        this.capturedElement = doc ? getFocusedElementDeep(doc) : null
    }

    public clear(): void {
        this.capturedElement = null
    }

    public restore(reason: OverlayDismissReasons = OverlayDismissReasons.Programmatic): void {
        const captured = this.capturedElement
        this.capturedElement = null

        const allowed = this.options.shouldRestore
            ? this.options.shouldRestore(reason)
            : (reason === OverlayDismissReasons.Escape || reason === OverlayDismissReasons.Programmatic)
        if (!allowed) {
            return
        }

        const anchor = this.resolveTarget(this.options.preferAnchor?.() ?? null)
        const target = anchor ?? this.resolveTarget(captured)
        target?.focus?.()
    }

    private resolveTarget(candidate: HTMLElement | null): HTMLElement | null {
        if (!candidate) {
            return null
        }
        if (typeof Node !== 'undefined' && candidate instanceof Node) {
            if (!candidate.isConnected || candidate.ownerDocument !== this.host.ownerDocument) {
                return null
            }
        }
        return candidate
    }
}
