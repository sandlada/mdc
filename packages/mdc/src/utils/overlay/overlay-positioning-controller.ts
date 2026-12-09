/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import {
    arrow as arrowMiddleware,
    autoUpdate,
    computePosition,
    flip,
    offset,
    shift,
    type Middleware,
    type VirtualElement,
} from '@floating-ui/dom'
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { createVirtualPointElement, getDirectionFromPlacement, isBlockEndAnchored, mirrorPlacementForRtl } from './internal'
import type { IOverlayPositioningCollaborator, OverlayPlacements } from './overlay-types'

const ViewportShiftPadding = 8
const ArrowEdgePadding = 8
const DefaultArrowOffsetPx = -5
const OppositeSide = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const

type Resolvable<T> = T | (() => T)

const resolveOption = <T>(value: Resolvable<T> | undefined, fallback: T): T => {
    if (value === undefined) {
        return fallback
    }
    return typeof value === 'function' ? (value as () => T)() : value
}

const isHostRtl = (host: HTMLElement): boolean => {
    try {
        const dir = host.getAttribute?.('dir')
        if (dir === 'rtl') {
            return true
        }
        if (dir === 'ltr') {
            return false
        }
        if (typeof getComputedStyle === 'function' && host.isConnected) {
            return getComputedStyle(host).direction === 'rtl'
        }
        if (host.ownerDocument?.documentElement) {
            return host.ownerDocument.documentElement.dir === 'rtl'
        }
    } catch {
        return false
    }
    return false
}

export type OverlayOffset = number | { readonly mainAxis?: number; readonly crossAxis?: number }
export type OverlayFlip = boolean | { readonly mainAxis?: boolean; readonly crossAxis?: boolean }
export type OverlayShift = boolean | number | { readonly padding?: number }

export interface IOverlayPositioningControllerOptions {
    /** Returns the floating surface (or top-layer wrapper) element to position. */
    readonly getSurfaceElement: () => HTMLElement | null | undefined
    /** Returns the anchor element when not using virtual `(x, y)` coordinates. */
    readonly getAnchorElement: () => HTMLElement | null | undefined
    /** Preferred placement. */
    readonly placement: Resolvable<OverlayPlacements>
    /** Optional directional arrow element. */
    readonly arrow?: () => HTMLElement | null | undefined
    /** Perpendicular offset in pixels for the directional arrow. Defaults to `-5`. */
    readonly arrowOffset?: Resolvable<number>
    /** Edge padding in pixels for the arrow middleware. Defaults to `8`. */
    readonly arrowPadding?: Resolvable<number>
    /** Offset in pixels or `{ mainAxis, crossAxis }`. Defaults to `0`. */
    readonly offset?: Resolvable<OverlayOffset>
    /** Flip middleware toggle or `{ mainAxis, crossAxis }` config. Defaults to `true`. */
    readonly flip?: Resolvable<OverlayFlip>
    /** Shift middleware toggle, padding, or `{ padding }` config. Defaults to `true` (`8px`). */
    readonly shift?: Resolvable<OverlayShift>
    /** Mirrors `left*` <-> `right*` placements when in RTL context. */
    readonly mirrorForRtl?: Resolvable<boolean>
    /** Optional explicit RTL detector used when `mirrorForRtl` is `true`. */
    readonly isRtl?: () => boolean
    /** Writes `right`/`bottom` instead of `left`/`top` for `left*` and block-end placements. */
    readonly anchorToViewportEdges?: boolean
    /** Preserves inline positioning styles when `stop()` is called. */
    readonly preserveStylesOnStop?: boolean
    /** Resets inline `transform: none` and `margin: 0` when positioning. */
    readonly resetLayoutStyles?: boolean
    /** Automatically tracks anchor/surface layout changes via `autoUpdate`. Defaults to `true`. */
    readonly autoUpdate?: boolean
    /** Floating UI strategy. Defaults to `'fixed'`. */
    readonly strategy?: 'fixed' | 'absolute'
    /** Invoked when Floating UI resolves the effective placement. */
    readonly onResolvedPlacementChange?: (placement: OverlayPlacements) => void
}

export class OverlayPositioningController implements ReactiveController, IOverlayPositioningCollaborator {
    private readonly host: ReactiveControllerHost & HTMLElement
    private readonly options: IOverlayPositioningControllerOptions

