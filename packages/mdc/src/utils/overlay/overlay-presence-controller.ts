/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { assertValidOverlayPoint } from './internal'
import {
    OverlayDismissReasons,
    OverlayPresencePhases,
    type IOverlayAnimatorCollaborator,
    type IOverlayDismissalCollaborator,
    type IOverlayFocusReturnCollaborator,
    type IOverlayPositioningCollaborator,
    type IOverlayTopLayerCollaborator,
    type IOverlayTreeCollaborator,
} from './overlay-types'

interface IPendingOpen {
    readonly point: { readonly x: number; readonly y: number } | null
    readonly completion: PromiseWithResolvers<void>
}

export interface IOverlayPresenceControllerOptions {
    /** Optional tree collaborator for parent-child nesting and sibling exclusivity. */
    readonly tree?: IOverlayTreeCollaborator
    /** Optional top-layer popover collaborator. */
    readonly topLayer?: IOverlayTopLayerCollaborator
    /** Optional Floating UI positioning collaborator. */
    readonly positioning?: IOverlayPositioningCollaborator
    /** Optional dismissal collaborators attached while open. */
    readonly dismissals?: ReadonlyArray<IOverlayDismissalCollaborator>
    /** Optional focus capture/restore collaborator. */
    readonly focusReturn?: IOverlayFocusReturnCollaborator
    /** Optional enter/exit animator collaborator (WAAPI or CSS). */
    readonly animator?: IOverlayAnimatorCollaborator
    /**
     * When `true`, `onOpenChange(false)` is deferred until after the exit
     * animation completes (for hosts whose CSS hides on `:not([open])`).
     * Defaults to `false` (clears `open` on entering `closing` per Pitfall #13).
     */
    readonly deferOpenChangeOnClose?: boolean
    /**
     * When `true` (default), `show()` / `showAt()` called before `hostConnected()`
     * queues and executes once the host connects.
     */
    readonly queueWhenDisconnected?: boolean
    /** Optional reader for external `host.open` state used by `syncOpenSideEffects()`. */
    readonly isHostOpen?: () => boolean
    /** Invoked whenever logical open state changes. */
    readonly onOpenChange: (open: boolean) => void
    /** Invoked whenever the presence phase transitions. */
    readonly onPhaseChange?: (phase: OverlayPresencePhases) => void
    /** Cancelable hook before opening; return `false` to abort. */
    readonly onBeforeShow?: () => boolean
    /** Hook invoked once placed (after positioning and dismissal attachment, before enter animation). */
    readonly onPlaced?: () => void
    /** Hook after opening completes. */
    readonly onShown?: () => void
    /** Optional hook to cascade-close child overlays before closing self. */
    readonly beforeHideChildren?: (reason: OverlayDismissReasons) => Promise<void> | void
    /** Cancelable hook before closing; return `false` to abort. */
    readonly onBeforeHide?: (reason: OverlayDismissReasons) => boolean
    /** Hook after closing completes. */
    readonly onHidden?: (reason: OverlayDismissReasons) => void
}

export class OverlayPresenceController implements ReactiveController {
    private readonly host: ReactiveControllerHost & HTMLElement
    private readonly options: IOverlayPresenceControllerOptions

    private currentPhase: OverlayPresencePhases = OverlayPresencePhases.Closed
    private isOpen = false
    private hasVirtualPoint = false
    private connected = false
    private generation = 0
    private pendingOpen: IPendingOpen | null = null

    public constructor(
        host: ReactiveControllerHost & HTMLElement,
        options: IOverlayPresenceControllerOptions,
    ) {
        this.host = host
        this.options = options
        this.options.tree?.setCloseHandler?.((reason) => this.closeFromTree(reason))
        host.addController(this)
    }

    public get phase(): OverlayPresencePhases {
        return this.currentPhase
    }

    public get opened(): boolean {
        return this.isOpen
    }

    public get isMounted(): boolean {
        return this.currentPhase !== OverlayPresencePhases.Closed
    }

    public get isPlaced(): boolean {
        return (
            this.currentPhase === OverlayPresencePhases.Placed
            || this.currentPhase === OverlayPresencePhases.Entering
            || this.currentPhase === OverlayPresencePhases.Open
            || this.currentPhase === OverlayPresencePhases.Closing
        )
    }

    public get isEntering(): boolean {
        return this.currentPhase === OverlayPresencePhases.Entering
    }

    public get isClosing(): boolean {
        return this.currentPhase === OverlayPresencePhases.Closing
    }

    public hostConnected(): void {
        this.connected = true
        this.options.tree?.setCloseHandler?.((reason) => this.closeFromTree(reason))
        const pending = this.pendingOpen
        this.pendingOpen = null
        if (pending) {
            void this.open(pending.point).then(pending.completion.resolve, pending.completion.reject)
            return
        }
        if (this.resolveHostOpen()) {
            this.syncOpenSideEffects(false)
        }
    }

