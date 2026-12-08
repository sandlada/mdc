/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { isServer } from 'lit'
import './snackbar-host'
import type { MDCSnackbarHost } from './snackbar-host'
import type {
    ISnackbarGlobalConfig,
    ISnackbarRef,
    SnackbarShowOptions,
} from './snackbar-host.interface'
import {
    assertSnackbarPlacement,
    SnackbarPlacement,
    SnackbarResult,
} from './snackbar.interface'

class _SnackbarService {
    private config: ISnackbarGlobalConfig = {}
    private readonly hostsByPlacement = new Map<SnackbarPlacement, MDCSnackbarHost>()

    /**
     * Updates global default options for imperative snackbars.
     */
    public configure(config: ISnackbarGlobalConfig): void {
        if (config.placement !== undefined) {
            assertSnackbarPlacement(config.placement)
        }
        this.config = { ...this.config, ...config }
        if (config.maxVisible !== undefined) {
            for (const host of this.hostsByPlacement.values()) {
                if (host.isConnected) {
                    host.maxVisible = config.maxVisible
                }
            }
        }
    }

    /**
     * Resets global configuration defaults.
     */
    public resetConfig(): void {
        this.config = {}
    }

    /**
     * Returns the current global configuration snapshot.
     */
    public getConfig(): Readonly<ISnackbarGlobalConfig> {
        return { ...this.config }
    }

    /**
     * Finds an active non-scoped `<mdc-snackbar-host>` matching `placement` (or any non-scoped host when omitted),
     * or lazily creates one and appends it to `document.body`.
     */
    public getHost(placement?: SnackbarPlacement): MDCSnackbarHost | null {
        if (isServer || typeof document === 'undefined' || !document.body) return null

        const effectivePlacement = placement !== undefined
            ? assertSnackbarPlacement(placement)
            : this.config.placement

        if (effectivePlacement !== undefined) {
            const cached = this.hostsByPlacement.get(effectivePlacement)
            if (cached && cached.isConnected) {
                return cached
            }

            const existing = document.querySelector(
                `mdc-snackbar-host[placement="${effectivePlacement}"]:not([scoped])`
            )
            if (existing) {
                const host = existing as MDCSnackbarHost
                this.hostsByPlacement.set(effectivePlacement, host)
                return host
            }

            const host = document.createElement('mdc-snackbar-host')
            host.placement = effectivePlacement
            host.setAttribute('placement', effectivePlacement)
            if (this.config.maxVisible !== undefined) {
                host.maxVisible = this.config.maxVisible
            }
            document.body.appendChild(host)
            this.hostsByPlacement.set(effectivePlacement, host)
            return host
        }

        const existing = document.querySelector('mdc-snackbar-host:not([scoped])')
        if (existing) {
            return existing as MDCSnackbarHost
        }

        const defaultHost = this.hostsByPlacement.get(SnackbarPlacement.BottomCenter)
        if (defaultHost && defaultHost.isConnected) {
            return defaultHost
        }

        const host = document.createElement('mdc-snackbar-host')
        host.placement = SnackbarPlacement.BottomCenter
        if (this.config.maxVisible !== undefined) {
            host.maxVisible = this.config.maxVisible
        }
        document.body.appendChild(host)
        this.hostsByPlacement.set(SnackbarPlacement.BottomCenter, host)
        return host
    }

    /**
     * Shows a snackbar globally using the matching placement host (or default host).
     */
    public show(
        options: SnackbarShowOptions | string,
        extraOptions?: Omit<SnackbarShowOptions, 'message'>,
    ): ISnackbarRef {
        const rawOptions: SnackbarShowOptions = typeof options === 'string'
            ? { ...extraOptions, message: options }
            : options

        const mergedOptions: SnackbarShowOptions = {
            ...rawOptions,
            placement     : rawOptions.placement ?? this.config.placement,
            duration      : rawOptions.duration ?? this.config.duration,
            variant       : rawOptions.variant ?? this.config.variant,
            animationMode : rawOptions.animationMode ?? this.config.animationMode,
            swipeToDismiss: rawOptions.swipeToDismiss ?? this.config.swipeToDismiss,
            hasCloseIcon  : rawOptions.hasCloseIcon ?? this.config.hasCloseIcon,
        }

        const host = this.getHost(mergedOptions.placement)
        if (!host) {
            throw new Error('SnackbarService.show requires a browser document')
        }

        return host.show(mergedOptions)
    }

    /**
     * Dismisses a specific snackbar by `id` or `tag`, or the current snackbar if omitted.
     */
    public dismiss(idOrTag?: string, reason: SnackbarResult = SnackbarResult.Dismiss): void {
        if (idOrTag === undefined) {
            this.dismissCurrent(reason)
            return
        }
        for (const host of this.getAllHosts()) {
            host.dismiss(idOrTag, reason)
        }
    }

    /**
     * Dismisses the current snackbar globally.
     */
    public dismissCurrent(reason?: SnackbarResult): void {
        this.getHost()?.dismissCurrent(reason)
    }

    /**
     * Dismisses all active snackbars across all managed/document hosts.
     */
    public dismissAll(reason?: SnackbarResult): void {
        for (const host of this.getAllHosts()) {
            host.dismissAll(reason)
        }
    }

    /**
     * Clears all queued snackbars across all managed/document hosts.
     */
    public clearQueue(): void {
        for (const host of this.getAllHosts()) {
            host.clearQueue()
        }
    }

    private getAllHosts(): MDCSnackbarHost[] {
        if (isServer || typeof document === 'undefined') return []
        const hosts = new Set<MDCSnackbarHost>(
            document.querySelectorAll<MDCSnackbarHost>('mdc-snackbar-host:not([scoped])')
        )
        for (const host of this.hostsByPlacement.values()) {
            if (host.isConnected) {
                hosts.add(host)
            }
        }
        return Array.from(hosts)
    }
}

export const SnackbarService = new _SnackbarService()
