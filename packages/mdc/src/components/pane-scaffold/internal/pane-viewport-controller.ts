/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { isServer, type ReactiveController, type ReactiveControllerHost } from 'lit'
import {
    AdaptiveBreakpointSource,
    calculateWindowAdaptiveInfo,
    readViewportAdaptiveInfo,
    type IWindowAdaptiveInfo,
    type IWindowSizeClass,
} from '../../../utils/adaptive'
import type { IPaneScaffoldDirective } from '../pane-scaffold.interface'
import { resolveDirective } from './pane-state'

/** Host contract for {@link PaneViewportController}. */
export interface IPaneViewportHost extends ReactiveControllerHost, HTMLElement {
    readonly breakpointSource: AdaptiveBreakpointSource
    readonly twoPanesOnMediumWidth: boolean
    readonly layoutDirective?: IPaneScaffoldDirective
    onMeasureChange(): void
    onReducedMotionChange(matches: boolean): void
}

/**
 * Tracks container/viewport dimensions, adaptive window size classes,
 * and `prefers-reduced-motion` media query changes for a pane scaffold.
 */
export class PaneViewportController implements ReactiveController {
    public width = 0
    public height = 0
    public viewportWidth = 0
    public viewportHeight = 0

    private readonly host: IPaneViewportHost
    private viewportObserved = false
    private observer?: ResizeObserver
    private reducedMotion?: MediaQueryList

    public constructor(host: IPaneViewportHost) {
        this.host = host
        host.addController(this)
    }

    /** Whether the user currently prefers reduced motion. */
    public get reducedMotionMatches(): boolean {
        return Boolean(this.reducedMotion?.matches)
    }

    /** Current adaptive window info derived from container or viewport bounds. */
    public get adaptiveInfo(): IWindowAdaptiveInfo {
        if (this.host.breakpointSource === AdaptiveBreakpointSource.Viewport) {
            const view = this.host.ownerDocument?.defaultView ?? undefined
            if (view) return readViewportAdaptiveInfo(view)
            return calculateWindowAdaptiveInfo({ width: this.viewportWidth, height: this.viewportHeight })
        }
        return calculateWindowAdaptiveInfo({ width: this.width, height: this.height })
    }

    /** Current window size class derived from {@link adaptiveInfo}. */
    public get windowSizeClass(): IWindowSizeClass {
        return this.adaptiveInfo.windowSizeClass
    }

    /** Options forwarded to {@link resolveDirective}. */
    public get directiveOptions() {
        if (this.host.breakpointSource === AdaptiveBreakpointSource.Viewport) {
            const view = this.host.ownerDocument?.defaultView
            const breakpointWidth = view && Number.isFinite(view.innerWidth) && view.innerWidth >= 0
                ? view.innerWidth : this.viewportWidth
            const breakpointHeight = view && Number.isFinite(view.innerHeight) && view.innerHeight >= 0
                ? view.innerHeight : this.viewportHeight
            return {
                twoPanesOnMediumWidth: this.host.twoPanesOnMediumWidth,
                breakpointWidth,
                breakpointHeight,
            }
        }
        return { twoPanesOnMediumWidth: this.host.twoPanesOnMediumWidth }
    }

    /** Resolves the effective layout directive for the current viewport/container dimensions. */
    public effectiveDirective(directive = this.host.layoutDirective) {
        return resolveDirective(this.width, this.height, this.directiveOptions)(directive)
    }

    public hostConnected(): void {
        if (isServer) return
        this.reducedMotion = this.host.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)')
        this.reducedMotion?.addEventListener('change', this.onMotionPreferenceChange)
        this.observer = new ResizeObserver(entries => {
            const { inlineSize: width, blockSize: height } = entries[0].contentBoxSize[0]
            if (width === this.width && height === this.height) return
            this.width = width
            this.height = height
            this.host.onMeasureChange()
            this.host.requestUpdate()
        })
        this.observer.observe(this.host)
        this.syncViewportObserver()
        this.host.requestUpdate()
    }

    public hostDisconnected(): void {
        this.observer?.disconnect()
        this.observer = undefined
        this.disconnectViewportObserver()
        this.reducedMotion?.removeEventListener('change', this.onMotionPreferenceChange)
        this.reducedMotion = undefined
    }

    /** Synchronizes the window resize listener with `breakpointSource`. */
    public syncViewportObserver(): void {
        if (isServer) return
        if (this.host.breakpointSource !== AdaptiveBreakpointSource.Viewport) {
            this.disconnectViewportObserver()
            return
        }
        const view = this.host.ownerDocument?.defaultView
        if (!view) return
        this.viewportWidth = Number.isFinite(view.innerWidth) && view.innerWidth >= 0 ? view.innerWidth : 0
        this.viewportHeight = Number.isFinite(view.innerHeight) && view.innerHeight >= 0 ? view.innerHeight : 0
        if (!this.viewportObserved) {
            view.addEventListener('resize', this.onViewportResize)
            this.viewportObserved = true
        }
    }

    private disconnectViewportObserver(): void {
        if (!this.viewportObserved) return
        this.host.ownerDocument?.defaultView?.removeEventListener('resize', this.onViewportResize)
        this.viewportObserved = false
    }

    private readonly onViewportResize = (): void => {
        const view = this.host.ownerDocument?.defaultView
        if (!view) return
        const width = Number.isFinite(view.innerWidth) && view.innerWidth >= 0 ? view.innerWidth : 0
        const height = Number.isFinite(view.innerHeight) && view.innerHeight >= 0 ? view.innerHeight : 0
        if (width === this.viewportWidth && height === this.viewportHeight) return
        this.viewportWidth = width
        this.viewportHeight = height
        this.host.onMeasureChange()
        this.host.requestUpdate()
    }

    private readonly onMotionPreferenceChange = (): void => {
        this.host.onReducedMotionChange(this.reducedMotionMatches)
        this.host.requestUpdate()
    }
}
