/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { NavigationRailScrollBehavior } from '../navigation-rail.interface'

export interface IRailScrollOptions {
    getScroller: () => HTMLElement | null
    getTopAnchor: () => HTMLElement | null
    getBottomAnchor: () => HTMLElement | null
    getScrollBehavior: () => NavigationRailScrollBehavior
    getScrollTarget: () => HTMLElement | Window | string | null
    onScrollEdgeChange: (edge: 'top' | 'bottom', isAtEdge: boolean) => void
    onRailHiddenChange: (hidden: boolean) => void
}

/**
 * Manages the navigation rail's two scroll integrations:
 * 1. Observing `.top.anchor` and `.bottom.anchor` inside `.scroller` to toggle
 *    scroll-edge dividers.
 * 2. Listening to an external `scrollTarget` when `scrollBehavior === 'exit-always'`
 *    to hide/reveal the docked rail on scroll direction changes.
 */
export class RailScrollController implements ReactiveController {
    private readonly host: ReactiveControllerHost & HTMLElement
    private readonly options: IRailScrollOptions
    private intersectionObserver?: IntersectionObserver
    private currentScrollElement: HTMLElement | Window | null = null
    private boundScrollHandler: (() => void) | null = null
    private lastScrollTop: number = 0
    private observedScrollBehavior?: NavigationRailScrollBehavior
    private observedScrollTarget?: HTMLElement | Window | string | null

    constructor(host: ReactiveControllerHost & HTMLElement, options: IRailScrollOptions) {
        this.host = host
        this.options = options
        host.addController(this)
    }

    public hostConnected(): void {
        if (typeof document !== 'undefined') {
            this.setupScrollTarget()
        }
        this.observedScrollBehavior = this.options.getScrollBehavior()
        this.observedScrollTarget = this.options.getScrollTarget()

        // Rebuilt on every connection: the observer is torn down in
        // `hostDisconnected()`, so a reconnected rail must rebind it.
        void this.host.updateComplete.then(() => {
            if (!this.host.isConnected) return
            this.setUpScrollObserver()
        })
    }

    public hostUpdated(): void {
        const currentBehavior = this.options.getScrollBehavior()
        const currentTarget = this.options.getScrollTarget()
        const behaviorChanged = currentBehavior !== this.observedScrollBehavior
        const targetChanged = currentTarget !== this.observedScrollTarget
        if (typeof document !== 'undefined' && (behaviorChanged || targetChanged)) {
            this.observedScrollBehavior = currentBehavior
            this.observedScrollTarget = currentTarget
            this.cleanupScrollTarget()
            this.setupScrollTarget()
        }
    }

    public hostDisconnected(): void {
        this.cleanupScrollTarget()
        this.intersectionObserver?.disconnect()
        this.intersectionObserver = undefined
    }

    private setUpScrollObserver(): void {
        this.intersectionObserver?.disconnect()
        this.intersectionObserver = undefined
        const scroller = this.options.getScroller()
        const topAnchor = this.options.getTopAnchor()
        const bottomAnchor = this.options.getBottomAnchor()
        if (scroller && topAnchor && bottomAnchor) {
            this.intersectionObserver = new IntersectionObserver(
                (entries) => {
                    for (const entry of entries) {
                        this.handleAnchorIntersection(entry)
                    }
                },
                { root: scroller },
            )
            this.intersectionObserver.observe(topAnchor)
            this.intersectionObserver.observe(bottomAnchor)
        }
    }

    private handleAnchorIntersection(entry: IntersectionObserverEntry): void {
        const { target, isIntersecting } = entry
        if (target === this.options.getTopAnchor()) {
            this.options.onScrollEdgeChange('top', isIntersecting)
        }
        if (target === this.options.getBottomAnchor()) {
            this.options.onScrollEdgeChange('bottom', isIntersecting)
        }
    }

    private setupScrollTarget(): void {
        if (this.options.getScrollBehavior() !== NavigationRailScrollBehavior.ExitAlways) return

        const target = this.resolveScrollTarget()
        if (!target) return

        this.currentScrollElement = target
        this.lastScrollTop = this.readScrollTop(target)

        this.boundScrollHandler = () => {
            const scrollTop = this.readScrollTop(target)
            const delta = scrollTop - this.lastScrollTop
            if (scrollTop <= 0) {
                this.options.onRailHiddenChange(false)
            } else if (delta > 4) {
                this.options.onRailHiddenChange(true)
            } else if (delta < -4) {
                this.options.onRailHiddenChange(false)
            }
            this.lastScrollTop = scrollTop
        }

        target.addEventListener('scroll', this.boundScrollHandler, { passive: true })
    }

    private resolveScrollTarget(): HTMLElement | Window | null {
        const raw = this.options.getScrollTarget()
        if (typeof raw === 'string') {
            if (raw === 'window') {
                return typeof window !== 'undefined' ? window : null
            }
            if (raw.length > 0) {
                const root = typeof this.host.getRootNode === 'function'
                    ? (this.host.getRootNode() as Document | ShadowRoot)
                    : null
                return root?.querySelector?.(raw) ??
                    (typeof document !== 'undefined' ? document.querySelector(raw) : null)
            }
            return null
        }

        if (
            (typeof HTMLElement !== 'undefined' && raw instanceof HTMLElement) ||
            (typeof window !== 'undefined' && raw === window) ||
            (raw !== null && typeof raw === 'object' && 'addEventListener' in raw)
        ) {
            return raw as HTMLElement | Window
        }

        return null
    }

    private cleanupScrollTarget(): void {
        if (this.currentScrollElement && this.boundScrollHandler) {
            this.currentScrollElement.removeEventListener('scroll', this.boundScrollHandler)
        }
        this.currentScrollElement = null
        this.boundScrollHandler = null
    }

    private readScrollTop(target: HTMLElement | Window): number {
        if (typeof window !== 'undefined' && target === window) {
            return window.scrollY || document.documentElement.scrollTop || 0
        }
        if ('scrollTop' in target) {
            return (target as HTMLElement).scrollTop || 0
        }
        return 0
    }
}