    public hostDisconnected(): void {
        this.connected = false
        this.pendingOpen?.completion.resolve()
        this.pendingOpen = null
        ++this.generation
        this.detachDismissals()
        this.options.animator?.stop()
        this.options.topLayer?.hide()
        this.options.positioning?.stop()
        this.options.positioning?.clearVirtualPoint?.()
        this.options.focusReturn?.clear?.()
        this.hasVirtualPoint = false
        this.isOpen = false
        this.currentPhase = OverlayPresencePhases.Closed
    }

    public async show(): Promise<void> {
        await this.open(null)
    }

    public async showAt(x: number, y: number): Promise<void> {
        const point = assertValidOverlayPoint(x, y)
        await this.open(point)
    }

    public async hide(reason: OverlayDismissReasons = OverlayDismissReasons.Programmatic): Promise<void> {
        this.pendingOpen?.completion.resolve()
        this.pendingOpen = null
        if (
            this.currentPhase === OverlayPresencePhases.Closed
            || this.currentPhase === OverlayPresencePhases.Closing
        ) {
            return
        }
        if (this.options.onBeforeHide?.(reason) === false) {
            return
        }

        const generation = ++this.generation
        this.options.animator?.stop()
        this.detachDismissals()

        await this.options.beforeHideChildren?.(reason)
        if (generation !== this.generation) {
            return
        }
        if (this.options.tree) {
            await this.options.tree.markClosed(reason)
            if (generation !== this.generation) {
                return
            }
        }

        this.setPhase(OverlayPresencePhases.Closing)
        if (!this.options.deferOpenChangeOnClose && this.isOpen) {
            this.isOpen = false
            this.options.onOpenChange(false)
            if (generation !== this.generation) {
                return
            }
        }

        if (this.shouldAnimate('close')) {
            if (this.host.isConnected) {
                await this.host.updateComplete
                if (generation !== this.generation) {
                    return
                }
            }
            await this.options.animator!.animate('close', { generation })
            if (generation !== this.generation) {
                return
            }
        } else if (this.host.isConnected && !this.options.deferOpenChangeOnClose) {
            await this.host.updateComplete
            if (generation !== this.generation) {
                return
            }
        }

        this.options.topLayer?.hide()
        this.options.positioning?.stop()
        this.options.positioning?.clearVirtualPoint?.()
        this.hasVirtualPoint = false

        if (this.options.deferOpenChangeOnClose && this.isOpen) {
            this.isOpen = false
            this.options.onOpenChange(false)
            if (generation !== this.generation) {
                return
            }
            if (this.host.isConnected) {
                await this.host.updateComplete
                if (generation !== this.generation) {
                    return
                }
            }
        }

        this.setPhase(OverlayPresencePhases.Closed)
        this.options.focusReturn?.restore(reason)
        if (generation === this.generation) {
            this.options.onHidden?.(reason)
        }
    }

    public async toggle(): Promise<void> {
        if (this.isOpen && this.currentPhase !== OverlayPresencePhases.Closing) {
            await this.hide(OverlayDismissReasons.AnchorClick)
        } else {
            await this.show()
        }
    }

    public async updatePosition(): Promise<void> {
        if (
            !this.isOpen
            || this.currentPhase === OverlayPresencePhases.Closed
            || this.currentPhase === OverlayPresencePhases.Closing
        ) {
            return
        }
        await this.options.positioning?.update()
    }

    public syncOpenSideEffects(restart: boolean): void {
        const hostOpen = this.resolveHostOpen()
        const tree = this.options.tree
        if (tree && tree.isRegisteredOpen) {
            if (hostOpen && !tree.isRegisteredOpen()) {
                void tree.markOpen()
            } else if (!hostOpen && tree.isRegisteredOpen()) {
                void tree.markClosed(OverlayDismissReasons.Programmatic)
            }
        }

        if (!hostOpen) {
            void this.options.beforeHideChildren?.(OverlayDismissReasons.Programmatic)
            this.detachDismissals()
            if (this.currentPhase !== OverlayPresencePhases.Closing) {
                ++this.generation
                this.options.animator?.stop()
                this.options.topLayer?.hide()
                this.options.positioning?.stop()
                this.options.positioning?.clearVirtualPoint?.()
                this.hasVirtualPoint = false
                this.isOpen = false
                if (this.currentPhase !== OverlayPresencePhases.Closed) {
                    this.setPhase(OverlayPresencePhases.Closed)
                }
            }
            return
        }

        if (
            this.currentPhase === OverlayPresencePhases.Mounting
            || this.currentPhase === OverlayPresencePhases.Placed
            || this.currentPhase === OverlayPresencePhases.Entering
        ) {
            if (restart) {
                this.options.positioning?.start()
                void this.options.positioning?.update()
            }
            return
        }

        if (this.currentPhase === OverlayPresencePhases.Closed) {
            this.isOpen = true
            this.setPhase(OverlayPresencePhases.Open)
        }

        if (restart || !this.options.positioning?.isTracking?.()) {
            this.options.topLayer?.show()
            this.options.positioning?.start()
            void this.options.positioning?.update()
        }
        this.attachDismissals()
    }

