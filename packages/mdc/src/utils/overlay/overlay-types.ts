/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

export const OverlayPlacements = {
    Top: 'top',
    TopStart: 'top-start',
    TopEnd: 'top-end',
    Bottom: 'bottom',
    BottomStart: 'bottom-start',
    BottomEnd: 'bottom-end',
    Left: 'left',
    LeftStart: 'left-start',
    LeftEnd: 'left-end',
    Right: 'right',
    RightStart: 'right-start',
    RightEnd: 'right-end',
} as const
export type OverlayPlacements = (typeof OverlayPlacements)[keyof typeof OverlayPlacements]

export const OverlayDismissReasons = {
    OutsideClick: 'outside-click',
    Escape: 'escape',
    FocusOut: 'focus-out',
    AnchorClick: 'anchor-click',
    PointerLeave: 'pointer-leave',
    Scroll: 'scroll',
    Programmatic: 'programmatic',
    Exclusive: 'exclusive',
} as const
export type OverlayDismissReasons = (typeof OverlayDismissReasons)[keyof typeof OverlayDismissReasons]

export const OverlayPresencePhases = {
    Closed: 'closed',
    Mounting: 'mounting',
    Placed: 'placed',
    Entering: 'entering',
    Open: 'open',
    Closing: 'closing',
} as const
export type OverlayPresencePhases = (typeof OverlayPresencePhases)[keyof typeof OverlayPresencePhases]

export type OverlayDirection = 'top' | 'bottom' | 'left' | 'right'

export interface IOverlayTreeCollaborator {
    readonly overlayId: string
    markOpen(): Promise<void>
    markClosed(reason?: OverlayDismissReasons): Promise<void>
    setCloseHandler?(handler: (reason: OverlayDismissReasons) => Promise<void> | void): void
    isRegisteredOpen?(): boolean
}

export interface IOverlayTopLayerCollaborator {
    show(): void
    hide(): void
}

export interface IOverlayPositioningCollaborator {
    start(): void
    stop(): void
    update(): Promise<void>
    isTracking?(): boolean
    setVirtualPoint?(x: number, y: number): void
    clearVirtualPoint?(): void
}

export interface IOverlayDismissalCollaborator {
    attach(): void
    detach(): void
}

export interface IOverlayFocusReturnCollaborator {
    capture(): void
    restore(reason: OverlayDismissReasons): void
    clear?(): void
}

export interface IOverlayAnimateContext {
    readonly generation?: number
}

export interface IOverlayAnimatorCollaborator {
    animate(mode: 'open' | 'close', context?: IOverlayAnimateContext): Promise<void>
    stop(): void
    shouldAnimate?(mode: 'open' | 'close'): boolean
}
