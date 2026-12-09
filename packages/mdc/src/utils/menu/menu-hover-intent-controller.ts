/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { hasMenuFocusWithin } from './internal/menu-dom'

const DefaultOpenDelayMs = 120
const DefaultCloseDelayMs = 220

export interface IMenuHoverIntentControllerOptions {
    readonly isOpen: () => boolean
    readonly isHiding?: () => boolean
    readonly isDisabled?: () => boolean
    readonly getOpenDelay?: () => number
    readonly getCloseDelay?: () => number
    readonly hasFocusWithin?: () => boolean
    readonly getContainerElement?: () => HTMLElement | null | undefined
    /**
     * When `false` (default, per Pitfall #13), clicking an already-open
     * non-hiding trigger does not toggle-close it. Set `true` for `ContextMenu`.
     */
    readonly toggleOnClick?: boolean
    readonly onOpen: () => void | Promise<void>
    readonly onClose: () => void | Promise<void>
}

/**
 * Coordinates submenu hover-intent open/close timers and trigger click handling
 * while enforcing Pitfall #13 focus-within guards and non-toggling trigger clicks.
 */
export class MenuHoverIntentController implements ReactiveController {
    private readonly host: ReactiveControllerHost | null
    private readonly options: IMenuHoverIntentControllerOptions

    private openTimer: ReturnType<typeof setTimeout> | null = null
    private closeTimer: ReturnType<typeof setTimeout> | null = null

    public constructor(
        host: ReactiveControllerHost | null,
        options: IMenuHoverIntentControllerOptions,
    ) {
        this.host = host
        this.options = options
        host?.addController(this)
    }

    public hostDisconnected(): void {
        this.cancel()
    }

    public scheduleOpen(): void {
        if (this.options.isDisabled?.()) {
            return
        }
        this.clearCloseTimer()
        if (this.options.isHiding?.()) {
            void this.options.onOpen()
            return
        }
        if (this.options.isOpen() || this.openTimer !== null) {
            return
        }
        const delay = this.resolveDelay(this.options.getOpenDelay?.() ?? DefaultOpenDelayMs, 'openDelay')
        this.openTimer = setTimeout(() => {
            this.openTimer = null
            if (!this.options.isDisabled?.()) {
                void this.options.onOpen()
            }
        }, delay)
    }

    public scheduleClose(): void {
        this.clearOpenTimer()
        if (!this.options.isOpen() || this.options.isHiding?.() || this.closeTimer !== null || this.hasFocusWithin()) {
            return
        }
        const delay = this.resolveDelay(this.options.getCloseDelay?.() ?? DefaultCloseDelayMs, 'closeDelay')
        this.closeTimer = setTimeout(() => {
            this.closeTimer = null
            if (!this.hasFocusWithin() && this.options.isOpen()) {
                void this.options.onClose()
            }
        }, delay)
    }

    public cancel(): void {
        this.clearOpenTimer()
        this.clearCloseTimer()
    }

    public readonly handlePointerEnter = (): void => {
        this.scheduleOpen()
    }

    public readonly handlePointerLeave = (): void => {
        this.scheduleClose()
    }

    public readonly handleFocusIn = (): void => {
        this.clearCloseTimer()
    }

    public readonly handleTriggerClick = (event?: Event): void => {
        if (this.options.isDisabled?.()) {
            event?.preventDefault()
            event?.stopPropagation()
            return
        }
        this.cancel()
        const isOpen = this.options.isOpen()
        const isHiding = this.options.isHiding?.() ?? false
        if (!isOpen || isHiding) {
            void this.options.onOpen()
            return
        }
        if (this.options.toggleOnClick === true) {
            void this.options.onClose()
        }
    }

    private hasFocusWithin(): boolean {
        if (this.options.hasFocusWithin) {
            return this.options.hasFocusWithin()
        }
        const container = this.options.getContainerElement?.() ?? this.host
        return hasMenuFocusWithin(container)
    }

    private resolveDelay(value: number, label: string): number {
        if (!Number.isFinite(value) || value < 0) {
            throw new Error(`[MenuHoverIntentController] ${label} must be a non-negative finite number, received ${value}.`)
        }
        return value
    }

    private clearOpenTimer(): void {
        if (this.openTimer !== null) {
            clearTimeout(this.openTimer)
            this.openTimer = null
        }
    }

    private clearCloseTimer(): void {
        if (this.closeTimer !== null) {
            clearTimeout(this.closeTimer)
            this.closeTimer = null
        }
    }
}
