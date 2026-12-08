/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Material Design 3 Snackbar Host component.
 *
 * Coordinates sequential or stacked display of snackbars, handling async promises,
 * tag-based coalescing, positioning, dismiss reasons, and event delegation.
 */
import { html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { customElement, property, state } from 'lit/decorators.js'
import { repeat } from 'lit/directives/repeat.js'
import '../icon/icon'
import './snackbar'
import type { MDCSnackbar } from './snackbar'
import {
    MdcSnackbarShowEvent,
    SnackbarPlacement,
    SnackbarResult,
    type ISnackbarHost,
    type ISnackbarQueueItem,
    type ISnackbarRef,
    type ISnackbarShowEventDetail,
    type SnackbarShowOptions,
} from './snackbar-host.interface'
import { SnackbarHostStyles } from './snackbar-host.style'
import {
    SnackbarAnimationMode,
    SnackbarDuration,
    SnackbarVariant,
    type ISnackbarCloseEventDetail,
} from './snackbar.interface'

export * from './snackbar-host.interface'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-snackbar-host': MDCSnackbarHost
    }
}

/**
 * @element mdc-snackbar-host
 *
 * Manages queued or stacked display of snackbars.
 *
 * @fires mdc-snackbar-show - Listens to bubbling snackbar show requests.
 *
 * @version
 * Material Design 3
 */
@customElement('mdc-snackbar-host')
export class MDCSnackbarHost extends LitElement implements ISnackbarHost {
    public static override styles = SnackbarHostStyles

    @property({ type: String, reflect: true })
    public placement: SnackbarPlacement = SnackbarPlacement.BottomCenter

    @property({ type: Boolean, reflect: true })
    public scoped: boolean = false

    @property({ type: Number, attribute: 'max-visible', reflect: true })
    public maxVisible: number = 1

    @state()
    protected activeItems: ISnackbarQueueItem[] = []

    private readonly queue: ISnackbarQueueItem[] = []
    private readonly activeResults = new Map<string, SnackbarResult>()
    private nextQueueTimer: ReturnType<typeof setTimeout> | null = null
    private isWindowListenerAttached: boolean = false

    public override connectedCallback(): void {
        super.connectedCallback()
        this.syncWindowShowListener()
    }

    public override disconnectedCallback(): void {
        super.disconnectedCallback()
        this.detachWindowShowListener()
        if (this.nextQueueTimer !== null) {
            clearTimeout(this.nextQueueTimer)
            this.nextQueueTimer = null
        }
        this.clearQueue()
    }

    protected override updated(changedProperties: PropertyValues<this>): void {
        if (changedProperties.has('scoped')) {
            this.syncWindowShowListener()
        }
    }

    private syncWindowShowListener(): void {
        if (typeof window === 'undefined') return
        if (this.scoped && this.isWindowListenerAttached) {
            window.removeEventListener(MdcSnackbarShowEvent, this.handleWindowShowEvent as EventListener)
            this.isWindowListenerAttached = false
        } else if (!this.scoped && !this.isWindowListenerAttached && this.isConnected) {
            window.addEventListener(MdcSnackbarShowEvent, this.handleWindowShowEvent as EventListener)
            this.isWindowListenerAttached = true
        }
    }

    private detachWindowShowListener(): void {
        if (typeof window === 'undefined' || !this.isWindowListenerAttached) return
        window.removeEventListener(MdcSnackbarShowEvent, this.handleWindowShowEvent as EventListener)
        this.isWindowListenerAttached = false
    }

