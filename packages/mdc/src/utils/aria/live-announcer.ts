/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { isServer } from 'lit'

export const LiveAnnouncerPoliteness = {
    Polite: 'polite',
    Assertive: 'assertive',
} as const

export type LiveAnnouncerPoliteness = (typeof LiveAnnouncerPoliteness)[keyof typeof LiveAnnouncerPoliteness]

export interface ILiveAnnouncer {
    announce(message: string, politeness?: LiveAnnouncerPoliteness, clearDelayMs?: number): void
    clear(): void
    destroy(): void
}

interface IRegionSlot {
    element: HTMLElement | null
    clearTimer: ReturnType<typeof setTimeout> | null
    rafId: number | null
    fallbackTimer: ReturnType<typeof setTimeout> | null
    pendingMessage: string | null
}

const ValidPoliteness = new Set<string>([
    LiveAnnouncerPoliteness.Polite,
    LiveAnnouncerPoliteness.Assertive,
])

const createRegionSlot = (): IRegionSlot => ({
    element: null,
    clearTimer: null,
    rafId: null,
    fallbackTimer: null,
    pendingMessage: null,
})

const applyVisuallyHiddenStyles = (element: HTMLElement): void => {
    element.style.position = 'absolute'
    element.style.width = '1px'
    element.style.height = '1px'
    element.style.padding = '0'
    element.style.margin = '-1px'
    element.style.overflow = 'hidden'
    element.style.clip = 'rect(0, 0, 0, 0)'
    element.style.clipPath = 'inset(50%)'
    element.style.whiteSpace = 'nowrap'
    element.style.border = '0'
}

const canUseDom = (): boolean => {
    return !isServer && typeof document !== 'undefined' && Boolean(document.body)
}

const cancelPendingDelivery = (slot: IRegionSlot): void => {
    if (slot.rafId !== null) {
        if (typeof cancelAnimationFrame === 'function') {
            cancelAnimationFrame(slot.rafId)
        }
        slot.rafId = null
    }
    if (slot.fallbackTimer !== null) {
        clearTimeout(slot.fallbackTimer)
        slot.fallbackTimer = null
    }
    slot.pendingMessage = null
}

const cancelClearTimer = (slot: IRegionSlot): void => {
    if (slot.clearTimer !== null) {
        clearTimeout(slot.clearTimer)
        slot.clearTimer = null
    }
}

const scheduleNextFrame = (slot: IRegionSlot, callback: () => void): void => {
    if (typeof requestAnimationFrame === 'function') {
        slot.rafId = requestAnimationFrame(() => {
            slot.rafId = null
            callback()
        })
        return
    }
    slot.fallbackTimer = setTimeout(() => {
        slot.fallbackTimer = null
        callback()
    }, 0)
}

class _LiveAnnouncer implements ILiveAnnouncer {
    private readonly slots: Record<LiveAnnouncerPoliteness, IRegionSlot> = {
        polite: createRegionSlot(),
        assertive: createRegionSlot(),
    }

    public announce(
        message: string,
        politeness: LiveAnnouncerPoliteness = LiveAnnouncerPoliteness.Polite,
        clearDelayMs?: number,
    ): void {
        if (typeof message !== 'string') {
            throw new Error('LiveAnnouncer message must be a string')
        }
        if (!ValidPoliteness.has(politeness)) {
            throw new Error(`Invalid LiveAnnouncer politeness "${String(politeness)}". Expected "polite" or "assertive".`)
        }
        if (clearDelayMs !== undefined && (!Number.isFinite(clearDelayMs) || clearDelayMs < 0)) {
            throw new Error(`Invalid clearDelayMs "${String(clearDelayMs)}". Expected a non-negative finite number.`)
        }

        if (!canUseDom()) {
            return
        }

        const normalized = message.trim()
        if (!normalized) {
            return
        }

        const slot = this.slots[politeness]
        const region = this.ensureRegion(politeness)
        if (!region) {
            return
        }

        const isRepeated = region.textContent === normalized || slot.pendingMessage === normalized
        cancelPendingDelivery(slot)
        cancelClearTimer(slot)

        const applyMessage = (): void => {
            slot.pendingMessage = null
            if (!region.isConnected) {
                return
            }
            region.textContent = normalized
            if (clearDelayMs !== undefined && clearDelayMs > 0) {
                slot.clearTimer = setTimeout(() => {
                    slot.clearTimer = null
                    if (region.isConnected) {
                        region.textContent = ''
                    }
                }, clearDelayMs)
            }
        }

        if (isRepeated) {
            // Clear first so assistive technologies detect a fresh live-region mutation on the next frame.
            region.textContent = ''
            slot.pendingMessage = normalized
            scheduleNextFrame(slot, applyMessage)
            return
        }

        applyMessage()
    }

    public clear(): void {
        for (const politeness of [LiveAnnouncerPoliteness.Polite, LiveAnnouncerPoliteness.Assertive] as const) {
            const slot = this.slots[politeness]
            cancelPendingDelivery(slot)
            cancelClearTimer(slot)
            if (slot.element) {
                slot.element.textContent = ''
            }
        }
    }

    public destroy(): void {
        this.clear()
        for (const politeness of [LiveAnnouncerPoliteness.Polite, LiveAnnouncerPoliteness.Assertive] as const) {
            const slot = this.slots[politeness]
            if (slot.element) {
                slot.element.remove()
                slot.element = null
            }
        }
    }

    private ensureRegion(politeness: LiveAnnouncerPoliteness): HTMLElement | null {
        if (!canUseDom()) {
            return null
        }

        const slot = this.slots[politeness]
        if (slot.element && slot.element.isConnected && document.body.contains(slot.element)) {
            return slot.element
        }

        const existing = document.body.querySelector<HTMLElement>(`[data-mdc-live-announcer="${politeness}"]`)
        if (existing) {
            slot.element = existing
            return existing
        }

        const region = document.createElement('div')
        region.setAttribute('data-mdc-live-announcer', politeness)
        region.setAttribute('aria-live', politeness)
        region.setAttribute('aria-atomic', 'true')
        region.setAttribute('role', politeness === LiveAnnouncerPoliteness.Assertive ? 'alert' : 'status')
        applyVisuallyHiddenStyles(region)
        document.body.appendChild(region)

        slot.element = region
        return region
    }
}

/**
 * Shared singleton screen-reader live region announcer.
 */
export const LiveAnnouncer: ILiveAnnouncer = new _LiveAnnouncer()

/**
 * Announces a message to assistive technologies via the shared `LiveAnnouncer` singleton.
 */
export const announce = (
    message: string,
    politeness: LiveAnnouncerPoliteness = LiveAnnouncerPoliteness.Polite,
    clearDelayMs?: number,
): void => {
    LiveAnnouncer.announce(message, politeness, clearDelayMs)
}

/**
 * Clears any pending or displayed announcements in all `LiveAnnouncer` regions.
 */
export const clearAnnouncements = (): void => {
    LiveAnnouncer.clear()
}

/**
 * Removes all `LiveAnnouncer` DOM containers and cancels pending timers.
 */
export const destroyLiveAnnouncer = (): void => {
    LiveAnnouncer.destroy()
}
