/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { autoUpdate, computePosition, flip, offset, shift, size, type Middleware } from '@floating-ui/dom'
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { SelectMenuPlacement } from '../../select/select.interface'

const MenuOffsetPx = 4
const MenuShiftPaddingPx = 8
const MenuMaxHeightPx = 320

export interface IComboboxMenuControllerOptions {
    getAnchorElement: () => HTMLElement | null
    getMenuElement: () => HTMLElement | null
    getPlacement: () => SelectMenuPlacement
    getClampMenuWidth: () => boolean
    isOpen: () => boolean
    onDismiss: () => void
    createMiddleware?: () => Middleware[]
}

/**
 * Lit `ReactiveController` managing the `mdc-combobox` floating listbox
 * popover: top-layer `showPopover()`/`hidePopover()`, `@floating-ui/dom`
 * positioning and `autoUpdate`, width/max-height sizing, and outside-click dismissal.
 */
export class ComboboxMenuController implements ReactiveController {
    private readonly host: ReactiveControllerHost & HTMLElement
    private readonly options: IComboboxMenuControllerOptions

    private cleanupAutoUpdate: (() => void) | null = null
    private dismissAttached = false
    private resolvedPlacementValue: string = SelectMenuPlacement.BottomStart

    public constructor(
        host: ReactiveControllerHost & HTMLElement,
        options: IComboboxMenuControllerOptions,
    ) {
        this.host = host
        this.options = options
        host.addController(this)
    }

    public get resolvedPlacement(): string {
        return this.resolvedPlacementValue
    }

    public hostDisconnected(): void {
        this.stopPositionTracking()
        this.detachDismissListeners()
    }

    public syncOpenState(open: boolean): void {
        if (open) {
            this.showPopover()
            this.startPositionTracking()
            this.attachDismissListeners()
        } else {
            this.hidePopover()
            this.stopPositionTracking()
            this.detachDismissListeners()
        }
    }

    public showPopover(): void {
        const menu = this.options.getMenuElement()
        if (!menu || typeof menu.showPopover !== 'function') {
            return
        }
        try {
            if (!menu.matches(':popover-open')) {
                menu.showPopover()
            }
        } catch {
            // Ignore when disconnected or unsupported in test DOM.
        }
    }

    public hidePopover(): void {
        const menu = this.options.getMenuElement()
        if (!menu || typeof menu.hidePopover !== 'function') {
            return
        }
        try {
            if (menu.matches(':popover-open')) {
                menu.hidePopover()
            }
        } catch {
            // Ignore when disconnected or unsupported in test DOM.
        }
    }

    public startPositionTracking(): void {
        this.stopPositionTracking()
        const anchor = this.options.getAnchorElement()
        const menu = this.options.getMenuElement()
        if (!anchor || !menu) {
            return
        }
        this.cleanupAutoUpdate = autoUpdate(anchor, menu, () => {
            void this.updatePosition()
        })
    }

    public stopPositionTracking(): void {
        this.cleanupAutoUpdate?.()
        this.cleanupAutoUpdate = null
    }

    public async updatePosition(): Promise<void> {
        const anchor = this.options.getAnchorElement()
        const menu = this.options.getMenuElement()
        if (!anchor || !menu) {
            return
        }
        const middleware = this.options.createMiddleware
            ? this.options.createMiddleware()
            : this.createDefaultMiddleware()

        const { x, y, placement } = await computePosition(anchor, menu, {
            strategy: 'fixed',
            placement: this.options.getPlacement(),
            middleware,
        })
        if (this.resolvedPlacementValue !== placement) {
            this.resolvedPlacementValue = placement
            this.host.requestUpdate()
        }
        menu.style?.setProperty('left', `${x}px`)
        menu.style?.setProperty('top', `${y}px`)
    }

    public createDefaultMiddleware(): Middleware[] {
        return [
            offset(MenuOffsetPx),
            flip(),
            shift({ padding: MenuShiftPaddingPx }),
            size({
                padding: MenuShiftPaddingPx,
                apply: ({ rects, availableHeight, elements }) => {
                    const floating = elements.floating
                    const anchorWidth = rects.reference.width
                    if (anchorWidth > 0) {
                        floating.style.minWidth = `${anchorWidth}px`
                        if (this.options.getClampMenuWidth()) {
                            floating.style.width = `${anchorWidth}px`
                        } else {
                            floating.style.removeProperty('width')
                        }
                    }
                    const maxHeight = Math.max(120, Math.min(MenuMaxHeightPx, availableHeight))
                    floating.style.maxHeight = `${maxHeight}px`
                },
            }),
        ]
    }

    public attachDismissListeners(): void {
        if (this.dismissAttached || typeof document === 'undefined') {
            return
        }
        document.addEventListener('pointerdown', this.handleDocumentPointerdown, true)
        this.dismissAttached = true
    }

    public detachDismissListeners(): void {
        if (!this.dismissAttached || typeof document === 'undefined') {
            return
        }
        document.removeEventListener('pointerdown', this.handleDocumentPointerdown, true)
        this.dismissAttached = false
    }

    private readonly handleDocumentPointerdown = (event: PointerEvent): void => {
        if (!this.options.isOpen()) {
            return
        }
        const path = event.composedPath()
        if (!path.includes(this.host)) {
            this.options.onDismiss()
        }
    }
}
