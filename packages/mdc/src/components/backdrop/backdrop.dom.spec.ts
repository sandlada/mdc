// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fixture } from '../../utils/testing/fixture'
import './backdrop'
import type { MDCBackdrop } from './backdrop'
import { BackdropDismissReasons, type IMDCBackdropCloseDetail } from './backdrop.interface'

const createMockAnimation = () => {
    const listeners = new Map<string, Set<EventListener>>()
    let resolveFinished!: () => void
    const finished = new Promise<Animation>((resolve) => {
        resolveFinished = () => resolve(anim as unknown as Animation)
    })

    const anim = {
        playState: 'running',
        finished,
        cancel: vi.fn(() => {
            anim.playState = 'idle'
            for (const fn of listeners.get('cancel') ?? []) {
                fn(new Event('cancel'))
            }
            listeners.get('cancel')?.clear()
        }),
        finish: () => {
            anim.playState = 'finished'
            resolveFinished()
            for (const fn of listeners.get('finish') ?? []) {
                fn(new Event('finish'))
            }
            listeners.get('finish')?.clear()
        },
        addEventListener: vi.fn((type: string, listener: EventListener) => {
            if (!listeners.has(type)) {
                listeners.set(type, new Set())
            }
            listeners.get(type)!.add(listener)
        }),
    }
    return anim
}

