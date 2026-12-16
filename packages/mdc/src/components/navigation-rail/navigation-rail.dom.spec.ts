// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture, mockIntersectionObserver, oneEvent } from '../../utils/testing/fixture'
import './navigation-rail'
import '../navigation-tab/navigation-tab'
import type { NavigationRail } from './navigation-rail'
import type { INavigationRailVisibilityChangeDetail } from './navigation-rail.interface'
import { NavigationRailTransitionDuration } from './navigation-rail.style'

const flushMicrotasks = async (): Promise<void> => {
    await new Promise((resolve) => setTimeout(resolve, 0))
}

describe('mdc-navigation-rail (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.useRealTimers()
        vi.restoreAllMocks()
    })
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

    it('hides and reveals tab labels across docked variant transitions via transitionend or fallback timer', async () => {
        vi.useFakeTimers()
        const el = await fixture<NavigationRail>(html`
            <mdc-navigation-rail variant="collapsed">
                <mdc-navigation-tab name="rail-reveal" value="/a" label="Home"></mdc-navigation-tab>
            </mdc-navigation-rail>
        `)
        await el.updateComplete
        await vi.advanceTimersByTimeAsync(0)

        const container = el.shadowRoot!.querySelector<HTMLElement>('.container')!

        // Expand docked -> labels hidden during transition
        el.variant = 'expanded-docked'
        await el.updateComplete
        expect(el.style.getPropertyValue('--mdc-navigation-tab-enabled-label-opacity')).toBe('0')
        expect(el.style.getPropertyValue('--mdc-navigation-tab-enabled-label-visibility')).toBe('hidden')

        // Non-width transitionend or non-container target does not reveal early
        const nonWidthEvent = new Event('transitionend', { bubbles: true })
        Object.defineProperty(nonWidthEvent, 'propertyName', { value: 'opacity' })
        container.dispatchEvent(nonWidthEvent)
        expect(el.style.getPropertyValue('--mdc-navigation-tab-enabled-label-opacity')).toBe('0')

        const childWidthEvent = new Event('transitionend', { bubbles: true })
        Object.defineProperty(childWidthEvent, 'propertyName', { value: 'width' })
        el.shadowRoot!.querySelector('.header-section')!.dispatchEvent(childWidthEvent)
        expect(el.style.getPropertyValue('--mdc-navigation-tab-enabled-label-opacity')).toBe('0')

        // Width transitionend on container reveals labels immediately
        const widthEvent = new Event('transitionend', { bubbles: true })
        Object.defineProperty(widthEvent, 'propertyName', { value: 'width' })
        container.dispatchEvent(widthEvent)
        expect(el.style.getPropertyValue('--mdc-navigation-tab-enabled-label-opacity')).toBe('')
        expect(el.style.getPropertyValue('--mdc-navigation-tab-enabled-label-visibility')).toBe('')

        // Collapse docked -> fallback timer reveals labels when no transitionend fires
        el.variant = 'collapsed'
        await el.updateComplete
        expect(el.style.getPropertyValue('--mdc-navigation-tab-enabled-label-opacity')).toBe('0')
        await vi.advanceTimersByTimeAsync(NavigationRailTransitionDuration + 60)
        expect(el.style.getPropertyValue('--mdc-navigation-tab-enabled-label-opacity')).toBe('')

        // Disconnecting mid-transition cleans up styles and timer
        el.variant = 'expanded-docked'
        await el.updateComplete
        expect(el.style.getPropertyValue('--mdc-navigation-tab-enabled-label-opacity')).toBe('0')
        el.remove()
        expect(el.style.getPropertyValue('--mdc-navigation-tab-enabled-label-opacity')).toBe('')

        // Quick skips hiding labels
        const quickEl = await fixture<NavigationRail>(html`
            <mdc-navigation-rail variant="collapsed" quick></mdc-navigation-rail>
        `)
        await quickEl.updateComplete
        quickEl.variant = 'expanded-docked'
        await quickEl.updateComplete
        expect(quickEl.style.getPropertyValue('--mdc-navigation-tab-enabled-label-opacity')).toBe('')
    })

    it('auto-opens initially open floating rail, demotes modal when switching to docked, and syncs no-focus-trap modality', async () => {
        const el = await fixture<NavigationRail>(html`
            <mdc-navigation-rail variant="expanded-floating" open quick>
                <button id="autofocus-btn" autofocus>Focus Me</button>
            </mdc-navigation-rail>
        `)
        await el.updateComplete
        await flushMicrotasks()
        await el.updateComplete

        const dialog = el.shadowRoot!.querySelector('dialog')!
        expect(dialog.open).toBe(true)
        expect(dialog.getAttribute('aria-modal')).toBe('true')
        expect(document.activeElement).toBe(el.querySelector('#autofocus-btn'))

        const showModalSpy = vi.spyOn(dialog, 'showModal')
        const closeSpy = vi.spyOn(dialog, 'close')

        // Toggling noFocusTrap while open updates aria-modal and syncs modality
        el.noFocusTrap = true
        await el.updateComplete
        expect(dialog.open).toBe(true)
        expect(dialog.hasAttribute('aria-modal')).toBe(false)

        el.noFocusTrap = false
        await el.updateComplete
        expect(dialog.open).toBe(true)
        expect(dialog.getAttribute('aria-modal')).toBe('true')
        expect(closeSpy).toHaveBeenCalled()
        expect(showModalSpy).toHaveBeenCalled()

        // Switching to docked variant demotes modal dialog
        el.variant = 'collapsed'
        await el.updateComplete
        expect(dialog.hasAttribute('aria-modal')).toBe(false)

        // Switching back to expanded-floating while open re-shows floating dialog
        el.variant = 'expanded-floating'
        await el.updateComplete
        await flushMicrotasks()
        await el.updateComplete
        expect(dialog.open).toBe(true)
        expect(dialog.getAttribute('aria-modal')).toBe('true')
    })

    it('handles floating open/close/cancel preventDefault, scrim/dialog backdrop clicks, close(returnValue), and transition awaiting', async () => {
        const el = await fixture<NavigationRail>(html`
            <mdc-navigation-rail variant="expanded-floating">
                <mdc-navigation-tab name="float-tabs" value="/one" label="One"></mdc-navigation-tab>
            </mdc-navigation-rail>
        `)
        await el.updateComplete

        const dialog = el.shadowRoot!.querySelector('dialog')!
        const container = el.shadowRoot!.querySelector<HTMLElement>('.container')!
        const scrim = el.shadowRoot!.querySelector<HTMLElement>('.scrim')!

        // Stub getAnimations() to exercise waitForTransitions()
        const finishedAnim = { finished: Promise.resolve() }
        Object.defineProperty(dialog, 'getAnimations', {
            value: () => [finishedAnim],
            configurable: true,
        })
        Object.defineProperty(container, 'getAnimations', {
            value: () => [],
            configurable: true,
        })

        // Prevent open event
        let preventOpen = true
        el.addEventListener('open', (e) => {
            if (preventOpen) e.preventDefault()
        })
        await el.show()
        expect(el.open).toBe(false)

        // Allow open
        preventOpen = false
        const openedPromise = oneEvent(el, 'opened')
        await el.show()
        await openedPromise
        expect(el.open).toBe(true)

        // Duplicate show() when already open is a no-op
        await el.show()
        expect(el.open).toBe(true)

        // Clicking container stops propagation and keeps open
        container.click()
        await flushMicrotasks()
        expect(el.open).toBe(true)

        // Cancel prevented keeps open
        let preventCancel = true
        el.addEventListener('cancel', (e) => {
            if (preventCancel) e.preventDefault()
        })
        scrim.click()
        await flushMicrotasks()
        expect(el.open).toBe(true)

        // Close prevented keeps open
        let preventClose = true
        el.addEventListener('close', (e) => {
            if (preventClose) e.preventDefault()
        })
        await el.hide()
        expect(el.open).toBe(true)

        // Allow cancel & close via dialog backdrop click
        preventCancel = false
        preventClose = false
        const closedPromise = oneEvent(el, 'closed')
        dialog.click()
        await closedPromise
        expect(el.open).toBe(false)

        // Duplicate hide() when closed is a no-op
        await el.hide()
        expect(el.open).toBe(false)

        // Re-open via declarative open = true, then close(returnValue)
        el.open = true
        await oneEvent(el, 'opened')
        await el.close('done-value')
        expect(el.returnValue).toBe('done-value')
        expect(el.open).toBe(false)
    })

    it('traps Tab focus across slotted shadow controls, handles empty focusables, and handles native dialog cancel', async () => {
        const emptyEl = await fixture<NavigationRail>(html`
            <mdc-navigation-rail variant="expanded-floating" quick></mdc-navigation-rail>
        `)
        await emptyEl.show()
        await emptyEl.updateComplete

        const emptyDialog = emptyEl.shadowRoot!.querySelector('dialog')!
        const emptyTab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
        emptyDialog.dispatchEvent(emptyTab)
        expect(emptyTab.defaultPrevented).toBe(true)

        // Dialog cancel event closes floating rail
        const closedPromise = oneEvent(emptyEl, 'closed')
        emptyDialog.dispatchEvent(new Event('cancel', { cancelable: true }))
        await closedPromise
        expect(emptyEl.open).toBe(false)

        // Slotted mdc-navigation-tab (tabIndex via shadow control)
        const tabEl = await fixture<NavigationRail>(html`
            <mdc-navigation-rail variant="expanded-floating" quick>
                <mdc-navigation-tab name="trap-tabs" value="/a" label="Alpha"></mdc-navigation-tab>
                <button id="second-btn">Beta</button>
            </mdc-navigation-rail>
        `)
        const navTab = tabEl.querySelector('mdc-navigation-tab')!
        const secondBtn = tabEl.querySelector<HTMLButtonElement>('#second-btn')!
        await navTab.updateComplete
        Object.defineProperty(navTab, 'getClientRects', {
            value: () => [new DOMRect(0, 0, 80, 40)],
            configurable: true,
        })
        Object.defineProperty(secondBtn, 'getClientRects', {
            value: () => [new DOMRect(0, 40, 80, 40)],
            configurable: true,
        })

        await tabEl.show()
        await tabEl.updateComplete

        const tabDialog = tabEl.shadowRoot!.querySelector('dialog')!
        // Focus outside does not wrap
        const outside = document.createElement('button')
        document.body.appendChild(outside)
        outside.focus()
        const outsideTab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
        tabDialog.dispatchEvent(outsideTab)
        expect(outsideTab.defaultPrevented).toBe(false)

        // Focus inside navTab shadowRoot (button) -> Shift+Tab wraps to secondBtn
        const innerControl = navTab.shadowRoot!.querySelector<HTMLElement>('button, a, [tabindex]')!
        innerControl.focus()
        const wrapBack = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })
        tabDialog.dispatchEvent(wrapBack)
        expect(wrapBack.defaultPrevented).toBe(true)
        expect(document.activeElement).toBe(secondBtn)
    })

    it('supports expand(), collapse(), toggle(), slots, alignment, and IntersectionObserver scroll dividers', async () => {
        const io = mockIntersectionObserver()
        const el = await fixture<NavigationRail>(html`
            <mdc-navigation-rail variant="collapsed" alignment="center" quick>
                <mdc-navigation-tab name="docked-tabs" value="/home" label="Home"></mdc-navigation-tab>
            </mdc-navigation-rail>
        `)
        await el.updateComplete

        // Prevent expand / collapse
        let preventExpand = true
        el.addEventListener('expand', (e) => {
            if (preventExpand) e.preventDefault()
        })
        await el.expand()
        expect(el.variant).toBe('collapsed')

        preventExpand = false
        // show() on docked delegates to expand()
        await el.show()
        expect(el.variant).toBe('expanded-docked')

        // toggle() collapses expanded-docked back to collapsed
        await el.toggle()
        expect(el.variant).toBe('collapsed')

        // toggle() expands collapsed to expanded-docked
        await el.toggle()
        expect(el.variant).toBe('expanded-docked')

        // Prevent collapse
        let preventCollapse = true
        el.addEventListener('collapse', (e) => {
            if (preventCollapse) e.preventDefault()
        })
        await el.collapse()
        expect(el.variant).toBe('expanded-docked')

        preventCollapse = false
        // hide() on docked delegates to collapse()
        await el.hide('ret')
        expect(el.variant).toBe('collapsed')
        expect(el.returnValue).toBe('ret')

        // toggle() on floating variant
        el.variant = 'expanded-floating'
        await el.updateComplete
        await el.toggle()
        expect(el.open).toBe(true)
        await el.toggle()
        expect(el.open).toBe(false)

        // expand() and collapse() on floating variant
        await el.expand()
        expect(el.open).toBe(true)
        await el.collapse('float-ret')
        expect(el.open).toBe(false)
        expect(el.variant).toBe('collapsed')

        // Slots update dialog classes
        const menu = document.createElement('button')
        menu.slot = 'menu'
        const fab = document.createElement('button')
        fab.slot = 'fab'
        const header = document.createElement('div')
        header.slot = 'header'
        header.textContent = 'Header'
        const end = document.createElement('div')
        end.slot = 'end'
        const footer = document.createElement('div')
        footer.slot = 'footer'
        footer.textContent = 'Footer'
        el.append(menu, fab, header, end, footer)
        await flushMicrotasks()
        await el.updateComplete

        const dialog = el.shadowRoot!.querySelector('dialog')!
        expect(dialog.classList.contains('align-center')).toBe(true)
        expect(dialog.classList.contains('has-menu')).toBe(true)
        expect(dialog.classList.contains('has-fab')).toBe(true)
        expect(dialog.classList.contains('has-header')).toBe(true)
        expect(dialog.classList.contains('has-end')).toBe(true)
        expect(dialog.classList.contains('has-footer')).toBe(true)

        const topAnchor = el.shadowRoot!.querySelector('.top.anchor')!
        const bottomAnchor = el.shadowRoot!.querySelector('.bottom.anchor')!
        io.trigger(topAnchor, { isIntersecting: false })
        io.trigger(bottomAnchor, { isIntersecting: false })
        await el.updateComplete
        expect(dialog.classList.contains('show-top-divider')).toBe(true)
        expect(dialog.classList.contains('show-bottom-divider')).toBe(true)
        io.restore()
    })
})
