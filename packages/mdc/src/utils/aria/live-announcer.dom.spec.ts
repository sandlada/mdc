// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
    announce,
    clearAnnouncements,
    destroyLiveAnnouncer,
    LiveAnnouncer,
    LiveAnnouncerPoliteness,
} from './index'

describe('LiveAnnouncer (DOM)', () => {
    beforeEach(() => {
        destroyLiveAnnouncer()
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.restoreAllMocks()
        destroyLiveAnnouncer()
        document.body.innerHTML = ''
    })

    it('creates visually-hidden polite and assertive live regions on document.body and reuses them', () => {
        announce('First polite update')

        const politeRegions = document.body.querySelectorAll('[aria-live="polite"]')
        expect(politeRegions.length).toBe(1)
        const polite = politeRegions[0] as HTMLElement
        expect(polite.getAttribute('role')).toBe('status')
        expect(polite.getAttribute('aria-atomic')).toBe('true')
        expect(polite.textContent).toBe('First polite update')
        expect(polite.style.position).toBe('absolute')
        expect(polite.style.width).toBe('1px')
        expect(polite.style.height).toBe('1px')
        expect(polite.style.overflow).toBe('hidden')

        announce('Urgent error', LiveAnnouncerPoliteness.Assertive)

        const assertiveRegions = document.body.querySelectorAll('[aria-live="assertive"]')
        expect(assertiveRegions.length).toBe(1)
        const assertive = assertiveRegions[0] as HTMLElement
        expect(assertive.getAttribute('role')).toBe('alert')
        expect(assertive.getAttribute('aria-atomic')).toBe('true')
        expect(assertive.textContent).toBe('Urgent error')

        // Subsequent announcements reuse the same containers
        announce('Second polite update')
        expect(document.body.querySelectorAll('[aria-live="polite"]').length).toBe(1)
        expect(polite.textContent).toBe('Second polite update')
    })

    it('ignores empty or whitespace-only messages', () => {
        announce('')
        announce('   \n\t  ')
        expect(document.body.querySelector('[aria-live="polite"]')).toBeNull()
        expect(document.body.querySelector('[aria-live="assertive"]')).toBeNull()
    })

    it('re-announces rapid repeated identical messages by clearing then setting on next frame', () => {
        vi.useFakeTimers()

        announce('Page 2 of 5')
        const polite = document.body.querySelector('[aria-live="polite"]') as HTMLElement
        expect(polite.textContent).toBe('Page 2 of 5')

        // Repeating the identical text clears immediately and schedules RAF re-application
        announce('Page 2 of 5')
        expect(polite.textContent).toBe('')

        vi.runAllTimers()
        expect(polite.textContent).toBe('Page 2 of 5')
    })

    it('falls back to setTimeout when requestAnimationFrame is unavailable for repeated messages', () => {
        vi.useFakeTimers()
        const originalRaf = globalThis.requestAnimationFrame
        const originalCancelRaf = globalThis.cancelAnimationFrame
        try {
            // @ts-expect-error simulating environment without RAF
            globalThis.requestAnimationFrame = undefined
            // @ts-expect-error simulating environment without cancelAnimationFrame
            globalThis.cancelAnimationFrame = undefined

            announce('Same text')
            const polite = document.body.querySelector('[aria-live="polite"]') as HTMLElement
            expect(polite.textContent).toBe('Same text')

            announce('Same text')
            expect(polite.textContent).toBe('')

            vi.runAllTimers()
            expect(polite.textContent).toBe('Same text')
        } finally {
            globalThis.requestAnimationFrame = originalRaf
            globalThis.cancelAnimationFrame = originalCancelRaf
        }
    })

    it('cancels pending repeated announcement if a different message arrives before next frame', () => {
        vi.useFakeTimers()

        announce('Alpha')
        announce('Alpha')
        const polite = document.body.querySelector('[aria-live="polite"]') as HTMLElement
        expect(polite.textContent).toBe('')

        announce('Beta')
        expect(polite.textContent).toBe('Beta')

        vi.runAllTimers()
        expect(polite.textContent).toBe('Beta')
    })

    it('auto-clears announcement after clearDelayMs and resets timer on new announcement', () => {
        vi.useFakeTimers()

        announce('Temporary status', 'polite', 300)
        const polite = document.body.querySelector('[aria-live="polite"]') as HTMLElement
        expect(polite.textContent).toBe('Temporary status')

        vi.advanceTimersByTime(200)
        expect(polite.textContent).toBe('Temporary status')

        announce('Updated status', 'polite', 400)
        expect(polite.textContent).toBe('Updated status')

        vi.advanceTimersByTime(250)
        expect(polite.textContent).toBe('Updated status')

        vi.advanceTimersByTime(150)
        expect(polite.textContent).toBe('')
    })

    it('clearAnnouncements() clears text and pending timers; destroyLiveAnnouncer() removes containers', () => {
        vi.useFakeTimers()

        LiveAnnouncer.announce('Polite one')
        LiveAnnouncer.announce('Assertive one', 'assertive')
        const polite = document.body.querySelector('[aria-live="polite"]') as HTMLElement
        const assertive = document.body.querySelector('[aria-live="assertive"]') as HTMLElement

        expect(polite.textContent).toBe('Polite one')
        expect(assertive.textContent).toBe('Assertive one')

        // Queue a repeated message then clear before RAF runs
        LiveAnnouncer.announce('Polite one')
        clearAnnouncements()
        vi.runAllTimers()
        expect(polite.textContent).toBe('')
        expect(assertive.textContent).toBe('')

        destroyLiveAnnouncer()
        expect(document.body.querySelector('[aria-live="polite"]')).toBeNull()
        expect(document.body.querySelector('[aria-live="assertive"]')).toBeNull()
    })

    it('recreates detached containers when document.body is cleared externally', () => {
        announce('Before clear')
        expect(document.body.querySelector('[aria-live="polite"]')?.textContent).toBe('Before clear')

        document.body.innerHTML = ''

        announce('After clear')
        const recreated = document.body.querySelector('[aria-live="polite"]')
        expect(recreated).not.toBeNull()
        expect(recreated?.textContent).toBe('After clear')
    })

    it('reuses pre-existing live region element in document.body if present', () => {
        const preExisting = document.createElement('div')
        preExisting.setAttribute('data-mdc-live-announcer', 'polite')
        preExisting.setAttribute('aria-live', 'polite')
        document.body.appendChild(preExisting)

        announce('Reused region')
        expect(preExisting.textContent).toBe('Reused region')
        expect(document.body.querySelectorAll('[data-mdc-live-announcer="polite"]').length).toBe(1)
    })

    it('no-ops safely when lit isServer is true in a DOM module graph', async () => {
        vi.resetModules()
        vi.doMock('lit', async (importOriginal) => ({
            ...(await importOriginal<typeof import('lit')>()),
            isServer: true,
        }))

        const mod = await import('./live-announcer')
        expect(() => mod.announce('Server render')).not.toThrow()
        expect(document.body.querySelector('[aria-live="polite"]')).toBeNull()
        vi.doUnmock('lit')
        vi.resetModules()
    })

    it('throws fail-fast on invalid message, politeness, or clearDelayMs', () => {
        expect(() => announce(null as never)).toThrow(/string/i)
        expect(() => announce('Hello', 'invalid' as never)).toThrow(/politeness/i)
        expect(() => announce('Hello', 'polite', -10)).toThrow(/clearDelayMs/i)
        expect(() => announce('Hello', 'polite', Number.POSITIVE_INFINITY)).toThrow(/clearDelayMs/i)
    })
})
