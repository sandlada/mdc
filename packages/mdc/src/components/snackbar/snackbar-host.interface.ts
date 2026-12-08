/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { LitElement } from 'lit'
import {
    SnackbarPlacement,
    SnackbarResult,
    type SnackbarAnimationMode,
    type SnackbarDuration,
    type SnackbarVariant,
} from './snackbar.interface'

export { SnackbarPlacement, SnackbarResult }

/**
 * Options for showing a snackbar through the host or imperative service.
 */
export interface SnackbarShowOptions {
    /** Main text message to display. */
    message: string
    /** Optional action button text. */
    action?: string
    /** Optional Material Symbols icon name rendered in the `icon` slot. */
    icon?: string
    /** Optional screen placement override (used by `SnackbarService` / `showSnackbar` and `mdc-snackbar-show` event routing). */
    placement?: SnackbarPlacement
    /** Duration before auto-dismiss (preset or custom milliseconds). */
    duration?: SnackbarDuration | number
    /** Visual color variant. */
    variant?: SnackbarVariant
    /** Entrance/exit animation mode. */
    animationMode?: SnackbarAnimationMode
    /** Whether message allows multiple lines. */
    multiline?: boolean
    /** Places the action button on a separate line below the message. */
    actionOnNewLine?: boolean
    /** Allows horizontal swipe-to-dismiss gesture. */
    swipeToDismiss?: boolean
    /** Whether to show a close icon button. */
    hasCloseIcon?: boolean
    /** Optional coalescing tag. If an active or queued snackbar has the same tag, it is updated in place. */
    tag?: string
    /** If true, dismisses the currently visible snackbar immediately and shows this one next. */
    replace?: boolean
    /** Callback invoked when the action button is clicked. Return `false` synchronously to prevent auto-dismiss. */
    onAction?: () => void | boolean | Promise<void | boolean>
    /** Callback invoked when the snackbar closes with its close reason. */
    onClose?: (reason: SnackbarResult) => void
}

/**
 * Awaitable handle returned when showing a snackbar.
 * Resolves to {@link SnackbarResult} when closed, and provides imperative control methods.
 */
export interface ISnackbarRef extends Promise<SnackbarResult> {
    /** Unique identifier of the queued/active snackbar item. */
    readonly id: string
    /** Promise resolving when the snackbar closes. */
    readonly closed: Promise<SnackbarResult>
    /** Dismisses this snackbar (or removes it from queue if pending). */
    dismiss(reason?: SnackbarResult): void
    /** Updates this snackbar's options in place (and resets auto-hide timer if active). */
    update(patch: Partial<SnackbarShowOptions>): void
}

/**
 * Global configuration defaults for {@link SnackbarService} and `@sandlada/mdc/utils/snackbar`.
 */
export interface ISnackbarGlobalConfig {
    /** Default screen placement when not specified per call. */
    placement?: SnackbarPlacement
    /** Maximum number of simultaneously visible snackbars per managed host. */
    maxVisible?: number
    /** Default auto-hide duration. */
    duration?: SnackbarDuration | number
    /** Default visual color variant. */
    variant?: SnackbarVariant
    /** Default entrance/exit animation mode. */
    animationMode?: SnackbarAnimationMode
    /** Default swipe-to-dismiss behavior. */
    swipeToDismiss?: boolean
    /** Default close icon visibility. */
    hasCloseIcon?: boolean
}

/**
 * Internal queue item.
 */
export interface ISnackbarQueueItem {
    id: string
    options: SnackbarShowOptions
    resolve: (result: SnackbarResult) => void
}

/**
 * Detail payload for the `mdc-snackbar-show` event.
 */
export interface ISnackbarShowEventDetail extends SnackbarShowOptions {
    resolve?: (result: SnackbarResult) => void
}

/** Name of the event dispatched to request a snackbar display from any child element. */
export const MdcSnackbarShowEvent = 'mdc-snackbar-show'

/**
 * Snackbar Host component interface.
 */
export interface ISnackbarHost extends LitElement {
    /** Placement of the snackbar on the screen/container. */
    placement: SnackbarPlacement

    /** Maximum number of simultaneously visible snackbars (1 = strict MD3 sequential; >1 = stacked). */
    maxVisible: number

    /** Show a snackbar and return an awaitable handle with control methods. */
    show(
        options: SnackbarShowOptions | string,
        extraOptions?: Omit<SnackbarShowOptions, 'message'>,
    ): ISnackbarRef

    /** Dismiss a specific active or queued snackbar by `id` or `tag`. */
    dismiss(idOrTag: string, reason?: SnackbarResult): boolean

    /** Update an active or queued snackbar in place by `id` or `tag`. */
    updateItem(idOrTag: string, patch: Partial<SnackbarShowOptions>): boolean

    /** Dismiss currently showing snackbar. */
    dismissCurrent(reason?: SnackbarResult): void

    /** Dismiss all currently showing snackbars. */
    dismissAll(reason?: SnackbarResult): void

    /** Clear all queued snackbars. */
    clearQueue(): void
}
