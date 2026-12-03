/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { autoUpdate, computePosition, flip, offset, shift, type Middleware } from '@floating-ui/dom'
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import {
    findNearestAncestorOverlayId,
    getOverlayTree,
    isOutsideComposedPath,
    OverlayIdAttribute,
    type OverlayTreeManager,
} from '../../../utils/overlay'
import type {
    IMDCMenu,
    IMDCMenuClosedDetail,
    IMDCMenuOpenedDetail,
    IMDCMenuSubmenu,
    MenuPlacement,
} from '../menu.interface'

/** Gap in pixels between the anchor and the menu surface (popup-controller idiom). */
const PositionOffset = 6
/** Viewport padding in pixels for the floating-ui shift middleware. */
const PositionShiftPadding = 8

let NextMenuOverlayUid = 0

const isHTMLElement = (value: unknown): value is HTMLElement =>
    typeof HTMLElement !== 'undefined' && value instanceof HTMLElement

const isMenuSubmenuNode = (node: EventTarget): boolean =>
    typeof (node as Element).tagName === 'string' && (node as Element).tagName === 'MDC-MENU-SUBMENU'

export const createMenuPositionMiddleware = (): Middleware[] => [
    offset(PositionOffset),
    flip(),
    shift({ padding: PositionShiftPadding }),
]

export interface IMenuOverlayHost extends ReactiveControllerHost, HTMLElement {
    open: boolean
    readonly quick: boolean
    readonly placement: MenuPlacement
}

export interface IMenuOverlayOptions {
    getAnchorElement: () => HTMLElement | null
    getSurfaceElement: () => HTMLElement | null
    createPositionMiddleware: () => Middleware[]
    animateSurface: (mode: 'open' | 'close', generation: number) => Promise<void>
    prefersReducedMotion: () => boolean
    closeOpenSubmenus: () => void
    updateTabIndices: () => void
}

/**
 * Coordinates menu overlay lifecycle (`show` / `hide` / `toggle`),
 * `OverlayTreeManager` registration, floating-ui positioning, outside-click /
 * Escape dismissal, focus return to anchor, and CSS animation waiting.
 */
export class MenuOverlayController implements ReactiveController {
    public readonly overlayId = `mdc-menu-${++NextMenuOverlayUid}`

    private readonly host: IMenuOverlayHost
    private readonly options: IMenuOverlayOptions

    /** Generation guard: a stale show/hide never emits its completion event. */
    private lifecycle = 0
    private cleanupAutoUpdate: (() => void) | null = null
    private dismissDocument: Document | null = null
    private overlayTree: OverlayTreeManager | null = null
    private returnFocusElement: HTMLElement | null = null

    public constructor(host: IMenuOverlayHost, options: IMenuOverlayOptions) {
        this.host = host
        this.options = options
        host.addController(this)
    }

    public hostConnected(): void {
        if (this.host.ownerDocument) {
            this.host.setAttribute(OverlayIdAttribute, this.overlayId)
            this.overlayTree = getOverlayTree(this.host.ownerDocument)
            this.overlayTree.register(this.overlayId, {
                parentId: findNearestAncestorOverlayId(this.host, this.overlayId),
                getSurface: () => this.options.getSurfaceElement(),
                onClose: () => this.hide(),
            })
        }
        if (this.host.open) {
            this.syncOpenSideEffects(false)
        }
    }

    public hostDisconnected(): void {
        ++this.lifecycle
        this.overlayTree?.unregister(this.overlayId)
        this.overlayTree = null
        this.stopPositionTracking()
        this.detachDismissListeners()
    }

    public async show(): Promise<void> {
        if (this.host.open) {
            return
        }
        const generation = ++this.lifecycle
        const showing = new CustomEvent<IMDCMenuOpenedDetail>(
            'showing',
            {
                bubbles: true,
                composed: true,
                cancelable: true,
                detail: { menu: this.host as unknown as IMDCMenu },
            },
        )
        this.host.dispatchEvent(showing)
        if (showing.defaultPrevented) {
            this.lifecycle--
            return
        }
        this.rememberReturnFocus()
        this.host.open = true
        if (this.overlayTree) {
            this.overlayTree.setParent(this.overlayId, findNearestAncestorOverlayId(this.host, this.overlayId))
            await this.overlayTree.markOpen(this.overlayId)
        }
        if (generation !== this.lifecycle) return
        if (this.host.isConnected) {
            await this.host.updateComplete
        }
        if (generation !== this.lifecycle) {
            return
        }
        if (!this.isPositionTracking()) {
            this.startPositionTracking()
        }
        this.attachDismissListeners()
        this.options.updateTabIndices()
        if (!this.host.quick && !this.options.prefersReducedMotion()) {
            await this.options.animateSurface('open', generation)
        }
        if (generation !== this.lifecycle) {
            return
        }
        this.host.dispatchEvent(new CustomEvent<IMDCMenuOpenedDetail>(
            'opened',
            {
                bubbles: true,
                composed: true,
                detail: { menu: this.host as unknown as IMDCMenu },
            },
        ))
    }

