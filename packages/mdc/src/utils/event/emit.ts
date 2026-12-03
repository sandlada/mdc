/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

export interface EmitEventOptions<TDetail = undefined> {
    detail?: TDetail
    bubbles?: boolean
    composed?: boolean
    cancelable?: boolean
}

type EventDetail<TEvent extends Event> = TEvent extends CustomEvent<infer TDetail> ? TDetail : undefined

export type TypedEmitOptions<TEvent extends Event> =
    undefined extends EventDetail<TEvent>
        ? [options?: EmitEventOptions<EventDetail<TEvent>>]
        : [options: Omit<EmitEventOptions<EventDetail<TEvent>>, 'detail'> & { detail: EventDetail<TEvent> }]

export type EventEmitter<EventMap extends { [K in keyof EventMap]: Event }> = <
    K extends keyof EventMap & string,
>(
    type: K,
    ...args: TypedEmitOptions<EventMap[K]>
) => boolean

/**
 * Dispatches a `CustomEvent` (when `options.detail !== undefined`) or `Event`
 * on `target` with defaults `{ bubbles: true, composed: true, cancelable: false }`.
 */
export function emitEvent<TDetail = undefined>(
    target: EventTarget,
    type: string,
    options?: EmitEventOptions<TDetail>,
): boolean {
    const bubbles = options?.bubbles ?? true
    const composed = options?.composed ?? true
    const cancelable = options?.cancelable ?? false
    const detail = options?.detail

    const event = detail !== undefined
        ? new CustomEvent(type, { detail, bubbles, composed, cancelable })
        : new Event(type, { bubbles, composed, cancelable })

    return target.dispatchEvent(event)
}

/**
 * Creates a typed event emitter bound to `target` that enforces event names
 * and `detail` payloads against `EventMap`.
 */
export function createEventEmitter<EventMap extends { [K in keyof EventMap]: Event }>(
    target: EventTarget,
): EventEmitter<EventMap> {
    return (type, ...args) => emitEvent(target, type, args[0] as EmitEventOptions<unknown>)
}