    /**
     * Shows a snackbar message through the host.
     * - If `options.tag` matches an active or queued snackbar, updates it in place and resets its timer.
     * - If `maxVisible > 1`, stacks up to `maxVisible` snackbars simultaneously so each remains interactive.
     * - If `options.replace` is true and the visible slots are full, dismisses the oldest active snackbar.
     * Returns an awaitable {@link ISnackbarRef} that resolves when the snackbar closes and exposes `dismiss()` / `update()`.
     */
    public show(
        options: SnackbarShowOptions | string,
        extraOptions?: Omit<SnackbarShowOptions, 'message'>,
    ): ISnackbarRef {
        const normalizedOptions: SnackbarShowOptions = typeof options === 'string'
            ? { ...extraOptions, message: options }
            : options

        let resolvedId = ''

        const closedPromise = new Promise<SnackbarResult>((resolve) => {
            if (normalizedOptions.tag) {
                const activeMatch = this.activeItems.find((item) => item.options.tag === normalizedOptions.tag)
                if (activeMatch) {
                    resolvedId = activeMatch.id
                    activeMatch.options.onClose?.(SnackbarResult.Dismiss)
                    activeMatch.resolve(SnackbarResult.Dismiss)
                    activeMatch.options = normalizedOptions
                    activeMatch.resolve = resolve
                    this.requestUpdate()
                    void this.updateComplete.then(() => {
                        const el = this.shadowRoot?.querySelector<MDCSnackbar>(`mdc-snackbar[data-id="${activeMatch.id}"]`)
                        el?.resetAutoHideTimer()
                    })
                    return
                }

                const queuedMatch = this.queue.find((item) => item.options.tag === normalizedOptions.tag)
                if (queuedMatch) {
                    resolvedId = queuedMatch.id
                    queuedMatch.options.onClose?.(SnackbarResult.Dismiss)
                    queuedMatch.resolve(SnackbarResult.Dismiss)
                    queuedMatch.options = normalizedOptions
                    queuedMatch.resolve = resolve
                    return
                }
            }

            resolvedId = Math.random().toString(36).slice(2)
            const item: ISnackbarQueueItem = {
                id: resolvedId,
                options: normalizedOptions,
                resolve,
            }

            const limit = Math.max(1, this.maxVisible)
            if (normalizedOptions.replace && this.activeItems.length >= limit) {
                this.queue.unshift(item)
                this.dismissItem(this.activeItems[0].id, SnackbarResult.Dismiss)
            } else {
                this.queue.push(item)
                this.processQueue()
            }
        })

        return Object.assign(closedPromise, {
            id: resolvedId,
            closed: closedPromise,
            dismiss: (reason: SnackbarResult = SnackbarResult.Dismiss): void => {
                this.dismiss(resolvedId, reason)
            },
            update: (patch: Partial<SnackbarShowOptions>): void => {
                this.updateItem(resolvedId, patch)
            },
        })
    }

    /**
     * Dismisses a specific active or queued snackbar by `id` or `tag`.
     */
    public dismiss(idOrTag: string, reason: SnackbarResult = SnackbarResult.Dismiss): boolean {
        const activeMatch = this.activeItems.find((item) => item.id === idOrTag || item.options.tag === idOrTag)
        if (activeMatch) {
            this.dismissItem(activeMatch.id, reason)
            return true
        }

        const queuedIndex = this.queue.findIndex((item) => item.id === idOrTag || item.options.tag === idOrTag)
        if (queuedIndex !== -1) {
            const [removed] = this.queue.splice(queuedIndex, 1)
            removed.options.onClose?.(reason)
            removed.resolve(reason)
            return true
        }

        return false
    }

    /**
     * Updates an active or queued snackbar's options in place by `id` or `tag`.
     */
    public updateItem(idOrTag: string, patch: Partial<SnackbarShowOptions>): boolean {
        const activeMatch = this.activeItems.find((item) => item.id === idOrTag || item.options.tag === idOrTag)
        if (activeMatch) {
            activeMatch.options = { ...activeMatch.options, ...patch }
            this.requestUpdate()
            void this.updateComplete.then(() => {
                const el = this.shadowRoot?.querySelector<MDCSnackbar>(`mdc-snackbar[data-id="${activeMatch.id}"]`)
                el?.resetAutoHideTimer()
            })
            return true
        }

        const queuedMatch = this.queue.find((item) => item.id === idOrTag || item.options.tag === idOrTag)
        if (queuedMatch) {
            queuedMatch.options = { ...queuedMatch.options, ...patch }
            return true
        }

        return false
    }

    /**
     * Dismisses the oldest currently active snackbar.
     */
    public dismissCurrent(reason: SnackbarResult = SnackbarResult.Dismiss): void {
        if (this.activeItems.length === 0) return
        this.dismissItem(this.activeItems[0].id, reason)
    }

    /**
     * Dismisses all currently active snackbars.
     */
    public dismissAll(reason: SnackbarResult = SnackbarResult.Dismiss): void {
        for (const item of [...this.activeItems]) {
            this.dismissItem(item.id, reason)
        }
    }

