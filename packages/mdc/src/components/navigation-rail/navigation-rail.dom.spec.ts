// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './navigation-rail'
import type { NavigationRail } from './navigation-rail'
import type { INavigationRailVisibilityChangeDetail } from './navigation-rail.interface'

describe('mdc-navigation-rail (DOM)', () => {
    it('supports showRail(), hideRail(), toggleRail(), and exit-always scrollTarget', async () => {
        let mockScrollTop = 0
        const scroller = document.createElement('div')
        Object.defineProperty(scroller, 'scrollTop', {
            get         : () => mockScrollTop,
            configurable: true,
        })

        const events: boolean[] = []
        const el = await fixture<NavigationRail>(html`
            <mdc-navigation-rail
                scroll-behavior="exit-always"
                @navigation-rail-visibility-change=${(e: CustomEvent<INavigationRailVisibilityChangeDetail>) => {
                    events.push(e.detail.railHidden)
                }}
            ></mdc-navigation-rail>
        `)
        expect(el.railHidden).toBe(false)

        el.hideRail()
        await el.updateComplete
        expect(el.railHidden).toBe(true)
        expect(el.hasAttribute('rail-hidden')).toBe(true)

        el.showRail()
        await el.updateComplete
        expect(el.railHidden).toBe(false)
        expect(el.hasAttribute('rail-hidden')).toBe(false)

        el.toggleRail()
        await el.updateComplete
        expect(el.railHidden).toBe(true)

        el.showRail()
        el.scrollTarget = scroller
        await el.updateComplete

        mockScrollTop = 120
        scroller.dispatchEvent(new Event('scroll'))
        await el.updateComplete
        expect(el.railHidden).toBe(true)

        mockScrollTop = 40
        scroller.dispatchEvent(new Event('scroll'))
        await el.updateComplete
        expect(el.railHidden).toBe(false)
        expect(events).toEqual([false, true, false, true, false, true, false])
    })

    it('sets aria-label, aria-modal, inert, and handles Escape & Tab focus trap in floating variant', async () => {
        const trigger = document.createElement('button')
        trigger.textContent = 'Open Rail'
        document.body.appendChild(trigger)
        trigger.focus()

        const el = await fixture<NavigationRail>(html`
            <mdc-navigation-rail variant="expanded-floating" quick aria-label="Main rail">
                <button id="rail-first">First</button>
                <button id="rail-last">Last</button>
            </mdc-navigation-rail>
        `)
        await el.updateComplete

        const dialog = el.shadowRoot?.querySelector('dialog')
        expect(dialog).not.toBeNull()
        expect(dialog?.getAttribute('aria-label')).toBe('Main rail')
        expect(dialog?.hasAttribute('inert')).toBe(true)
        expect(dialog?.hasAttribute('aria-modal')).toBe(false)

        await el.show()
        await el.updateComplete

        expect(el.open).toBe(true)
        expect(dialog?.hasAttribute('inert')).toBe(false)
        expect(dialog?.getAttribute('aria-modal')).toBe('true')

        const firstBtn = el.querySelector<HTMLButtonElement>('#rail-first')!
        const lastBtn = el.querySelector<HTMLButtonElement>('#rail-last')!

        // Ensure getClientRects() is non-empty in happy-dom for focusable detection
        firstBtn.getClientRects = () => [{ width: 10, height: 10 } as DOMRect] as unknown as DOMRectList
        lastBtn.getClientRects = () => [{ width: 10, height: 10 } as DOMRect] as unknown as DOMRectList

        lastBtn.focus()
        expect(document.activeElement).toBe(lastBtn)

        const tabForward = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
        dialog?.dispatchEvent(tabForward)
        expect(tabForward.defaultPrevented).toBe(true)
        expect(document.activeElement).toBe(firstBtn)

        const tabBackward = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })
        dialog?.dispatchEvent(tabBackward)
        expect(tabBackward.defaultPrevented).toBe(true)
        expect(document.activeElement).toBe(lastBtn)

        let cancelFired = false
        el.addEventListener('cancel', () => { cancelFired = true })
        const escEvent = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
        dialog?.dispatchEvent(escEvent)
        expect(escEvent.defaultPrevented).toBe(true)
        expect(cancelFired).toBe(true)

        await el.updateComplete
        await new Promise((r) => setTimeout(r, 0))
        expect(el.open).toBe(false)
        expect(document.activeElement).toBe(trigger)
        trigger.remove()
    })
})
