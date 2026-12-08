/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { isServer } from 'lit'
import '../../components/snackbar/snackbar-host'
import { SnackbarService } from '../../components/snackbar/snackbar-service'
import type {
    ISnackbarGlobalConfig,
    ISnackbarRef,
    SnackbarShowOptions,
} from '../../components/snackbar/snackbar-host.interface'
import {
    SnackbarAnimationMode,
    SnackbarDuration,
    SnackbarPlacement,
    SnackbarResult,
    SnackbarVariant,
} from '../../components/snackbar/snackbar.interface'

export {
    SnackbarAnimationMode,
    SnackbarDuration,
    SnackbarPlacement,
    SnackbarResult,
    SnackbarVariant,
}
export type {
    ISnackbarGlobalConfig,
    ISnackbarRef,
    SnackbarShowOptions,
}

export type SnackbarShorthandOptions = Omit<SnackbarShowOptions, 'message' | 'variant'>

export type SnackbarPromiseMessage<T> =
    | string
    | Partial<SnackbarShowOptions>
    | ((value: T) => string | Partial<SnackbarShowOptions>)

export interface ISnackbarPromiseMessages<T = unknown> {
    loading: string | Partial<SnackbarShowOptions>
    success: SnackbarPromiseMessage<T>
    error: SnackbarPromiseMessage<unknown>
}

const assertBrowser = (): void => {
    if (isServer || typeof document === 'undefined' || !document.body) {
        throw new Error('Snackbar helpers require a browser document')
    }
}

const resolvePromisePatch = <T>(
    message: SnackbarPromiseMessage<T>,
    arg: T,
    defaultVariant?: SnackbarVariant,
): Partial<SnackbarShowOptions> => {
    const resolved = typeof message === 'function' ? message(arg) : message
    const patch: Partial<SnackbarShowOptions> = typeof resolved === 'string'
        ? { message: resolved }
        : { ...resolved }
    if (defaultVariant !== undefined && patch.variant === undefined) {
        patch.variant = defaultVariant
    }
    return patch
}

/**
 * Shows a snackbar through the matching document host, lazily mounting one when needed.
 * Returns an awaitable {@link ISnackbarRef} with `dismiss()` and `update()` controls.
 */
export function showSnackbar(
    options: SnackbarShowOptions | string,
    extraOptions?: Omit<SnackbarShowOptions, 'message'>,
): ISnackbarRef {
    assertBrowser()
    return SnackbarService.show(options, extraOptions)
}

/**
 * Configures global defaults for imperative snackbars (such as `placement`, `maxVisible`, `duration`).
 */
export function configureSnackbar(config: ISnackbarGlobalConfig): void {
    SnackbarService.configure(config)
}

/**
 * Resets global snackbar configuration defaults.
 */
export function resetSnackbarConfig(): void {
    SnackbarService.resetConfig()
}

/**
 * Dismisses a specific snackbar by `id` or `tag`, or the current snackbar if omitted.
 */
export function dismissSnackbar(idOrTag?: string, reason?: SnackbarResult): void {
    if (isServer || typeof document === 'undefined') return
    SnackbarService.dismiss(idOrTag, reason)
}

/**
 * Dismisses all currently active snackbars across all hosts.
 */
export function dismissAllSnackbars(reason?: SnackbarResult): void {
    if (isServer || typeof document === 'undefined') return
    SnackbarService.dismissAll(reason)
}

/**
 * Clears all queued snackbars across all hosts.
 */
export function clearSnackbarQueue(): void {
    if (isServer || typeof document === 'undefined') return
    SnackbarService.clearQueue()
}

/**
 * Tracks an async promise with a loading snackbar that updates in place on success or error.
 */
export async function showPromiseSnackbar<T>(
    promiseOrFactory: Promise<T> | (() => Promise<T>),
    messages: ISnackbarPromiseMessages<T>,
    options?: Omit<SnackbarShowOptions, 'message'>,
): Promise<T> {
    assertBrowser()
    const loadingPatch: Partial<SnackbarShowOptions> = typeof messages.loading === 'string'
        ? { message: messages.loading }
        : messages.loading

    const ref = showSnackbar({
        ...options,
        ...loadingPatch,
        message       : loadingPatch.message ?? '',
        duration      : SnackbarDuration.Indefinite,
        swipeToDismiss: false,
    })

    const targetPromise = typeof promiseOrFactory === 'function'
        ? promiseOrFactory()
        : promiseOrFactory

    try {
        const result = await targetPromise
        const successPatch = resolvePromisePatch(messages.success, result)
        ref.update({
            duration      : options?.duration ?? SnackbarDuration.Short,
            swipeToDismiss: options?.swipeToDismiss ?? true,
            ...successPatch,
        })
        return result
    } catch (error) {
        const errorPatch = resolvePromisePatch(messages.error, error, SnackbarVariant.Error)
        ref.update({
            duration      : options?.duration ?? SnackbarDuration.Short,
            swipeToDismiss: options?.swipeToDismiss ?? true,
            ...errorPatch,
        })
        throw error
    }
}

/**
 * Ergonomic imperative snackbar API namespace.
 */
export const snackbar = {
    show       : showSnackbar,
    error      : (message: string, options?: SnackbarShorthandOptions): ISnackbarRef =>
        showSnackbar(message, { ...options, variant: SnackbarVariant.Error }),
    primary    : (message: string, options?: SnackbarShorthandOptions): ISnackbarRef =>
        showSnackbar(message, { ...options, variant: SnackbarVariant.Primary }),
    secondary  : (message: string, options?: SnackbarShorthandOptions): ISnackbarRef =>
        showSnackbar(message, { ...options, variant: SnackbarVariant.Secondary }),
    tertiary   : (message: string, options?: SnackbarShorthandOptions): ISnackbarRef =>
        showSnackbar(message, { ...options, variant: SnackbarVariant.Tertiary }),
    surface    : (message: string, options?: SnackbarShorthandOptions): ISnackbarRef =>
        showSnackbar(message, { ...options, variant: SnackbarVariant.Surface }),
    promise    : showPromiseSnackbar,
    configure  : configureSnackbar,
    resetConfig: resetSnackbarConfig,
    dismiss    : dismissSnackbar,
    dismissAll : dismissAllSnackbars,
    clearQueue : clearSnackbarQueue,
} as const