    public async hide(): Promise<void> {
        if (!this.host.open) {
            return
        }
        const generation = ++this.lifecycle
        const hiding = new CustomEvent<IMDCMenuClosedDetail>(
            'hiding',
            {
                bubbles: true,
                composed: true,
                cancelable: true,
                detail: { menu: this.host as unknown as IMDCMenu },
            },
        )
        this.host.dispatchEvent(hiding)
        if (hiding.defaultPrevented) {
            this.lifecycle--
            return
        }
        // Close first: the close transition only starts once the `open`
        // attribute is removed. `allow-discrete` keeps the surface rendered
        // until the transition ends (dialog.base idiom).
        this.options.closeOpenSubmenus()
        if (this.overlayTree) {
            await this.overlayTree.markClosed(this.overlayId, 'programmatic')
        }
        if (generation !== this.lifecycle) return
        this.host.open = false
        this.stopPositionTracking()
        this.detachDismissListeners()
        if (this.host.isConnected) {
            await this.host.updateComplete
        }
        if (generation !== this.lifecycle) {
            return
        }
        if (!this.host.quick && !this.options.prefersReducedMotion()) {
            await this.options.animateSurface('close', generation)
        }
        if (generation !== this.lifecycle) {
            return
        }
        this.returnFocusToAnchor()
        this.host.dispatchEvent(new CustomEvent<IMDCMenuClosedDetail>(
            'closed',
            {
                bubbles: true,
                composed: true,
                detail: { menu: this.host as unknown as IMDCMenu },
            },
        ))
    }

    public async toggle(): Promise<void> {
        if (this.host.open) {
            await this.hide()
        } else {
            await this.show()
        }
    }

    public async updatePosition(): Promise<void> {
        const anchor = this.options.getAnchorElement()
        const surface = this.options.getSurfaceElement()
        if (!anchor || !surface) {
            return
        }
        const { x, y } = await computePosition(anchor, surface, {
            placement: this.host.placement,
            middleware: this.options.createPositionMiddleware(),
        })
        surface.style?.setProperty('left', `${x}px`)
        surface.style?.setProperty('top', `${y}px`)
    }

    public syncOpenSideEffects(restart: boolean): void {
        const tree = this.overlayTree
        const registered = tree?.snapshot.get(this.overlayId)
        if (tree && registered && registered.open !== this.host.open) {
            if (this.host.open) {
                tree.setParent(this.overlayId, findNearestAncestorOverlayId(this.host, this.overlayId))
                void tree.markOpen(this.overlayId)
            } else {
                void tree.markClosed(this.overlayId)
            }
        }
        if (!this.host.open) {
            this.options.closeOpenSubmenus()
            this.stopPositionTracking()
            this.detachDismissListeners()
            return
        }
        if (restart || !this.isPositionTracking()) {
            this.startPositionTracking()
        }
        this.attachDismissListeners()
        this.options.updateTabIndices()
    }

    /**
     * Waits until every CSS transition started by the last state change is
     * done (dialog.base idiom). A replaced or canceled transition rejects
     * `finished`, which counts as "no longer animating". When nothing
     * animates (`quick`, reduced motion, zero durations), resolves at once.
     */
    public async waitForAnimations(): Promise<void> {
        const surface = this.options.getSurfaceElement()
        if (!surface) {
            return
        }
        // Transitions are created at style recalc, and the state change that
        // started them happened in this task. Flush style/layout so they are
        // observable — otherwise `getAnimations` sees none and this resolves
        // before the transition has run.
        void surface.offsetWidth
        const animations = surface.getAnimations?.({ subtree: true }) ?? []
        if (animations.length === 0) {
            return
        }
        await Promise.all(
            animations.map((animation) =>
                animation.finished.catch(() => undefined),
            ),
        )
    }

