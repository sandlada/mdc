/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { OverlayDismissReasons, type IOverlayDismissalCollaborator } from './overlay-types'

export interface IOverlayEscapeControllerOptions {
    /** Optional predicate to gate dismissal (e.g. deepest-leaf check). Defaults to `true`. */
    readonly canDismiss?: (event: KeyboardEvent) => boolean
    /** Whether to call `event.preventDefault()` before dismissing. Defaults to `false`. */
    readonly preventDefault?: boolean
    /** Whether to call `event.stopImmediatePropagation()` before dismissing. Defaults to `false`. */
    readonly stopImmediatePropagation?: boolean
    /** Invoked when Escape triggers dismissal. */
    readonly onDismiss: (reason: OverlayDismissReasons) => void
}

export class OverlayEscapeController implements ReactiveController, IOverlayDismissalCollaborator {
    private readonly host: ReactiveControllerHost & HTMLElement
    private readonly options: IOverlayEscapeControllerOptions

    private listenerAbort: AbortController | null = null

    public constructor(
        host: ReactiveControllerHost & HTMLElement,
        options: IOverlayEscapeControllerOptions,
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
        doc.addEventListener('keydown', this.handleKeyDown, { capture: true, signal: controller.signal })
        this.listenerAbort = controller
    }

    public detach(): void {
        this.listenerAbort?.abort()
        this.listenerAbort = null
    }

    public readonly handleKeyDown = (event: KeyboardEvent): void => {
        if (event.key !== 'Escape') {
            return
        }
        if (this.options.canDismiss && !this.options.canDismiss(event)) {
            return
        }
        if (this.options.preventDefault) {
            event.preventDefault()
        }
        if (this.options.stopImmediatePropagation) {
            event.stopImmediatePropagation()
        }
        this.options.onDismiss(OverlayDismissReasons.Escape)
    }
}