    private virtualReference: VirtualElement | null = null
    private trackedSurface: HTMLElement | null = null
    private trackedReference: Element | VirtualElement | null = null
    private cleanupAutoUpdate: (() => void) | null = null
    private active = false
    private revision = 0

    public constructor(
        host: ReactiveControllerHost & HTMLElement,
        options: IOverlayPositioningControllerOptions,
    ) {
        this.host = host
        this.options = options
        host.addController(this)
    }

    public hostUpdated(): void {
        if (
            this.active
            && (this.trackedSurface !== (this.options.getSurfaceElement() ?? null)
                || this.trackedReference !== this.resolveReference())
        ) {
            void this.update()
        }
    }

    public hostDisconnected(): void {
        this.stop()
    }

    public setVirtualPoint(x: number, y: number): void {
        this.virtualReference = createVirtualPointElement(x, y)
    }

    public clearVirtualPoint(): void {
        this.virtualReference = null
    }

    public isTracking(): boolean {
        return this.cleanupAutoUpdate !== null
    }

    public start(): void {
        this.stopAutoUpdate()
        this.active = true
        const surface = this.options.getSurfaceElement() ?? null
        const reference = this.resolveReference()
        if (!surface || !reference) {
            return
        }
        const strategy = this.options.strategy ?? 'fixed'
        surface.style?.setProperty('position', strategy)
        surface.style?.setProperty('left', '0')
        surface.style?.setProperty('top', '0')
        if (this.options.anchorToViewportEdges) {
            surface.style?.removeProperty('right')
            surface.style?.removeProperty('bottom')
        }
        this.trackedSurface = surface
        this.trackedReference = reference
        this.ensureAutoUpdate(surface, reference)
    }

    public stop(): void {
        ++this.revision
        this.active = false
        const lastSurface = this.trackedSurface ?? this.options.getSurfaceElement() ?? null
        this.stopAutoUpdate()
        this.trackedSurface = null
        this.trackedReference = null
        if (!this.options.preserveStylesOnStop && lastSurface?.style) {
            lastSurface.style.removeProperty('position')
            lastSurface.style.removeProperty('left')
            lastSurface.style.removeProperty('right')
            lastSurface.style.removeProperty('top')
            lastSurface.style.removeProperty('bottom')
            if (this.options.resetLayoutStyles) {
                lastSurface.style.removeProperty('transform')
                lastSurface.style.removeProperty('margin')
            }
        }
    }

    public async update(): Promise<void> {
        const surface = this.options.getSurfaceElement() ?? null
        const reference = this.resolveReference()
        if (!surface || !reference) {
            if (this.active) {
                this.stop()
            }
            return
        }

        if (this.trackedSurface !== surface || this.trackedReference !== reference) {
            this.stopAutoUpdate()
            this.trackedSurface = surface
            this.trackedReference = reference
        }
        if (this.active) {
            this.ensureAutoUpdate(surface, reference)
        }

        const revision = ++this.revision
        const effectivePlacement = this.resolveEffectivePlacement()
        const arrowEl = this.options.arrow?.() ?? null
        const middleware = this.buildMiddleware(arrowEl)
        const strategy = this.options.strategy ?? 'fixed'

        const result = await computePosition(reference, surface, {
            strategy,
            placement: effectivePlacement,
            middleware,
        })

        if (
            revision !== this.revision
            || (typeof Node !== 'undefined' && surface instanceof Node && !surface.isConnected)
            || surface !== (this.options.getSurfaceElement() ?? null)
            || reference !== this.resolveReference()
        ) {
            return
        }

        const resolvedPlacement = (result.placement as OverlayPlacements | undefined) ?? effectivePlacement
        this.applySurfaceStyles(surface, strategy, result.x, result.y, resolvedPlacement)
        this.applyArrowStyles(arrowEl, result.middlewareData?.arrow, resolvedPlacement)
        this.options.onResolvedPlacementChange?.(resolvedPlacement)
    }

    private resolveReference(): HTMLElement | VirtualElement | null {
        return this.virtualReference ?? this.options.getAnchorElement() ?? null
    }

    private resolveEffectivePlacement(): OverlayPlacements {
        const placement = resolveOption(this.options.placement, 'bottom-start')
        const mirrorOption = this.options.mirrorForRtl
        if (!mirrorOption) {
            return placement
        }
        const shouldMirror = typeof mirrorOption === 'function'
            ? mirrorOption()
            : (this.options.isRtl ? this.options.isRtl() : isHostRtl(this.host))
        return shouldMirror ? mirrorPlacementForRtl(placement) : placement
    }

