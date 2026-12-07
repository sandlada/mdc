/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { customElement } from 'lit/decorators.js'
import { BaseSwipeToDismiss } from './internal/base-swipe-to-dismiss'

export * from './swipe-to-dismiss.interface'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-swipe-to-dismiss': MDCSwipeToDismiss
    }
}

/**
 * @element mdc-swipe-to-dismiss
 *
 * Material Design 3 / MD3 Expressive Swipe-to-Dismiss gesture container.
 *
 * Wraps list items, cards, or notifications to provide directional, RTL-aware
 * horizontal swipe dismissal with velocity-injected spring physics, cancelable
 * `swipe-dismiss` confirmation, optional height collapse, and programmatic
 * `dismiss()` / `reset()` (Undo) support.
 *
 * @slot - Default foreground content that slides horizontally.
 * @slot start-background - Background action revealed when swiping start-to-end.
 * @slot end-background - Background action revealed when swiping end-to-start.
 *
 * @fires swipe-start - Fired when horizontal swipe tracking engages.
 * @fires swipe-progress - Fired continuously during drag with offset, progress, and threshold state.
 * @fires swipe-dismiss - Cancelable event fired when a swipe crosses threshold; call `preventDefault()` to abort and spring back.
 * @fires swipe-dismissed - Non-cancelable event fired after slide-out and optional height collapse finish.
 * @fires swipe-reset - Fired after `reset()` restores the item to `'settled'`.
 *
 * @csspart container - Outer clipped swipe container.
 * @csspart background - Shared part on both directional background action layers.
 * @csspart start-background - Start-to-end directional background layer.
 * @csspart end-background - End-to-start directional background layer.
 * @csspart foreground - Draggable foreground content layer.
 *
 * @cssproperty --mdc-swipe-to-dismiss-container-shape-start-start - Start-start corner radius.
 * @cssproperty --mdc-swipe-to-dismiss-container-shape-start-end - Start-end corner radius.
 * @cssproperty --mdc-swipe-to-dismiss-container-shape-end-end - End-end corner radius.
 * @cssproperty --mdc-swipe-to-dismiss-container-shape-end-start - End-start corner radius.
 * @cssproperty --mdc-swipe-to-dismiss-start-background-color - Start-to-end background color.
 * @cssproperty --mdc-swipe-to-dismiss-start-content-color - Start-to-end foreground/icon color.
 * @cssproperty --mdc-swipe-to-dismiss-end-background-color - End-to-start background color.
 * @cssproperty --mdc-swipe-to-dismiss-end-content-color - End-to-start foreground/icon color.
 * @cssproperty --mdc-swipe-to-dismiss-background-padding-inline - Inline padding for background action slots.
 *
 * @version
 * Material Design 3
 */
@customElement('mdc-swipe-to-dismiss')
export class MDCSwipeToDismiss extends BaseSwipeToDismiss {}
