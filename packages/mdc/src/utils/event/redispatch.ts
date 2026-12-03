/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

/**
 * Re-dispatches an event from the provided element.
 *
 * Useful for forwarding non-composed events (such as `change`) from an
 * internal element out of a shadow root host.
 *
 * Aligns its return value with native `EventTarget.dispatchEvent`: returns
 * `true` if the event was not canceled, or `false` if canceled via
 * `preventDefault()`.
 */
export function redispatchEvent(element: Element, event: Event): boolean {
    if (event.bubbles && (!element.shadowRoot || event.composed)) {
        event.stopPropagation()
    }

    const copy = Reflect.construct(event.constructor, [event.type, event]) as Event
    const dispatched = element.dispatchEvent(copy)
    if (!dispatched) {
        event.preventDefault()
    }

    return dispatched
}
