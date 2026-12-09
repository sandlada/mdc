/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { OverlayDismissReasons, type IOverlayDismissalCollaborator } from './overlay-types'

export interface IOverlayScrollDismissControllerOptions {
    /** Optional gate; defaults to `true`. */
    readonly isEnabled?: () => boolean
    /** Invoked when a captured scroll event triggers dismissal. */
    readonly onDismiss: (reason: OverlayDismissReasons) => void
}

export class OverlayScrollDismissController implements ReactiveController, IOverlayDismissalCollaborator {
    private readonly host: ReactiveControllerHost & HTMLElement
    private readonly options: IOverlayScrollDismissControllerOptions

    private listenerAbort: AbortController | null = null

    public constructor(
        host: ReactiveControllerHost & HTMLElement,
        options: IOverlayScrollDismissControllerOptions,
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
        const target = doc?.defaultView ?? doc ?? (typeof window !== 'undefined' ? window : null)
        if (!target) {
            return
        }
        const controller = new AbortController()
        target.addEventListener('scroll', this.handleScroll, {
            capture: true,
            passive: true,
            signal: controller.signal,
        })
        this.listenerAbort = controller
    }

    public detach(): void {
        this.listenerAbort?.abort()
        this.listenerAbort = null
    }

    public readonly handleScroll = (): void => {
        if (this.options.isEnabled && !this.options.isEnabled()) {
            return
        }
        this.options.onDismiss(OverlayDismissReasons.Scroll)
    }
}