    public readonly handleTriggerClick = (event: Event): void => {
        const trigger = this.options.getAnchorElement()
        if (!trigger) {
            return
        }
        const path = typeof event.composedPath === 'function' ? event.composedPath() : []
        const inPath = path.includes(trigger)
        const target = event.target as Node | null
        const inTarget = target === trigger ||
            (typeof (trigger as { contains?: (node: Node) => boolean }).contains === 'function' &&
                target !== null && (trigger as { contains: (node: Node) => boolean }).contains(target))
        if (!inPath && !inTarget) {
            return
        }
        if (this.host.open) {
            void this.hide()
        } else {
            void this.show()
        }
    }

    public readonly handleDocumentPointerdown = (event: Event): void => {
        if (!this.host.open) {
            return
        }
        const path = typeof event.composedPath === 'function' ? event.composedPath() : []
        const descendants = this.overlayTree?.getOpenDescendantSurfaces(this.overlayId) ?? []
        if (!isOutsideComposedPath(path, [this.host, ...descendants])) {
            return
        }
        void this.hide()
    }

    public readonly handleDocumentKeydown = (event: KeyboardEvent): void => {
        if (event.key === 'Escape') {
            this.handleEscapeKeydown(event)
        }
    }

    public handleEscapeKeydown(event: KeyboardEvent): void {
        if (!this.host.open) {
            return
        }
        if (this.isEventFromOpenDescendant(event)) {
            return
        }
        const deepest = this.overlayTree?.getDeepestActiveLeafId()
        if (deepest && deepest !== this.overlayId) {
            return
        }
        event.preventDefault()
        void this.hide()
    }

    private isPositionTracking(): boolean {
        return this.cleanupAutoUpdate !== null
    }

    private startPositionTracking(): void {
        this.stopPositionTracking()
        const anchor = this.options.getAnchorElement()
        const surface = this.options.getSurfaceElement()
        if (!anchor || !surface) {
            return
        }
        surface.style?.setProperty('position', 'fixed')
        surface.style?.setProperty('left', '0')
        surface.style?.setProperty('top', '0')
        this.cleanupAutoUpdate = autoUpdate(anchor, surface, () => {
            void this.updatePosition()
        })
    }

    /**
     * Stops the autoUpdate loop only. The inline `position` / `left` / `top`
     * styles stay on the surface: the close transition keeps the surface
     * rendered until it ends (`display` flips at the transition end via
     * `allow-discrete`), and pulling the styles mid-fade would drop the
     * surface back into flow — its width jumps from shrink-to-fit to the
     * host width. The styles are rewritten on every open by
     * `startPositionTracking()` and are inert under `display: none`.
     */
    private stopPositionTracking(): void {
        this.cleanupAutoUpdate?.()
        this.cleanupAutoUpdate = null
    }

    private attachDismissListeners(): void {
        if (this.dismissDocument || !this.host.isConnected) return
        const document = this.host.ownerDocument
        document.addEventListener('pointerdown', this.handleDocumentPointerdown, true)
        document.addEventListener('keydown', this.handleDocumentKeydown, true)
        this.dismissDocument = document
    }

    private detachDismissListeners(): void {
        this.dismissDocument?.removeEventListener('pointerdown', this.handleDocumentPointerdown, true)
        this.dismissDocument?.removeEventListener('keydown', this.handleDocumentKeydown, true)
        this.dismissDocument = null
    }

    private rememberReturnFocus(): void {
        const active = this.host.ownerDocument?.activeElement
        this.returnFocusElement = isHTMLElement(active) ? active : null
    }

    private returnFocusToAnchor(): void {
        const target = this.options.getAnchorElement() ?? this.returnFocusElement
        target?.focus?.()
        this.returnFocusElement = null
    }

    /**
     * True when the event targets an open `mdc-menu-submenu` descendant: the
     * inner level handles Escape first (innermost-first hierarchy mirroring
     * `base-menu-submenu.ts`). The container closes only when no open
     * descendant is in the event path.
     */
    private isEventFromOpenDescendant(event: KeyboardEvent): boolean {
        if (typeof event.composedPath !== 'function') {
            return false
        }
        return event.composedPath().some((node) =>
            node !== this.host && isMenuSubmenuNode(node) && (node as IMDCMenuSubmenu).open)
    }
}
