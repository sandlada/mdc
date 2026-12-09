/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import type { IOverlayAnimatorCollaborator } from './overlay-types'

const checkReducedMotion = (target: Element | null | undefined): boolean => {
    const view = target?.ownerDocument?.defaultView ?? (typeof window !== 'undefined' ? window : null)
    return typeof view?.matchMedia === 'function' && view.matchMedia('(prefers-reduced-motion: reduce)').matches
}

type Resolvable<T> = T | (() => T)

const resolveOption = <T>(value: Resolvable<T> | undefined, fallback: T): T => {
    if (value === undefined) {
        return fallback
    }
    return typeof value === 'function' ? (value as () => T)() : value
}

export interface IOverlayCssAnimationControllerOptions {
    /** Returns the surface element whose subtree CSS animations/transitions are awaited. */
    readonly getSurfaceElement: () => HTMLElement | null | undefined
    /** Skips waiting when `true`. */
    readonly quick?: Resolvable<boolean>
    /** Optional reduced-motion override. Defaults to `isReducedMotion(surface ?? host)`. */
    readonly isReducedMotion?: () => boolean
    /** Optional safety timeout in ms for `animate(mode)` race. */
    readonly getTimeoutMs?: (mode: 'open' | 'close') => number | undefined
}

export class OverlayCssAnimationController implements ReactiveController, IOverlayAnimatorCollaborator {
    private readonly host: ReactiveControllerHost & HTMLElement
    private readonly options: IOverlayCssAnimationControllerOptions

    private pendingResolve: (() => void) | null = null
    private pendingTimer: ReturnType<typeof setTimeout> | null = null
    private activeRunId = 0

    public constructor(
        host: ReactiveControllerHost & HTMLElement,
        options: IOverlayCssAnimationControllerOptions,
    ) {
        this.host = host
        this.options = options
        host.addController(this)
    }

    public hostDisconnected(): void {
        this.stop()
    }

    public shouldAnimate(): boolean {
        if (resolveOption(this.options.quick, false)) {
            return false
        }
        const surface = this.options.getSurfaceElement()
        const reduced = this.options.isReducedMotion
            ? this.options.isReducedMotion()
            : checkReducedMotion(surface ?? this.host)
        return !reduced
    }

    public notifyAnimationEnd(): void {
        if (this.pendingTimer !== null) {
            clearTimeout(this.pendingTimer)
            this.pendingTimer = null
        }
        if (this.pendingResolve !== null) {
            const resolve = this.pendingResolve
            this.pendingResolve = null
            resolve()
        }
    }

    public stop(): void {
        ++this.activeRunId
        this.notifyAnimationEnd()
    }

    public async animate(mode: 'open' | 'close'): Promise<void> {
        if (!this.shouldAnimate()) {
            return
        }
        const surface = this.options.getSurfaceElement()
        if (!surface) {
            return
        }

        this.stop()
        const runId = ++this.activeRunId

        // Flush style/layout so newly started CSS transitions/animations are observable.
        void surface.offsetWidth
        const animations = surface.getAnimations?.({ subtree: true }) ?? []
        if (animations.length === 0) {
            return
        }

        const animationsFinished = Promise.all(
            animations.map((animation) => animation.finished.catch(() => undefined)),
        )
        const timeoutMs = this.options.getTimeoutMs?.(mode)

        const earlyOrTimeout = new Promise<void>((resolve) => {
            this.pendingResolve = resolve
            if (timeoutMs !== undefined && Number.isFinite(timeoutMs) && timeoutMs > 0) {
                this.pendingTimer = setTimeout(() => {
                    this.pendingTimer = null
                    this.pendingResolve = null
                    resolve()
                }, timeoutMs)
            }
        })

        await Promise.race([animationsFinished, earlyOrTimeout])
        if (runId === this.activeRunId) {
            this.notifyAnimationEnd()
        }
    }
}
