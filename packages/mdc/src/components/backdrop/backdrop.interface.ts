/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { LitElement } from 'lit'

/**
 * Reason why `mdc-backdrop` was dismissed.
 */
export const BackdropDismissReasons = {
    BackdropClick: 'backdrop-click',
    Escape: 'escape',
    Programmatic: 'programmatic',
} as const
export type BackdropDismissReasons = (typeof BackdropDismissReasons)[keyof typeof BackdropDismissReasons]

/**
 * Detail payload for `close` and `closed` lifecycle events.
 */
export interface IMDCBackdropCloseDetail {
    readonly reason: BackdropDismissReasons
}

/**
 * Input attributes for `mdc-backdrop`.
 */
export interface IMDCBackdropAttributes {
    /** Whether the backdrop overlay is open. */
    open: boolean
    /** Renders a transparent scrim that still captures pointer events without dimming. */
    invisible: boolean
    /** Applies a backdrop-filter blur effect to the scrim (disabled when `invisible` or reduced transparency is active). */
    blurred: boolean
    /** Whether clicking on the scrim (outside slotted content) dismisses the backdrop. */
    dismissible: boolean
    /** Whether pressing the Escape key dismisses the backdrop. */
    dismissOnEscape: boolean
    /** Prevents background document scrolling while the backdrop is open. */
    lockScroll: boolean
    /** Skips enter and exit WAAPI animations. */
    quick: boolean
    /** Promotes the overlay into the browser Top Layer via `popover="manual"`. */
    topLayer: boolean
}

/**
 * DOM events map for `mdc-backdrop`.
 */
export interface IMDCBackdropEvents {
    /** Cancelable event fired before the backdrop opens. */
    'open': CustomEvent<void>
    /** Fired after the backdrop finishes opening. */
    'opened': CustomEvent<void>
    /** Cancelable event fired before the backdrop closes. */
    'close': CustomEvent<IMDCBackdropCloseDetail>
    /** Fired after the backdrop finishes closing. */
    'closed': CustomEvent<IMDCBackdropCloseDetail>
}

/**
 * Standalone Material Design 3 Backdrop overlay component contract.
 */
export interface IMDCBackdrop extends LitElement, IMDCBackdropAttributes {
    /** Opens the backdrop overlay. */
    show(): Promise<void>
    /** Closes the backdrop overlay. */
    hide(reason?: BackdropDismissReasons): Promise<void>
    /** Toggles the backdrop open state. */
    toggle(): Promise<void>
}
