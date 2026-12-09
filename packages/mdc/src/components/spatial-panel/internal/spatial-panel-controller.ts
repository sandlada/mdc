/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import {
    SpatialPanelMoveEvent,
    SpatialPanelResizeEvent,
    SpatialPanelXrChangeEvent,
    type IXRSessionLike,
    type IXRSystemLike,
    type SpatialDomOverlayType,
} from '../spatial-panel.interface'

export type ResizeCorner = 'nw' | 'ne' | 'sw' | 'se'

export interface ISpatialPanelControllerHost extends ReactiveControllerHost, HTMLElement {
    x: number
    y: number
    width: number | null
    height: number | null
    minWidth: number
    minHeight: number
    maxWidth: number
    maxHeight: number
    movable: boolean
    resizable: boolean
    xrActive: boolean
    domOverlayType: SpatialDomOverlayType | null
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max)
}

export class SpatialPanelController implements ReactiveController {
    public xrSupported: boolean = false

    private readonly host: ISpatialPanelControllerHost
    private currentSession: IXRSessionLike | null = null

    private dragStartPointerX: number = 0
    private dragStartPointerY: number = 0
    private dragStartX: number = 0
    private dragStartY: number = 0
    private activeDragPointerId: number | null = null

    private resizeCorner: ResizeCorner = 'se'
    private resizeStartPointerX: number = 0
    private resizeStartPointerY: number = 0
    private resizeStartWidth: number = 0
    private resizeStartHeight: number = 0
    private resizeStartX: number = 0
    private resizeStartY: number = 0
    private activeResizePointerId: number | null = null

    private readonly boundSessionEnd = (): void => {
        this.attachSession(null)
    }

    public constructor(host: ISpatialPanelControllerHost) {
        this.host = host
        host.addController(this)
    }

    public get session(): IXRSessionLike | null {
        return this.currentSession
    }

    public hostConnected(): void {
        void this.probeXrSupport()
    }

    public hostDisconnected(): void {
        this.cleanupSessionListener()
        this.endMove()
        this.endResize()
    }

    public attachSession(session: IXRSessionLike | null): void {
        if (this.currentSession === session) {
            return
        }

        this.cleanupSessionListener()
        this.currentSession = session

        if (session) {
            session.addEventListener('end', this.boundSessionEnd)
            this.host.xrActive = true
            this.host.domOverlayType = session.domOverlayState?.type ?? null
        } else {
            this.host.xrActive = false
            this.host.domOverlayType = null
        }

        this.host.requestUpdate()
        this.host.dispatchEvent(
            new CustomEvent(SpatialPanelXrChangeEvent, {
                bubbles: true,
                composed: true,
                detail: {
                    xrActive: this.host.xrActive,
                    domOverlayType: this.host.domOverlayType,
                    session: this.currentSession,
                },
            }),
        )
    }

    public startMove(event: PointerEvent): void {
        if (!this.host.movable || event.button !== 0) {
            return
        }

        event.preventDefault()
        event.stopPropagation()

        const target = event.currentTarget as HTMLElement | null
        target?.setPointerCapture?.(event.pointerId)

        this.activeDragPointerId = event.pointerId
        this.dragStartPointerX = event.clientX
        this.dragStartPointerY = event.clientY
        this.dragStartX = this.host.x
        this.dragStartY = this.host.y
        this.host.setAttribute('dragging', '')

        window.addEventListener('pointermove', this.boundPointerMove)
        window.addEventListener('pointerup', this.boundPointerUp)
        window.addEventListener('pointercancel', this.boundPointerUp)
    }

    public handleMoveKeyDown(event: KeyboardEvent): void {
        if (!this.host.movable) {
            return
        }

        const step = event.shiftKey ? 24 : 8
        let dx = 0
        let dy = 0

        switch (event.key) {
            case 'ArrowLeft':
                dx = -step
                break
            case 'ArrowRight':
                dx = step
                break
            case 'ArrowUp':
                dy = -step
                break
            case 'ArrowDown':
                dy = step
                break
            default:
                return
        }

        event.preventDefault()
        this.host.x += dx
        this.host.y += dy
        this.dispatchMove()
    }

    public startResize(corner: ResizeCorner, event: PointerEvent): void {
        if (!this.host.resizable || event.button !== 0) {
            return
        }

        event.preventDefault()
        event.stopPropagation()

        const target = event.currentTarget as HTMLElement | null
        target?.setPointerCapture?.(event.pointerId)

        const rect = this.host.getBoundingClientRect()
        this.activeResizePointerId = event.pointerId
        this.resizeCorner = corner
        this.resizeStartPointerX = event.clientX
        this.resizeStartPointerY = event.clientY
        this.resizeStartWidth = this.host.width ?? (rect.width || this.host.minWidth)
        this.resizeStartHeight = this.host.height ?? (rect.height || this.host.minHeight)
        this.resizeStartX = this.host.x
        this.resizeStartY = this.host.y
        this.host.setAttribute('resizing', '')

        window.addEventListener('pointermove', this.boundResizeMove)
        window.addEventListener('pointerup', this.boundResizeUp)
        window.addEventListener('pointercancel', this.boundResizeUp)
    }