    private async open(point: { readonly x: number; readonly y: number } | null): Promise<void> {
        const queueBeforeConnect = this.options.queueWhenDisconnected !== false
        if (queueBeforeConnect && !this.connected) {
            if (!this.host.ownerDocument) {
                return
            }
            if (this.pendingOpen && !point && !this.pendingOpen.point) {
                return this.pendingOpen.completion.promise
            }
            this.pendingOpen?.completion.resolve()
            const completion = Promise.withResolvers<void>()
            this.pendingOpen = { point, completion }
            return completion.promise
        }

        if (
            !point
            && (this.currentPhase === OverlayPresencePhases.Mounting
                || this.currentPhase === OverlayPresencePhases.Placed
                || this.currentPhase === OverlayPresencePhases.Entering
                || (this.currentPhase === OverlayPresencePhases.Open && !this.hasVirtualPoint))
        ) {
            return
        }

        if (!this.isOpen && this.options.onBeforeShow?.() === false) {
            return
        }

        const generation = ++this.generation
        this.options.animator?.stop()
        if (this.currentPhase !== OverlayPresencePhases.Closed) {
            this.detachDismissals()
        }
        this.setPhase(OverlayPresencePhases.Mounting)

        if (point) {
            this.options.positioning?.setVirtualPoint?.(point.x, point.y)
            this.hasVirtualPoint = true
        } else {
            this.options.positioning?.clearVirtualPoint?.()
            this.hasVirtualPoint = false
        }

        if (!this.isOpen) {
            this.options.focusReturn?.capture()
            this.isOpen = true
            this.options.onOpenChange(true)
            if (generation !== this.generation) {
                return
            }
        }

        if (this.options.tree) {
            await this.options.tree.markOpen()
            if (generation !== this.generation) {
                return
            }
        }

        if (this.host.isConnected) {
            await this.host.updateComplete
            if (generation !== this.generation) {
                return
            }
        }

        this.options.topLayer?.show()
        this.options.positioning?.start()
        if (this.options.positioning) {
            await this.options.positioning.update()
            if (generation !== this.generation) {
                return
            }
        }

        this.setPhase(OverlayPresencePhases.Placed)
        this.attachDismissals()
        this.options.onPlaced?.()
        if (generation !== this.generation) {
            return
        }

        if (this.shouldAnimate('open')) {
            this.setPhase(OverlayPresencePhases.Entering)
            if (this.host.isConnected) {
                await this.host.updateComplete
                if (generation !== this.generation) {
                    return
                }
            }
            await this.options.animator!.animate('open', { generation })
            if (generation !== this.generation) {
                return
            }
        }

        this.setPhase(OverlayPresencePhases.Open)
        this.options.onShown?.()
    }

    private async closeFromTree(reason: OverlayDismissReasons): Promise<void> {
        if (this.currentPhase === OverlayPresencePhases.Closed) {
            return
        }
        const generation = ++this.generation
        this.detachDismissals()
        this.options.animator?.stop()
        await this.options.beforeHideChildren?.(reason)
        if (generation !== this.generation) {
            return
        }
        this.options.topLayer?.hide()
        this.options.positioning?.stop()
        this.options.positioning?.clearVirtualPoint?.()
        this.options.focusReturn?.clear?.()
        this.hasVirtualPoint = false
        if (this.isOpen) {
            this.isOpen = false
            this.options.onOpenChange(false)
            if (generation !== this.generation) {
                return
            }
            if (this.host.isConnected) {
                await this.host.updateComplete
                if (generation !== this.generation) {
                    return
                }
            }
        }
        this.setPhase(OverlayPresencePhases.Closed)
        this.options.onHidden?.(reason)
    }

    private shouldAnimate(mode: 'open' | 'close'): boolean {
        const animator = this.options.animator
        if (!animator) {
            return false
        }
        return animator.shouldAnimate ? animator.shouldAnimate(mode) : true
    }

    private attachDismissals(): void {
        if (!this.options.dismissals) {
            return
        }
        for (const dismissal of this.options.dismissals) {
            dismissal.attach()
        }
    }

    private detachDismissals(): void {
        if (!this.options.dismissals) {
            return
        }
        for (const dismissal of this.options.dismissals) {
            dismissal.detach()
        }
    }

    private setPhase(phase: OverlayPresencePhases): void {
        if (this.currentPhase === phase) {
            return
        }
        this.currentPhase = phase
        this.options.onPhaseChange?.(phase)
    }

    private resolveHostOpen(): boolean {
        if (this.options.isHostOpen) {
            return this.options.isHostOpen()
        }
        if ('open' in this.host) {
            return Boolean((this.host as { open?: boolean }).open)
        }
        return this.isOpen
    }
}