    /**
     * Clears all queued snackbars in waiting.
     */
    public clearQueue(): void {
        while (this.queue.length > 0) {
            const item = this.queue.shift()
            if (item) {
                item.options.onClose?.(SnackbarResult.Dismiss)
                item.resolve(SnackbarResult.Dismiss)
            }
        }
    }

    protected override render(): TemplateResult {
        return html`
            <div class="container" part="container">
                ${repeat(
                    this.activeItems,
                    (item) => item.id,
                    (item) => {
                        const { options } = item
                        return html`
                            <mdc-snackbar
                                part="snackbar"
                                exportparts="container: snackbar-container, elevation: snackbar-elevation, elevation-surface: snackbar-elevation-surface, background: snackbar-background, body: snackbar-body, actions: snackbar-actions, icon: snackbar-icon, label: snackbar-label, action-button: snackbar-action-button, close-button: snackbar-close-button"
                                data-id=${item.id}
                                .open=${true}
                                .duration=${options.duration ?? SnackbarDuration.Short}
                                .variant=${options.variant ?? SnackbarVariant.InverseSurface}
                                .animationMode=${options.animationMode ?? SnackbarAnimationMode.Slide}
                                .multiline=${options.multiline ?? false}
                                .actionOnNewLine=${options.actionOnNewLine ?? false}
                                .swipeToDismiss=${options.swipeToDismiss ?? true}
                                .hasCloseIcon=${options.hasCloseIcon ?? false}
                                @snackbar-action=${(e: Event) => this.handleSnackbarAction(item.id, e)}
                                @snackbar-closed=${(e: CustomEvent<ISnackbarCloseEventDetail>) => this.handleSnackbarClosed(item.id, e)}
                            >
                                ${options.icon ? html`<mdc-icon slot="icon" .name=${options.icon}></mdc-icon>` : nothing}
                                ${options.message}
                                ${options.action ? html`<span slot="action">${options.action}</span>` : nothing}
                            </mdc-snackbar>
                        `
                    }
                )}
            </div>
        `
    }

    private dismissItem(id: string, reason: SnackbarResult): void {
        this.activeResults.set(id, reason)
        const snackbar = this.shadowRoot?.querySelector<MDCSnackbar>(`mdc-snackbar[data-id="${id}"]`)
        snackbar?.hide(reason)
    }

    private processQueue(): void {
        const limit = Math.max(1, this.maxVisible)
        if (this.activeItems.length >= limit || this.queue.length === 0) return

        const added: ISnackbarQueueItem[] = []
        while (this.activeItems.length + added.length < limit && this.queue.length > 0) {
            added.push(this.queue.shift()!)
        }
        if (added.length > 0) {
            this.activeItems = [...this.activeItems, ...added]
        }
    }

    private handleSnackbarAction(id: string, event: Event): void {
        const item = this.activeItems.find((entry) => entry.id === id)
        if (item?.options.onAction) {
            const outcome = item.options.onAction()
            if (outcome === false) {
                event.preventDefault()
                return
            }
        }
        this.activeResults.set(id, SnackbarResult.Action)
    }

    private handleSnackbarClosed(id: string, event: CustomEvent<ISnackbarCloseEventDetail>): void {
        const item = this.activeItems.find((entry) => entry.id === id)
        if (!item) return

        const result = this.activeResults.get(id) ?? event.detail?.reason ?? SnackbarResult.Timeout
        this.activeResults.delete(id)
        item.options.onClose?.(result)
        item.resolve(result)

        this.activeItems = this.activeItems.filter((entry) => entry.id !== id)

        if (this.queue.length > 0) {
            const delay = this.maxVisible <= 1 ? 100 : 0
            if (delay === 0) {
                this.processQueue()
            } else {
                if (this.nextQueueTimer !== null) {
                    clearTimeout(this.nextQueueTimer)
                }
                this.nextQueueTimer = setTimeout(() => {
                    this.nextQueueTimer = null
                    this.processQueue()
                }, delay)
            }
        }
    }

    private handleWindowShowEvent = (event: CustomEvent<ISnackbarShowEventDetail>): void => {
        if (this.scoped || event.defaultPrevented) return
        const { resolve: customResolve, ...options } = event.detail || {}
        if (!options.message) return
        if (options.placement && options.placement !== this.placement) return

        event.preventDefault()
        void this.show(options as SnackbarShowOptions).then((result) => {
            customResolve?.(result)
        })
    }
}