    private readonly boundPointerMove = (event: PointerEvent): void => {
        if (this.activeDragPointerId !== event.pointerId) {
            return
        }

        this.host.x = this.dragStartX + (event.clientX - this.dragStartPointerX)
        this.host.y = this.dragStartY + (event.clientY - this.dragStartPointerY)
        this.dispatchMove()
    }

    private readonly boundPointerUp = (event: PointerEvent): void => {
        if (this.activeDragPointerId !== event.pointerId) {
            return
        }
        this.endMove()
    }

    private readonly boundResizeMove = (event: PointerEvent): void => {
        if (this.activeResizePointerId !== event.pointerId) {
            return
        }

        const dx = event.clientX - this.resizeStartPointerX
        const dy = event.clientY - this.resizeStartPointerY

        let nextWidth = this.resizeStartWidth
        let nextHeight = this.resizeStartHeight
        let nextX = this.resizeStartX
        let nextY = this.resizeStartY

        if (this.resizeCorner === 'se' || this.resizeCorner === 'ne') {
            nextWidth = clamp(this.resizeStartWidth + dx, this.host.minWidth, this.host.maxWidth)
        } else {
            const clampedWidth = clamp(this.resizeStartWidth - dx, this.host.minWidth, this.host.maxWidth)
            nextX = this.resizeStartX + (this.resizeStartWidth - clampedWidth)
            nextWidth = clampedWidth
        }

        if (this.resizeCorner === 'se' || this.resizeCorner === 'sw') {
            nextHeight = clamp(this.resizeStartHeight + dy, this.host.minHeight, this.host.maxHeight)
        } else {
            const clampedHeight = clamp(this.resizeStartHeight - dy, this.host.minHeight, this.host.maxHeight)
            nextY = this.resizeStartY + (this.resizeStartHeight - clampedHeight)
            nextHeight = clampedHeight
        }

        this.host.width = Math.round(nextWidth)
        this.host.height = Math.round(nextHeight)

        if (nextX !== this.host.x || nextY !== this.host.y) {
            this.host.x = Math.round(nextX)
            this.host.y = Math.round(nextY)
            this.dispatchMove()
        }

        this.dispatchResize()
    }

    private readonly boundResizeUp = (event: PointerEvent): void => {
        if (this.activeResizePointerId !== event.pointerId) {
            return
        }
        this.endResize()
    }

    private endMove(): void {
        if (this.activeDragPointerId === null) {
            return
        }
        this.activeDragPointerId = null
        this.host.removeAttribute('dragging')
        window.removeEventListener('pointermove', this.boundPointerMove)
        window.removeEventListener('pointerup', this.boundPointerUp)
        window.removeEventListener('pointercancel', this.boundPointerUp)
    }

    private endResize(): void {
        if (this.activeResizePointerId === null) {
            return
        }
        this.activeResizePointerId = null
        this.host.removeAttribute('resizing')
        window.removeEventListener('pointermove', this.boundResizeMove)
        window.removeEventListener('pointerup', this.boundResizeUp)
        window.removeEventListener('pointercancel', this.boundResizeUp)
    }

    private dispatchMove(): void {
        this.host.dispatchEvent(
            new CustomEvent(SpatialPanelMoveEvent, {
                bubbles: true,
                composed: true,
                detail: { x: this.host.x, y: this.host.y },
            }),
        )
    }

    private dispatchResize(): void {
        if (this.host.width === null || this.host.height === null) {
            return
        }
        this.host.dispatchEvent(
            new CustomEvent(SpatialPanelResizeEvent, {
                bubbles: true,
                composed: true,
                detail: { width: this.host.width, height: this.host.height },
            }),
        )
    }

    private cleanupSessionListener(): void {
        this.currentSession?.removeEventListener('end', this.boundSessionEnd)
    }

    private async probeXrSupport(): Promise<void> {
        const xr = (globalThis.navigator as { xr?: IXRSystemLike } | undefined)?.xr
        if (!xr || typeof xr.isSessionSupported !== 'function') {
            this.xrSupported = false
            return
        }

        try {
            const arSupported = await xr.isSessionSupported('immersive-ar')
            if (arSupported) {
                this.xrSupported = true
                return
            }
            this.xrSupported = await xr.isSessionSupported('immersive-vr')
        } catch {
            this.xrSupported = false
        }
    }
}
