/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { OverlayDismissReasons, type IOverlayDismissalCollaborator } from './overlay-types'

const isWithinComposedBoundary = (target: Node, boundary: EventTarget): boolean => {
    if (boundary === target) {
        return true
    }
    if ('contains' in boundary && typeof (boundary as Node).contains === 'function' && (boundary as Node).contains(target)) {
        return true
    }
    let cursor: Node | null = target
    while (cursor) {
        if (cursor === boundary) {
            return true
        }
        if (cursor.nodeType === 1) {
            const assignedSlot: HTMLSlotElement | null = (cursor as Element).assignedSlot
            if (assignedSlot) {
                cursor = assignedSlot
                continue
            }
        }
        if (cursor.parentNode) {
            cursor = cursor.parentNode
        } else if (cursor.nodeType === 11 && 'host' in cursor) {
            cursor = (cursor as ShadowRoot).host
        } else {
            cursor = null
        }
    }
    return false
}

export interface IOverlayFocusOutControllerOptions {
    /** Returns elements whose subtrees retain focus without dismissing. */
    readonly getBoundaries: () => ReadonlyArray<EventTarget | null | undefined>
    /** Optional gate; defaults to `true`. */
    readonly isEnabled?: () => boolean
    /** Invoked when focus leaves all boundaries. */
    readonly onDismiss: (reason: OverlayDismissReasons) => void
}

export class OverlayFocusOutController implements ReactiveController, IOverlayDismissalCollaborator {
    private readonly host: ReactiveControllerHost & HTMLElement
    private readonly options: IOverlayFocusOutControllerOptions

    private listenerAbort: AbortController | null = null

    public constructor(
        host: ReactiveControllerHost & HTMLElement,
        options: IOverlayFocusOutControllerOptions,
    ) {
        this.host = host
        this.options = options
        host.addController(this)
    }

    public hostDisconnected(): void {
        this.detach()
    }

    public attach(): void {
        if (this.listenerAbort !== null) {
            return
        }
        const controller = new AbortController()
        this.host.addEventListener('focusout', this.handleFocusOut, { signal: controller.signal })
        this.listenerAbort = controller
    }

    public detach(): void {
        this.listenerAbort?.abort()
        this.listenerAbort = null
    }

    public readonly handleFocusOut = (event: FocusEvent): void => {
        if (this.options.isEnabled && !this.options.isEnabled()) {
            return
        }
        const related = event.relatedTarget as Node | null
        if (!related) {
            return
        }
        for (const boundary of this.options.getBoundaries()) {
            if (boundary && isWithinComposedBoundary(related, boundary)) {
                return
            }
        }
        this.options.onDismiss(OverlayDismissReasons.FocusOut)
    }
}
