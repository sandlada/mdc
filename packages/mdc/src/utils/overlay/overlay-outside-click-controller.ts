/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { isOutsideComposedPath } from './overlay-boundary'
import { OverlayDismissReasons, type IOverlayDismissalCollaborator } from './overlay-types'

export interface IOverlayOutsideClickControllerOptions {
    /** Returns elements considered inside the overlay (surface, anchor, open descendants, etc.). */
    readonly getBoundaries: () => ReadonlyArray<EventTarget | null | undefined>
    /** Optional gate; defaults to `true`. */
    readonly isEnabled?: () => boolean
    /** Invoked when a pointerdown occurs outside all boundaries. */
    readonly onDismiss: (reason: OverlayDismissReasons) => void
}

export class OverlayOutsideClickController implements ReactiveController, IOverlayDismissalCollaborator {
    private readonly host: ReactiveControllerHost & HTMLElement
    private readonly options: IOverlayOutsideClickControllerOptions

    private listenerAbort: AbortController | null = null

    public constructor(
        host: ReactiveControllerHost & HTMLElement,
        options: IOverlayOutsideClickControllerOptions,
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
        const doc = this.host.ownerDocument ?? (typeof document !== 'undefined' ? document : null)
        if (!doc) {
            return
        }
        const controller = new AbortController()
        doc.addEventListener('pointerdown', this.handlePointerDown, { capture: true, signal: controller.signal })
        this.listenerAbort = controller
    }

    public detach(): void {
        this.listenerAbort?.abort()
        this.listenerAbort = null
    }

    public readonly handlePointerDown = (event: Event): void => {
        if (this.options.isEnabled && !this.options.isEnabled()) {
            return
        }
        const path = typeof event.composedPath === 'function'
            ? event.composedPath()
            : (event.target ? [event.target] : [])
        if (isOutsideComposedPath(path, this.options.getBoundaries())) {
            this.options.onDismiss(OverlayDismissReasons.OutsideClick)
        }
    }
}
