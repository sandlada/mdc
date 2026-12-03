/**
 * @license
 * Copyright 2023 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

const DispatchHooks = new WeakMap<Event, Array<() => void>>()
const ElementDispatchHookTypes = new WeakMap<Element, Set<string>>()

export interface OnAfterDispatchOptions {
    signal?: AbortSignal
}

/**
 * Add a hook for an event that is called after the event is dispatched and
 * propagates to other event listeners.
 *
 * This is useful for behaviors that need to check if an event is canceled.
 *
 * The callback is invoked synchronously, which allows for better integration
 * with synchronous platform APIs (like `<form>` or `<label>` clicking).
 *
 * Note: `setupDispatchHooks()` must be called on the element before adding any
 * other event listeners. Call it in the constructor of an element or
 * controller.
 */
export function afterDispatch(event: Event, callback: () => void): void {
    const hooks = DispatchHooks.get(event)
    if (!hooks) {
        throw new Error(`'${event.type}' event needs setupDispatchHooks().`)
    }

    hooks.push(callback)
}

/**
 * Sets up an element to add dispatch hooks to given event types. This must be
 * called before adding any event listeners that need to use dispatch hooks
 * like `afterDispatch()`.
 *
 * This function is safe to call multiple times with the same element or event
 * types. Call it in the constructor of elements, mixins, and controllers to
 * ensure it is set up before external listeners.
 */
export function setupDispatchHooks(
    element: Element,
    ...eventTypes: [string, ...string[]]
): void {
    let typesAlreadySetUp = ElementDispatchHookTypes.get(element)
    if (!typesAlreadySetUp) {
        typesAlreadySetUp = new Set()
        ElementDispatchHookTypes.set(element, typesAlreadySetUp)
    }

    for (const eventType of eventTypes) {
        // Don't register multiple dispatch hook listeners. A second registration
        // would lead to the second listener re-dispatching a re-dispatched event,
        // which can cause an infinite loop inside the other one.
        if (typesAlreadySetUp.has(eventType)) {
            continue
        }

        let isRedispatching = false
        element.addEventListener(
            eventType,
            (event: Event) => {
                if (isRedispatching) {
                    return
                }

                // Do not let the event propagate to any other listener (not just
                // bubbling listeners with `stopPropagation()`).
                event.stopImmediatePropagation()
                const eventCopy = Reflect.construct(event.constructor, [
                    event.type,
                    event,
                ]) as Event

                const hooks: Array<() => void> = []
                DispatchHooks.set(eventCopy, hooks)

                isRedispatching = true
                let dispatched = true
                try {
                    dispatched = element.dispatchEvent(eventCopy)
                } finally {
                    isRedispatching = false
                }

                if (!dispatched) {
                    event.preventDefault()
                }

                for (const hook of hooks) {
                    hook()
                }
            },
            {
                // Ensure this listener runs before other listeners.
                capture: true,
            },
        )

        typesAlreadySetUp.add(eventType)
    }
}

/**
 * Registers a listener for `type` on `element` that invokes `callback(event)`
 * synchronously after propagation completes. Idempotently sets up dispatch
 * hooks when `element` is an `Element`. Returns an unsubscribe function and
 * supports `AbortSignal`.
 */
export function onAfterDispatch(
    element: EventTarget,
    type: string,
    callback: (event: Event) => void,
    options?: OnAfterDispatchOptions,
): () => void {
    if (options?.signal?.aborted) {
        return () => {}
    }

    if (element instanceof Element) {
        setupDispatchHooks(element, type)
    }

    const listener = (event: Event) => {
        if (DispatchHooks.has(event)) {
            afterDispatch(event, () => callback(event))
        } else {
            callback(event)
        }
    }

    element.addEventListener(type, listener, { signal: options?.signal })

    return () => {
        element.removeEventListener(type, listener)
    }
}
