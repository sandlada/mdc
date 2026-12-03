/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
interface IContentChanges {
    readonly pending: boolean
    unsubscribe(): void
}

interface IContentChangeOptions {
    attributeFilter?: readonly string[]
}

interface ISubscriber {
    readonly callback: () => void
    readonly attributeFilter: ReadonlySet<string> | null
    dirty: boolean
}

interface IHostChanges {
    readonly subscribers: Set<ISubscriber>
    readonly observer: MutationObserver
    frame: number | null
}

const IgnoredAttributes = new Set(['style', 'class'])
const HostChanges = new WeakMap<Element, IHostChanges>()

const isMutationRelevant = (
    mutation: MutationRecord,
    attributeFilter: ReadonlySet<string> | null,
): boolean => {
    if (mutation.type !== 'attributes') return true
    const attr = mutation.attributeName
    if (!attr) return false
    if (attributeFilter) return attributeFilter.has(attr)
    return !IgnoredAttributes.has(attr)
}

const observe = (host: Element): IHostChanges => {
    const changes: IHostChanges = {
        subscribers: new Set(),
        observer: new MutationObserver((mutations) => {
            let anyDirty = false
            for (const subscriber of changes.subscribers) {
                if (mutations.some((m) => isMutationRelevant(m, subscriber.attributeFilter))) {
                    subscriber.dirty = true
                    anyDirty = true
                }
            }
            if (!anyDirty || changes.frame !== null) return
            changes.frame = requestAnimationFrame(() => {
                changes.frame = null
                for (const subscriber of changes.subscribers) {
                    if (!subscriber.dirty) continue
                    subscriber.dirty = false
                    subscriber.callback()
                }
            })
        }),
        frame: null,
    }
    changes.observer.observe(host, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
    })
    HostChanges.set(host, changes)
    return changes
}

export const subscribeToContentChanges = (
    callback: () => void,
    options?: IContentChangeOptions,
) => (host: Element): IContentChanges => {
    const changes = HostChanges.get(host) ?? observe(host)
    const subscriber: ISubscriber = {
        callback,
        attributeFilter: options?.attributeFilter ? new Set(options.attributeFilter) : null,
        dirty: false,
    }
    changes.subscribers.add(subscriber)

    return {
        get pending(): boolean {
            return changes.frame !== null
        },
        unsubscribe(): void {
            if (!changes.subscribers.delete(subscriber) || changes.subscribers.size > 0) return
            changes.observer.disconnect()
            if (changes.frame !== null) cancelAnimationFrame(changes.frame)
            changes.frame = null
            HostChanges.delete(host)
        },
    }
}

export type { IContentChangeOptions, IContentChanges }
