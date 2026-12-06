/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import {
    announce,
    clearAnnouncements,
    destroyLiveAnnouncer,
    LiveAnnouncer,
    LiveAnnouncerPoliteness,
} from './index'

describe('LiveAnnouncer (node / SSR)', () => {
    it('no-ops safely when isServer is true and document is undefined', () => {
        expect(() => announce('Sorted ascending')).not.toThrow()
        expect(() => announce('Error occurred', LiveAnnouncerPoliteness.Assertive, 500)).not.toThrow()
        expect(() => LiveAnnouncer.announce('Another message')).not.toThrow()
        expect(() => clearAnnouncements()).not.toThrow()
        expect(() => destroyLiveAnnouncer()).not.toThrow()
    })

    it('validates arguments fail-fast even in SSR', () => {
        expect(() => announce(123 as never)).toThrow(/string/i)
        expect(() => announce('Hello', 'off' as never)).toThrow(/politeness/i)
        expect(() => announce('Hello', 'polite', -1)).toThrow(/clearDelayMs/i)
        expect(() => announce('Hello', 'polite', Number.NaN)).toThrow(/clearDelayMs/i)
    })
})
