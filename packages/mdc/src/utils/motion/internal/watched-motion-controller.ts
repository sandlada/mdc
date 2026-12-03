/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { isServer, type ReactiveController, type ReactiveControllerHost } from 'lit'
import { subscribeToContentChanges, type IContentChanges } from './content-changes'
import { ContentMotion } from './content-motion'
import {
    evaluateWatch,
    hasWatchedValueChanged,
    readTargetContent,
    type ContentExtractor,
    type WatchInput,
} from './content-observer'

export interface WatchedMotionOptions<THost extends object = object> {
    target: () => HTMLElement | null
    watch?: WatchInput<THost>
    observeContent?: boolean
    readContent?: ContentExtractor
    attributeFilter?: readonly string[]
}

/**
 * Shared `ReactiveController` base for motion controllers that observe
 * host updates, light-DOM mutations, watched properties, and target content.
 */
export abstract class WatchedMotionController<
    THost extends ReactiveControllerHost & Element,
    TOptions extends WatchedMotionOptions<THost>,
> implements ReactiveController {
    protected readonly host: THost
    protected readonly options: TOptions
    protected readonly motion = new ContentMotion()
    protected content: IContentChanges | null = null
    private lastWatched: unknown = undefined
    private lastContent: string | null = null

    protected constructor(host: THost, options: TOptions) {
        this.host = host
        this.options = options
        host.addController(this)
    }

    public hostConnected(): void {
        if (isServer || this.content) return
        this.content = subscribeToContentChanges(
            () => this.onContentMutation(),
            this.options.attributeFilter
                ? { attributeFilter: this.options.attributeFilter }
                : undefined,
        )(this.host)
        this.onConnected()
    }

    public hostDisconnected(): void {
        this.content?.unsubscribe()
        this.content = null
        this.clearMotion()
        this.resetSnapshot()
        this.onDisconnected()
    }

    public hostUpdated(): void {
        if (!this.content) return
        this.onHostUpdated(this.content.pending)
    }

    protected onConnected(): void {}

    protected onDisconnected(): void {}

    protected abstract onContentMutation(): void

    protected abstract onHostUpdated(pending: boolean): void

    protected clearMotion(): void {
        this.motion.cancel()
    }

    protected resetSnapshot(): void {
        this.lastWatched = undefined
        this.lastContent = null
    }

    protected captureSnapshot(target: HTMLElement | null): void {
        if (this.options.watch !== undefined) {
            this.lastWatched = evaluateWatch(this.host, this.options.watch)
        }
        if (this.options.observeContent) {
            this.lastContent = target
                ? readTargetContent(target, this.options.readContent)
                : null
        }
    }

    protected hasSnapshotChanged(target: HTMLElement | null): boolean {
        let changed = false
        if (this.options.watch !== undefined) {
            const nextWatched = evaluateWatch(this.host, this.options.watch)
            if (hasWatchedValueChanged(this.lastWatched, nextWatched)) {
                this.lastWatched = nextWatched
                changed = true
            }
        }
        if (this.options.observeContent) {
            const nextContent = target
                ? readTargetContent(target, this.options.readContent)
                : null
            if (this.lastContent !== nextContent) {
                this.lastContent = nextContent
                changed = true
            }
        }
        return changed
    }
}
