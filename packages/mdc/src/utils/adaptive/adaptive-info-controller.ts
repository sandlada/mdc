/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import {
    calculateWindowAdaptiveInfo,
    postureFromViewportSegments,
    type IHingeBounds,
    type IPosture,
    type IWindowAdaptiveInfo,
} from './window-adaptive-info'
import {
    AdaptiveBreakpointSource,
    isHeightAtLeastBreakpoint,
    isWidthAtLeastBreakpoint,
    type IWindowSizeClass,
    type WindowHeightSizeClass,
    type WindowWidthSizeClass,
} from './window-size-class'

interface IViewportWithSegments {
    readonly segments?: readonly DOMRectReadOnly[]
}

interface IWindowWithViewport extends Window {
    readonly viewport?: IViewportWithSegments
}

export interface IObserveAdaptiveInfoOptions {
    /** Whether to observe the host/target element or the browser viewport. Defaults to `'viewport'` when no target is supplied, `'container'` otherwise. */
    readonly source?         : AdaptiveBreakpointSource
    /** Element to observe when `source` is `'container'`. */
    readonly target?         : Element | null
    /** Browser window to observe when `source` is `'viewport'`. Defaults to `globalThis.window`. */
    readonly view?           : Window
    /** When `true`, invokes callbacks on any pixel dimension change, not only size-class or posture transitions. Defaults to `false`. */
    readonly trackDimensions?: boolean
}

export interface IAdaptiveInfoControllerOptions {
    /** Breakpoint source (`'container'` or `'viewport'`). Defaults to `'container'` when host is an `Element`, otherwise `'viewport'`. */
    readonly source?         : AdaptiveBreakpointSource
    /** Custom container element or getter to observe in `'container'` mode. Defaults to the host element. */
    readonly target?         : Element | (() => Element | null)
    /** When `true`, requests host updates on every dimension change instead of only size-class / posture changes. Defaults to `false`. */
    readonly trackDimensions?: boolean
    /** Optional callback invoked whenever the resolved adaptive info changes. */
    readonly onChange?       : (next: IWindowAdaptiveInfo, previous: IWindowAdaptiveInfo | undefined) => void
}

const toHingeBounds = (rect: Pick<DOMRectReadOnly, 'left' | 'top' | 'right' | 'bottom'>): IHingeBounds => ({
    left  : rect.left,
    top   : rect.top,
    right : rect.right,
    bottom: rect.bottom,
})

const readSegments = (view: Window | undefined): readonly IHingeBounds[] => {
    const segments = (view as IWindowWithViewport | undefined)?.viewport?.segments
    if (!segments || segments.length === 0) return []
    return Array.from(segments, toHingeBounds)
}

const sameHingeList = (first: readonly IPosture['hingeList'][number][], second: readonly IPosture['hingeList'][number][]): boolean => {
    if (first.length !== second.length) return false
    return first.every((hinge, index) => {
        const other = second[index]
        return hinge.isFlat === other.isFlat
            && hinge.isVertical === other.isVertical
            && hinge.isSeparating === other.isSeparating
            && hinge.isOccluding === other.isOccluding
            && hinge.bounds.left === other.bounds.left
            && hinge.bounds.top === other.bounds.top
            && hinge.bounds.right === other.bounds.right
            && hinge.bounds.bottom === other.bounds.bottom
    })
}

const isAdaptiveInfoEqual = (trackDimensions: boolean) =>
    (first: IWindowAdaptiveInfo | undefined, second: IWindowAdaptiveInfo): boolean => {
        if (!first) return false
        if (first.windowSizeClass.widthSizeClass !== second.windowSizeClass.widthSizeClass) return false
        if (first.windowSizeClass.heightSizeClass !== second.windowSizeClass.heightSizeClass) return false
        if (first.posture.isTabletop !== second.posture.isTabletop) return false
        if (!sameHingeList(first.posture.hingeList, second.posture.hingeList)) return false
        if (trackDimensions) {
            return first.windowSizeClass.width === second.windowSizeClass.width
                && first.windowSizeClass.height === second.windowSizeClass.height
        }
        return true
    }

