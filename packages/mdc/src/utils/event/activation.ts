/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

export interface ForwardActivationClickOptions {
    focusTarget?: HTMLElement | null
}

/**
 * Pure stateless predicate returning `true` when `event` is a direct,
 * non-retargeted click on a non-disabled, non-soft-disabled target.
 */
export function isActivationClick(event: Event): boolean {
    if (event.currentTarget !== event.target) {
        return false
    }

    if (event.composedPath()[0] !== event.target) {
        return false
    }

    const target = event.target as (EventTarget & { disabled?: boolean; softDisabled?: boolean }) | null
    if (!target || target.disabled || target.softDisabled) {
        return false
    }

    return true
}

/**
 * Dispatches a bubbling, non-composed `MouseEvent('click', { bubbles: true })`
 * to `target` and returns the dispatched event.
 */
export function dispatchActivationClick(target: HTMLElement): MouseEvent {
    const event = new MouseEvent('click', { bubbles: true })
    target.dispatchEvent(event)
    return event
}

/**
 * Forwards an activation click to `target` when `target` is non-null and
 * `isActivationClick(event)` is `true`. Optionally focuses `options.focusTarget`
 * before dispatching the activation click.
 */
export function forwardActivationClick(
    target: HTMLElement | null,
    event: Event,
    options?: ForwardActivationClickOptions,
): boolean {
    if (!target || !isActivationClick(event)) {
        return false
    }

    options?.focusTarget?.focus()
    dispatchActivationClick(target)
    return true
}
