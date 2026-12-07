/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { autoUpdate, computePosition, flip, offset, shift } from '@floating-ui/dom'
import { isServer, type ReactiveController, type ReactiveControllerHost } from 'lit'

export interface IDockedPositionHost extends ReactiveControllerHost, EventTarget {
    readonly isDockedOpen: boolean
    readonly hasOpenSubMenu: boolean
    getDockedAnchor(): HTMLElement | null
    getDockedMenu(): HTMLElement | null
    onDockedEscapeSubMenu(): void
    onDockedDismiss(): void
}

/**
 * Manages Floating UI positioning, outside-click dismissal, and Escape
 * handling for the docked date-picker overlay.
 */
export class DockedPositionController implements ReactiveController {
    private readonly host: IDockedPositionHost
    private cleanup?: () => void
    private listening = false

    public constructor(host: IDockedPositionHost) {
        this.host = host
        host.addController(this)
    }

    public hostDisconnected(): void {
        this.stop()
    }

    public start(): void {
        if (isServer) return
        const anchor = this.host.getDockedAnchor()
        const menu = this.host.getDockedMenu()
        if (!anchor || !menu) return
        this.stop()
        const update = async (): Promise<void> => {
            const currentAnchor = this.host.getDockedAnchor()
            const currentMenu = this.host.getDockedMenu()
            if (!currentAnchor || !currentMenu) return
            const { x, y } = await computePosition(currentAnchor, currentMenu, {
                placement: 'bottom-start',
                middleware: [offset(8), flip(), shift({ padding: 8 })],
            })
            Object.assign(currentMenu.style, { left: `${x}px`, top: `${y}px` })
        }
        this.cleanup = autoUpdate(anchor, menu, () => { void update() })
        document.addEventListener('pointerdown', this.handleOutsidePointerDown, true)
        document.addEventListener('keydown', this.handleKeydown, true)
        this.listening = true
    }

    public stop(): void {
        this.cleanup?.()
        this.cleanup = undefined
        if (!isServer && this.listening) {
            document.removeEventListener('pointerdown', this.handleOutsidePointerDown, true)
            document.removeEventListener('keydown', this.handleKeydown, true)
            this.listening = false
        }
    }

    private readonly handleOutsidePointerDown = (event: Event): void => {
        if (!this.host.isDockedOpen) return
        const path = event.composedPath()
        if (!path.includes(this.host)) {
            this.host.onDockedDismiss()
        }
    }

    private readonly handleKeydown = (event: KeyboardEvent): void => {
        if (!this.host.isDockedOpen || event.key !== 'Escape') return
        if (this.host.hasOpenSubMenu) {
            this.host.onDockedEscapeSubMenu()
            return
        }
        this.host.onDockedDismiss()
    }
}