const readElementAdaptiveInfo = (element: Element): IWindowAdaptiveInfo => {
    const rect = element.getBoundingClientRect()
    const width = Number.isFinite(rect.width) && rect.width >= 0 ? rect.width : 0
    const height = Number.isFinite(rect.height) && rect.height >= 0 ? rect.height : 0
    const view = element.ownerDocument?.defaultView ?? undefined
    const segments = readSegments(view)
    const posture = segments.length > 1
        ? postureFromViewportSegments(toHingeBounds(rect))(segments)
        : undefined
    return calculateWindowAdaptiveInfo({ width, height, posture })
}

/**
 * Reads the current `IWindowAdaptiveInfo` from a browser `Window` (viewport dimensions and Viewport Segments).
 */
export const readViewportAdaptiveInfo = (view: Window | undefined = globalThis.window): IWindowAdaptiveInfo => {
    if (!view) return calculateWindowAdaptiveInfo({ width: 0, height: 0 })
    const width = Number.isFinite(view.innerWidth) && view.innerWidth >= 0 ? view.innerWidth : 0
    const height = Number.isFinite(view.innerHeight) && view.innerHeight >= 0 ? view.innerHeight : 0
    const segments = readSegments(view)
    const posture = segments.length > 1
        ? postureFromViewportSegments({ left: 0, top: 0, right: width, bottom: height })(segments)
        : undefined
    return calculateWindowAdaptiveInfo({ width, height, posture })
}

/**
 * Framework-agnostic observer for container- or viewport-based `IWindowAdaptiveInfo`.
 * Invokes `callback` immediately with the initial snapshot and whenever breakpoints/posture change.
 * Returns a cleanup function.
 */
export const observeAdaptiveInfo = (
    options: IObserveAdaptiveInfoOptions,
    callback: (info: IWindowAdaptiveInfo, previous: IWindowAdaptiveInfo | undefined) => void,
): (() => void) => {
    const source = options.source ?? (options.target ? AdaptiveBreakpointSource.Container : AdaptiveBreakpointSource.Viewport)
    const trackDimensions = Boolean(options.trackDimensions)
    const same = isAdaptiveInfoEqual(trackDimensions)
    let current: IWindowAdaptiveInfo | undefined

    const emit = (next: IWindowAdaptiveInfo): void => {
        if (same(current, next)) return
        const previous = current
        current = next
        callback(next, previous)
    }

    if (source === AdaptiveBreakpointSource.Container) {
        const target = options.target
        if (!target) {
            throw new Error('Container adaptive observation requires a target element')
        }
        emit(readElementAdaptiveInfo(target))

        if (typeof ResizeObserver === 'undefined') {
            return () => {}
        }

        const observer = new ResizeObserver(entries => {
            const entry = entries[0]
            const box = entry?.contentBoxSize?.[0]
            const width = box?.inlineSize ?? entry?.contentRect.width ?? target.getBoundingClientRect().width
            const height = box?.blockSize ?? entry?.contentRect.height ?? target.getBoundingClientRect().height
            const view = target.ownerDocument?.defaultView ?? undefined
            const segments = readSegments(view)
            const posture = segments.length > 1
                ? postureFromViewportSegments(toHingeBounds(target.getBoundingClientRect()))(segments)
                : undefined
            emit(calculateWindowAdaptiveInfo({
                width : Number.isFinite(width) && width >= 0 ? width : 0,
                height: Number.isFinite(height) && height >= 0 ? height : 0,
                posture,
            }))
        })
        observer.observe(target)
        return () => observer.disconnect()
    }

    const view = options.view ?? options.target?.ownerDocument?.defaultView ?? globalThis.window
    emit(readViewportAdaptiveInfo(view))
    if (!view) return () => {}

    const onResize = (): void => emit(readViewportAdaptiveInfo(view))
    view.addEventListener('resize', onResize)
    return () => {
        view.removeEventListener('resize', onResize)
    }
}

/**
 * Lit `ReactiveController` that tracks MD3 `WindowAdaptiveInfo` (width/height size classes and posture)
 * from either the host/target container (`ResizeObserver`) or the browser viewport (`window.resize`).
 *
 * Web equivalent of AndroidX `currentWindowAdaptiveInfo()`.
 */