describe('mdc-backdrop (DOM)', () => {
    afterEach(() => {
        document.documentElement.style.overflow = ''
    })

    it('renders closed and inert by default', async () => {
        const el = await fixture<MDCBackdrop>(html`
            <mdc-backdrop quick>
                <span class="spinner">Loading...</span>
            </mdc-backdrop>
        `)

        expect(el.open).toBe(false)
        expect(el.invisible).toBe(false)
        expect(el.blurred).toBe(false)
        expect(el.dismissible).toBe(true)
        expect(el.dismissOnEscape).toBe(true)
        expect(el.lockScroll).toBe(true)
        expect(el.topLayer).toBe(true)

        const overlay = el.shadowRoot?.querySelector<HTMLElement>('.overlay')
        expect(overlay).not.toBeNull()
        expect(overlay?.hidden).toBe(true)
        expect(overlay?.hasAttribute('inert')).toBe(true)
        expect(overlay?.getAttribute('aria-hidden')).toBe('true')
        expect(overlay?.getAttribute('role')).toBe('presentation')
    })

    it('opens and closes via show(), hide(), and toggle() with lifecycle events', async () => {
        const el = await fixture<MDCBackdrop>(html`
            <mdc-backdrop quick>
                <span>Loading</span>
            </mdc-backdrop>
        `)

        const events: string[] = []
        let closeReason: BackdropDismissReasons | undefined
        let closedReason: BackdropDismissReasons | undefined

        el.addEventListener('open', () => events.push('open'))
        el.addEventListener('opened', () => events.push('opened'))
        el.addEventListener('close', (e) => {
            events.push('close')
            closeReason = (e as CustomEvent<IMDCBackdropCloseDetail>).detail.reason
        })
        el.addEventListener('closed', (e) => {
            events.push('closed')
            closedReason = (e as CustomEvent<IMDCBackdropCloseDetail>).detail.reason
        })

        await el.show()
        const overlay = el.shadowRoot?.querySelector<HTMLElement>('.overlay')!
        expect(el.open).toBe(true)
        expect(overlay.hidden).toBe(false)
        expect(overlay.hasAttribute('inert')).toBe(false)
        expect(overlay.getAttribute('aria-hidden')).toBe('false')
        expect(events).toEqual(['open', 'opened'])

        await el.hide()
        expect(el.open).toBe(false)
        expect(overlay.hidden).toBe(true)
        expect(overlay.hasAttribute('inert')).toBe(true)
        expect(overlay.getAttribute('aria-hidden')).toBe('true')
        expect(events).toEqual(['open', 'opened', 'close', 'closed'])
        expect(closeReason).toBe(BackdropDismissReasons.Programmatic)
        expect(closedReason).toBe(BackdropDismissReasons.Programmatic)

        await el.toggle()
        expect(el.open).toBe(true)
        await el.toggle()
        expect(el.open).toBe(false)
    })

    it('supports declarative open attribute and open property synchronization', async () => {
        const el = await fixture<MDCBackdrop>(html`
            <mdc-backdrop open quick>
                <span>Initial Open</span>
            </mdc-backdrop>
        `)
        await el.updateComplete

        const overlay = el.shadowRoot?.querySelector<HTMLElement>('.overlay')!
        expect(el.open).toBe(true)
        expect(overlay.hidden).toBe(false)

        el.open = false
        await el.updateComplete
        await el.updateComplete
        expect(el.open).toBe(false)
        expect(overlay.hidden).toBe(true)
    })

    it('allows canceling open and close lifecycle events via preventDefault()', async () => {
        const el = await fixture<MDCBackdrop>(html`<mdc-backdrop quick></mdc-backdrop>`)

        const blockOpen = (event: Event) => event.preventDefault()
        el.addEventListener('open', blockOpen)
        await el.show()
        expect(el.open).toBe(false)
        el.removeEventListener('open', blockOpen)

        await el.show()
        expect(el.open).toBe(true)

        const blockClose = (event: Event) => event.preventDefault()
        el.addEventListener('close', blockClose)
        await el.hide()
        expect(el.open).toBe(true)
        el.removeEventListener('close', blockClose)

        await el.hide()
        expect(el.open).toBe(false)
    })

    it('supports invisible and blurred modes while still capturing backdrop clicks', async () => {
        const el = await fixture<MDCBackdrop>(html`
            <mdc-backdrop invisible blurred quick>
                <span>Content</span>
            </mdc-backdrop>
        `)

        expect(el.invisible).toBe(true)
        expect(el.hasAttribute('invisible')).toBe(true)
        expect(el.blurred).toBe(true)
        expect(el.hasAttribute('blurred')).toBe(true)

        await el.show()
        expect(el.open).toBe(true)

        let closedReason: BackdropDismissReasons | undefined
        el.addEventListener('closed', (e) => {
            closedReason = (e as CustomEvent<IMDCBackdropCloseDetail>).detail.reason
        })

        const scrim = el.shadowRoot?.querySelector<HTMLElement>('.scrim')!
        scrim.click()
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete

        expect(el.open).toBe(false)
        expect(closedReason).toBe(BackdropDismissReasons.BackdropClick)
    })

    it('dismisses on scrim click but ignores clicks on slotted content', async () => {
        const el = await fixture<MDCBackdrop>(html`
            <mdc-backdrop quick>
                <button id="inner-btn">Keep Open</button>
            </mdc-backdrop>
        `)

        await el.show()
        expect(el.open).toBe(true)

        const innerBtn = el.querySelector<HTMLButtonElement>('#inner-btn')!
        innerBtn.click()
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(true)

        const scrim = el.shadowRoot?.querySelector<HTMLElement>('.scrim')!
        scrim.click()
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(false)
    })

    it('respects dismissible="false"', async () => {
        const el = await fixture<MDCBackdrop>(html`
            <mdc-backdrop quick dismissible="false">
                <span>Locked</span>
            </mdc-backdrop>
        `)

        expect(el.dismissible).toBe(false)
        await el.show()
        const scrim = el.shadowRoot?.querySelector<HTMLElement>('.scrim')!
        scrim.click()
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(true)
    })

    it('dismisses on Escape key and respects dismiss-on-escape="false"', async () => {
        const el = await fixture<MDCBackdrop>(html`<mdc-backdrop quick></mdc-backdrop>`)
        await el.show()

        let closedReason: BackdropDismissReasons | undefined
        el.addEventListener('closed', (e) => {
            closedReason = (e as CustomEvent<IMDCBackdropCloseDetail>).detail.reason
        })

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(false)
        expect(closedReason).toBe(BackdropDismissReasons.Escape)

        const locked = await fixture<MDCBackdrop>(html`
            <mdc-backdrop quick dismiss-on-escape="false"></mdc-backdrop>
        `)
        expect(locked.dismissOnEscape).toBe(false)
        await locked.show()

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
        await new Promise((r) => setTimeout(r, 0))
        await locked.updateComplete
        expect(locked.open).toBe(true)
    })

    it('locks and restores document scroll with reference counting and cleans up on disconnect', async () => {
        document.documentElement.style.overflow = 'auto'

        const first = await fixture<MDCBackdrop>(html`<mdc-backdrop quick></mdc-backdrop>`)
        const second = await fixture<MDCBackdrop>(html`<mdc-backdrop quick></mdc-backdrop>`)

        await first.show()
        expect(document.documentElement.style.overflow).toBe('hidden')

        await second.show()
        expect(document.documentElement.style.overflow).toBe('hidden')

        await first.hide()
        expect(document.documentElement.style.overflow).toBe('hidden')

        // Removing the second while open should restore overflow
        second.remove()
        expect(document.documentElement.style.overflow).toBe('auto')

        const unlocked = await fixture<MDCBackdrop>(html`<mdc-backdrop quick lock-scroll="false"></mdc-backdrop>`)
        await unlocked.show()
        expect(document.documentElement.style.overflow).toBe('auto')
        await unlocked.hide()
    })

    it('supports Top Layer popover="manual" and top-layer="false"', async () => {
        const el = await fixture<MDCBackdrop>(html`<mdc-backdrop quick></mdc-backdrop>`)
        const overlay = el.shadowRoot?.querySelector<HTMLElement>('.overlay')!
        expect(overlay.getAttribute('popover')).toBe('manual')

        let isPopoverOpen = false
        const showPopover = vi.fn(() => { isPopoverOpen = true })
        const hidePopover = vi.fn(() => { isPopoverOpen = false })
        const originalMatches = overlay.matches.bind(overlay)
        overlay.showPopover = showPopover
        overlay.hidePopover = hidePopover
        overlay.matches = (selector: string) =>
            selector === ':popover-open' ? isPopoverOpen : originalMatches(selector)

        await el.show()
        expect(showPopover).toHaveBeenCalledTimes(1)

        await el.hide()
        expect(hidePopover).toHaveBeenCalledTimes(1)

        const nonTopLayer = await fixture<MDCBackdrop>(html`
            <mdc-backdrop quick top-layer="false"></mdc-backdrop>
        `)
        const nonTopOverlay = nonTopLayer.shadowRoot?.querySelector<HTMLElement>('.overlay')!
        expect(nonTopOverlay.hasAttribute('popover')).toBe(false)
    })

    it('exposes dialog role and aria-modal when aria-label is provided', async () => {
        const el = await fixture<MDCBackdrop>(html`
            <mdc-backdrop quick aria-label="Loading data"></mdc-backdrop>
        `)
        const overlay = el.shadowRoot?.querySelector<HTMLElement>('.overlay')!
        expect(overlay.getAttribute('role')).toBe('dialog')
        expect(overlay.getAttribute('aria-label')).toBe('Loading data')
        expect(overlay.hasAttribute('aria-modal')).toBe(false)

        await el.show()
        expect(overlay.getAttribute('aria-modal')).toBe('true')
        expect(overlay.getAttribute('aria-hidden')).toBe('false')
    })

    it('runs WAAPI enter/exit animations and cancels exit animations after hide', async () => {
        const el = await fixture<MDCBackdrop>(html`
            <mdc-backdrop>
                <span>Animated</span>
            </mdc-backdrop>
        `)

        const scrim = el.shadowRoot?.querySelector<HTMLElement>('.scrim')!
        const content = el.shadowRoot?.querySelector<HTMLElement>('.content')!

        const enterScrimAnim = createMockAnimation()
        const enterContentAnim = createMockAnimation()
        const exitScrimAnim = createMockAnimation()
        const exitContentAnim = createMockAnimation()

        const scrimAnimate = vi.fn()
            .mockReturnValueOnce(enterScrimAnim)
            .mockReturnValueOnce(exitScrimAnim)
        const contentAnimate = vi.fn()
            .mockReturnValueOnce(enterContentAnim)
            .mockReturnValueOnce(exitContentAnim)

        scrim.animate = scrimAnimate as unknown as Element['animate']
        content.animate = contentAnimate as unknown as Element['animate']

        const showPromise = el.show()
        await el.updateComplete
        enterScrimAnim.finish()
        enterContentAnim.finish()
        await showPromise

        expect(scrimAnimate).toHaveBeenCalledTimes(1)
        expect(scrimAnimate.mock.calls[0][1]).toMatchObject({ fill: 'none' })
        expect(contentAnimate).toHaveBeenCalledTimes(1)
        expect(contentAnimate.mock.calls[0][1]).toMatchObject({ fill: 'none' })

        const hidePromise = el.hide()
        await el.updateComplete
        exitScrimAnim.finish()
        exitContentAnim.finish()
        await hidePromise

        expect(scrimAnimate).toHaveBeenCalledTimes(2)
        expect(scrimAnimate.mock.calls[1][1]).toMatchObject({ fill: 'forwards' })
        expect(exitScrimAnim.cancel).toHaveBeenCalledTimes(1)
        expect(exitContentAnim.cancel).toHaveBeenCalledTimes(1)
    })
})
