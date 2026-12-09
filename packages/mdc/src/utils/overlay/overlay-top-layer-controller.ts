/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import type { IOverlayTopLayerCollaborator } from './overlay-types'

export interface IOverlayTopLayerControllerOptions {
    /** Returns the element carrying `popover="manual"`. */
    readonly getElement: () => HTMLElement | null | undefined
}

export class OverlayTopLayerController implements ReactiveController, IOverlayTopLayerCollaborator {
    private readonly options: IOverlayTopLayerControllerOptions

    public constructor(
        host: ReactiveControllerHost,
        options: IOverlayTopLayerControllerOptions,
    ) {
        this.options = options
        host.addController(this)
    }

    public hostDisconnected(): void {
        this.hide()
    }

    public isOpen(): boolean {
        const layer = this.options.getElement()
        if (!layer) {
            return false
        }
        try {
            return Boolean(layer.matches?.(':popover-open'))
        } catch {
            return false
        }
    }

    public show(): void {
        const layer = this.options.getElement()
        if (!layer || typeof layer.showPopover !== 'function') {
            return
        }
        try {
            if (layer.matches?.(':popover-open')) {
                return
            }
            layer.showPopover()
        } catch {
            // Ignore when element is detached or popover is unsupported in test environment.
        }
    }

    public hide(): void {
        const layer = this.options.getElement()
        if (!layer || typeof layer.hidePopover !== 'function') {
            return
        }
        try {
            if (!layer.matches?.(':popover-open')) {
                return
            }
            layer.hidePopover()
        } catch {
            // Ignore when element is already closed or detached.
        }
    }
}