export class AdaptiveInfoController implements ReactiveController {
    private readonly host: ReactiveControllerHost
    private readonly options: IAdaptiveInfoControllerOptions
    private currentSource: AdaptiveBreakpointSource
    private currentInfo: IWindowAdaptiveInfo = calculateWindowAdaptiveInfo({ width: 0, height: 0 })
    private hasObserved = false
    private stopObserving: (() => void) | null = null
    private connected = false

    public constructor(host: ReactiveControllerHost, options: IAdaptiveInfoControllerOptions = {}) {
        this.host = host
        this.options = options
        this.currentSource = options.source ?? (this.resolveTarget() ? AdaptiveBreakpointSource.Container : AdaptiveBreakpointSource.Viewport)
        host.addController(this)
    }

    public get info(): IWindowAdaptiveInfo {
        return this.currentInfo
    }

    public get windowSizeClass(): IWindowSizeClass {
        return this.currentInfo.windowSizeClass
    }

    public get widthSizeClass(): WindowWidthSizeClass {
        return this.currentInfo.windowSizeClass.widthSizeClass
    }

    public get heightSizeClass(): WindowHeightSizeClass {
        return this.currentInfo.windowSizeClass.heightSizeClass
    }

    public get posture(): IPosture {
        return this.currentInfo.posture
    }

    public get source(): AdaptiveBreakpointSource {
        return this.currentSource
    }

    public set source(value: AdaptiveBreakpointSource) {
        if (value !== AdaptiveBreakpointSource.Container && value !== AdaptiveBreakpointSource.Viewport) {
            throw new Error(`Invalid adaptive breakpoint source: ${String(value)}`)
        }
        if (value === this.currentSource) return
        this.currentSource = value
        if (this.connected) {
            this.reconnect()
        }
    }

    public isWidthAtLeast(breakpoint: number | WindowWidthSizeClass): boolean {
        return isWidthAtLeastBreakpoint(breakpoint)(this.currentInfo.windowSizeClass)
    }

    public isHeightAtLeast(breakpoint: number | WindowHeightSizeClass): boolean {
        return isHeightAtLeastBreakpoint(breakpoint)(this.currentInfo.windowSizeClass)
    }

    public refresh(): void {
        const target = this.resolveTarget()
        const next = this.currentSource === AdaptiveBreakpointSource.Container && target
            ? readElementAdaptiveInfo(target)
            : readViewportAdaptiveInfo(target?.ownerDocument?.defaultView ?? globalThis.window)
        const same = isAdaptiveInfoEqual(Boolean(this.options.trackDimensions))
        if (same(this.currentInfo, next)) return
        const previous = this.currentInfo
        this.currentInfo = next
        this.options.onChange?.(next, previous)
        this.host.requestUpdate()
    }

    public hostConnected(): void {
        this.connected = true
        this.reconnect()
    }

    public hostDisconnected(): void {
        this.connected = false
        this.disconnect()
    }

    private resolveTarget(): Element | null {
        if (typeof this.options.target === 'function') return this.options.target()
        if (this.options.target) return this.options.target
        return typeof Element !== 'undefined' && this.host instanceof Element ? this.host : null
    }

    private disconnect(): void {
        this.stopObserving?.()
        this.stopObserving = null
    }

    private reconnect(): void {
        this.disconnect()
        const target = this.resolveTarget()
        const effectiveSource = this.currentSource === AdaptiveBreakpointSource.Container && target
            ? AdaptiveBreakpointSource.Container
            : AdaptiveBreakpointSource.Viewport

        const same = isAdaptiveInfoEqual(Boolean(this.options.trackDimensions))
        this.stopObserving = observeAdaptiveInfo(
            {
                source         : effectiveSource,
                target         : target ?? undefined,
                view           : target?.ownerDocument?.defaultView ?? globalThis.window,
                trackDimensions: this.options.trackDimensions,
            },
            next => {
                if (!this.hasObserved) {
                    this.hasObserved = true
                    this.currentInfo = next
                    this.options.onChange?.(next, undefined)
                    this.host.requestUpdate()
                    return
                }
                if (same(this.currentInfo, next)) return
                const previous = this.currentInfo
                this.currentInfo = next
                this.options.onChange?.(next, previous)
                this.host.requestUpdate()
            },
        )
    }
}