    private buildMiddleware(arrowEl: HTMLElement | null): Middleware[] {
        const middleware: Middleware[] = []
        const offsetVal = resolveOption<OverlayOffset>(this.options.offset, 0)
        middleware.push(offset(offsetVal))

        const flipVal = resolveOption<OverlayFlip>(this.options.flip, true)
        if (flipVal === true) {
            middleware.push(flip())
        } else if (typeof flipVal === 'object' && flipVal !== null) {
            middleware.push(flip(flipVal))
        }

        const shiftVal = resolveOption<OverlayShift>(this.options.shift, true)
        if (shiftVal === true) {
            middleware.push(shift({ padding: ViewportShiftPadding }))
        } else if (typeof shiftVal === 'number') {
            middleware.push(shift({ padding: shiftVal }))
        } else if (typeof shiftVal === 'object' && shiftVal !== null) {
            middleware.push(shift({ padding: ViewportShiftPadding, ...shiftVal }))
        }

        if (arrowEl) {
            const padding = resolveOption(this.options.arrowPadding, ArrowEdgePadding)
            middleware.push(arrowMiddleware({ element: arrowEl, padding }))
        }

        return middleware
    }

    private applySurfaceStyles(
        surface: HTMLElement,
        strategy: 'fixed' | 'absolute',
        x: number,
        y: number,
        placement: OverlayPlacements,
    ): void {
        surface.style?.setProperty('position', strategy)
        if (this.options.resetLayoutStyles) {
            surface.style?.setProperty('transform', 'none')
            surface.style?.setProperty('margin', '0')
        }
        if (this.options.anchorToViewportEdges) {
            const bounds = surface.getBoundingClientRect?.()
            const view = this.host.ownerDocument?.defaultView ?? (typeof window !== 'undefined' ? window : null)
            if (placement.startsWith('left')) {
                const width = bounds?.width ?? 0
                const viewportWidth = view?.innerWidth ?? 0
                surface.style?.removeProperty('left')
                surface.style?.setProperty('right', `${Math.round(viewportWidth - x - width)}px`)
            } else {
                surface.style?.removeProperty('right')
                surface.style?.setProperty('left', `${Math.round(x)}px`)
            }
            if (isBlockEndAnchored(placement)) {
                const height = bounds?.height ?? 0
                const viewportHeight = view?.innerHeight ?? 0
                surface.style?.removeProperty('top')
                surface.style?.setProperty('bottom', `${Math.round(viewportHeight - y - height)}px`)
            } else {
                surface.style?.removeProperty('bottom')
                surface.style?.setProperty('top', `${Math.round(y)}px`)
            }
        } else {
            surface.style?.setProperty('left', `${Math.round(x)}px`)
            surface.style?.setProperty('top', `${Math.round(y)}px`)
            surface.style?.setProperty('right', 'auto')
            surface.style?.setProperty('bottom', 'auto')
        }
        if (surface.dataset) {
            surface.dataset['placement'] = placement
        }
    }

    private applyArrowStyles(
        arrowEl: HTMLElement | null,
        arrowData: { readonly x?: number; readonly y?: number } | undefined,
        placement: OverlayPlacements,
    ): void {
        if (!arrowEl || arrowEl !== (this.options.arrow?.() ?? null) || !arrowData) {
            return
        }
        const { x, y } = arrowData
        const side = OppositeSide[getDirectionFromPlacement(placement)]
        arrowEl.style.left = x != null ? `${Math.round(x)}px` : ''
        arrowEl.style.top = y != null ? `${Math.round(y)}px` : ''
        arrowEl.style.right = ''
        arrowEl.style.bottom = ''
        const arrowOffset = resolveOption(this.options.arrowOffset, DefaultArrowOffsetPx)
        arrowEl.style[side] = `${arrowOffset}px`
    }

    private ensureAutoUpdate(surface: HTMLElement, reference: Element | VirtualElement): void {
        const shouldTrack = this.options.autoUpdate !== false && this.virtualReference === null
        if (!shouldTrack || this.cleanupAutoUpdate !== null) {
            return
        }
        let insideSync = true
        this.cleanupAutoUpdate = autoUpdate(reference, surface, () => {
            if (insideSync) {
                return
            }
            void this.update()
        })
        insideSync = false
    }

    private stopAutoUpdate(): void {
        this.cleanupAutoUpdate?.()
        this.cleanupAutoUpdate = null
    }
}
