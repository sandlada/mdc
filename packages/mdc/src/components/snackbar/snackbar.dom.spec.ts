// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture, mockMatchMedia, nextFrame, simulatePointerDrag } from '../../utils/testing/fixture'
import './snackbar'
import './snackbar-host'
import { SnackbarService } from './snackbar-service'
import type { MDCSnackbar } from './snackbar'
import type { MDCSnackbarHost } from './snackbar-host'
import {
    MdcSnackbarShowEvent,
    SnackbarPlacement,
    type ISnackbarShowEventDetail,
} from './snackbar-host.interface'
import {
    SnackbarActionEvent,
    SnackbarClosedEvent,
    SnackbarResult,
    type ISnackbarCloseEventDetail,
} from './snackbar.interface'

describe('mdc-snackbar (DOM)', () => {
    it('renders closed by default and opens when open is set', async () => {
        const el = await fixture<MDCSnackbar>(html`<mdc-snackbar>Saved</mdc-snackbar>`)
        expect(el.open).toBe(false)

        el.open = true
        await el.updateComplete
        expect(el.open).toBe(true)
    })

    it('renders close icon when has-close-icon attribute is set without slotting', async () => {
        const el = await fixture<MDCSnackbar>(html`<mdc-snackbar open has-close-icon>Saved</mdc-snackbar>`)
        await el.updateComplete

        const container = el.shadowRoot!.querySelector('.container')!
        expect(container.classList.contains('has-close-icon')).toBe(true)
        const svg = el.shadowRoot!.querySelector('.close-icon svg')
        expect(svg).not.toBeNull()
    })

    it('applies action-on-new-line class and aria-live assertive for error variant', async () => {
        const el = await fixture<MDCSnackbar>(
            html`<mdc-snackbar open action-on-new-line variant="error">Failed to save</mdc-snackbar>`
        )
        await el.updateComplete

        const container = el.shadowRoot!.querySelector('.container')!
        expect(container.classList.contains('action-on-new-line')).toBe(true)
        expect(container.getAttribute('role')).toBe('alert')
        expect(container.getAttribute('aria-live')).toBe('assertive')
    })

    it('auto-dismisses with reason "action" when action button is clicked', async () => {
        vi.useFakeTimers()
        try {
            const el = await fixture<MDCSnackbar>(
                html`<mdc-snackbar open duration="indefinite">Archived<span slot="action">Undo</span></mdc-snackbar>`
            )
            await el.updateComplete

            let closedReason: string | undefined
            let actionFired = false
            el.addEventListener(SnackbarActionEvent, () => { actionFired = true })
            el.addEventListener(SnackbarClosedEvent, (e) => {
                closedReason = (e as CustomEvent<ISnackbarCloseEventDetail>).detail.reason
            })

            const actionBtn = el.shadowRoot!.querySelector('.action') as HTMLButtonElement
            actionBtn.click()
            await el.updateComplete

            expect(actionFired).toBe(true)
            expect(el.open).toBe(false)

            vi.advanceTimersByTime(200)
            expect(closedReason).toBe('action')
        } finally {
            vi.useRealTimers()
        }
    })

    it('keeps snackbar open if snackbar-action event is prevented', async () => {
        const el = await fixture<MDCSnackbar>(
            html`<mdc-snackbar open duration="indefinite">Archived<span slot="action">Undo</span></mdc-snackbar>`
        )
        await el.updateComplete

        el.addEventListener(SnackbarActionEvent, (e) => e.preventDefault())

        const actionBtn = el.shadowRoot!.querySelector('.action') as HTMLButtonElement
        actionBtn.click()
        await el.updateComplete

        expect(el.open).toBe(true)
    })

    it('dismisses with reason "close" when close icon is clicked', async () => {
        vi.useFakeTimers()
        try {
            const el = await fixture<MDCSnackbar>(
                html`<mdc-snackbar open has-close-icon duration="indefinite">Message</mdc-snackbar>`
            )
            await el.updateComplete

            let closedReason: string | undefined
            el.addEventListener(SnackbarClosedEvent, (e) => {
                closedReason = (e as CustomEvent<ISnackbarCloseEventDetail>).detail.reason
            })

            const closeBtn = el.shadowRoot!.querySelector('.close-icon') as HTMLButtonElement
            closeBtn.click()
            await el.updateComplete

            expect(el.open).toBe(false)
            vi.advanceTimersByTime(200)
            expect(closedReason).toBe('close')
        } finally {
            vi.useRealTimers()
        }
    })

    it('pauses auto-hide timer on pointerenter and resumes on pointerleave', async () => {
        vi.useFakeTimers()
        try {
            const el = await fixture<MDCSnackbar>(
                html`<mdc-snackbar open .duration=${1000}>Message</mdc-snackbar>`
            )
            await el.updateComplete

            await vi.advanceTimersByTimeAsync(600)
            expect(el.open).toBe(true)

            el.dispatchEvent(new Event('pointerenter'))
            await vi.advanceTimersByTimeAsync(2000)
            expect(el.open).toBe(true)

            el.dispatchEvent(new Event('pointerleave'))
            await vi.advanceTimersByTimeAsync(300)
            expect(el.open).toBe(true)

            await vi.advanceTimersByTimeAsync(200)
            expect(el.open).toBe(false)
        } finally {
            vi.useRealTimers()
        }
    })

    it('supports show(), hide(), resetAutoHideTimer(), duration presets, and reduced motion', async () => {
        vi.useFakeTimers()
        const media = mockMatchMedia(true)
        try {
            const el = await fixture<MDCSnackbar>(html`<mdc-snackbar duration="long">Long message</mdc-snackbar>`)
            const events: string[] = []
            el.addEventListener('snackbar-opening', () => events.push('opening'))
            el.addEventListener('snackbar-opened', () => events.push('opened'))
            el.addEventListener('snackbar-closing', () => events.push('closing'))
            el.addEventListener(SnackbarClosedEvent, () => events.push('closed'))

            // hide() when already closed is a no-op
            await el.hide()
            expect(el.open).toBe(false)

            // resetAutoHideTimer() when closed is a no-op
            el.resetAutoHideTimer()

            await el.show()
            await el.updateComplete
            // Calling show() again while open is a no-op
            await el.show()
            expect(el.open).toBe(true)

            // Reduced motion uses 0ms open animation timer
            await vi.advanceTimersByTimeAsync(1)
            expect(events).toContain('opening')
            expect(events).toContain('opened')

            // Resetting timer extends lifetime; long duration = 10000ms
            await vi.advanceTimersByTimeAsync(8000)
            expect(el.open).toBe(true)
            el.resetAutoHideTimer()
            await vi.advanceTimersByTimeAsync(8000)
            expect(el.open).toBe(true)

            // Changing duration while open restarts timer
            el.duration = 500
            await el.updateComplete
            await vi.advanceTimersByTimeAsync(500)
            await el.updateComplete
            expect(el.open).toBe(false)

            await vi.advanceTimersByTimeAsync(1)
            expect(events).toContain('closing')
            expect(events).toContain('closed')
        } finally {
            media.restore()
            vi.useRealTimers()
        }
    })

    it('treats invalid or non-positive duration as indefinite and supports multiline, icon, and slotted close-icon', async () => {
        vi.useFakeTimers()
        try {
            const el = await fixture<MDCSnackbar>(html`
                <mdc-snackbar open multiline .duration=${0}>Two-line message</mdc-snackbar>
            `)
            const icon = document.createElement('span')
            icon.slot = 'icon'
            icon.textContent = '!'
            const closeIcon = document.createElement('span')
            closeIcon.slot = 'close-icon'
            closeIcon.textContent = 'X'
            el.append(icon, closeIcon)
            await vi.advanceTimersByTimeAsync(20)
            await el.updateComplete

            const container = el.shadowRoot!.querySelector('.container')!
            expect(container.classList.contains('multiline')).toBe(true)
            expect(container.classList.contains('has-icon')).toBe(true)
            expect(container.classList.contains('has-close-icon')).toBe(true)
            expect(container.getAttribute('role')).toBe('status')
            expect(container.getAttribute('aria-live')).toBe('polite')

            await vi.advanceTimersByTimeAsync(15000)
            expect(el.open).toBe(true)

            await el.hide(SnackbarResult.Dismiss)
            await el.updateComplete
            expect(el.open).toBe(false)
        } finally {
            vi.useRealTimers()
        }
    })

    it('pauses auto-hide on focusin and resumes only when focus leaves the snackbar', async () => {
        vi.useFakeTimers()
        try {
            const el = await fixture<MDCSnackbar>(html`
                <mdc-snackbar open .duration=${1000}>
                    Saved
                    <button slot="action">Undo</button>
                </mdc-snackbar>
            `)
            await el.updateComplete
            const slottedBtn = el.querySelector('button')!
            const closeBtn = el.shadowRoot!.querySelector('.close-icon') as HTMLButtonElement

            await vi.advanceTimersByTimeAsync(500)
            el.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
            await vi.advanceTimersByTimeAsync(2000)
            expect(el.open).toBe(true)

            // Focus moving to another element inside the snackbar stays paused
            el.dispatchEvent(new FocusEvent('focusout', { relatedTarget: slottedBtn, bubbles: true }))
            await vi.advanceTimersByTimeAsync(1000)
            expect(el.open).toBe(true)

            el.dispatchEvent(new FocusEvent('focusout', { relatedTarget: closeBtn, bubbles: true }))
            await vi.advanceTimersByTimeAsync(1000)
            expect(el.open).toBe(true)

            // Focus leaving snackbar resumes remaining ~500ms
            el.dispatchEvent(new FocusEvent('focusout', { relatedTarget: document.body, bubbles: true }))
            await vi.advanceTimersByTimeAsync(600)
            expect(el.open).toBe(false)
        } finally {
            vi.useRealTimers()
        }
    })

    it('supports swipe-to-dismiss, snaps back on short drag or cancel, and respects swipe-to-dismiss="false"', async () => {
        vi.useFakeTimers()
        try {
            const el = await fixture<MDCSnackbar>(html`
                <mdc-snackbar open duration="indefinite">Swipeable</mdc-snackbar>
            `)
            await el.updateComplete
            const container = el.shadowRoot!.querySelector('.container') as HTMLDivElement

            // Right-click pointerdown does not start swipe
            container.dispatchEvent(new PointerEvent('pointerdown', {
                button: 2,
                pointerType: 'mouse',
                pointerId: 1,
                clientX: 0,
                clientY: 0,
                bubbles: true,
            }))
            container.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 200, clientY: 0, bubbles: true }))
            expect(container.classList.contains('dragging')).toBe(false)

            // Vertical drag does not initiate horizontal swipe
            simulatePointerDrag(container, {
                from: { x: 0, y: 0 },
                to: { x: 10, y: 80 },
                steps: 2,
                pointerId: 2,
            })
            expect(el.open).toBe(true)

            // Short cancelled horizontal drag resets styles
            simulatePointerDrag(container, {
                from: { x: 0, y: 0 },
                to: { x: 30, y: 0 },
                steps: 2,
                pointerId: 3,
                cancel: true,
            })
            expect(el.open).toBe(true)
            expect(container.style.transform).toBe('')

            // Short slow horizontal drag (< 35% of 344 = 120.4px) snaps back
            container.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 4, clientX: 0, clientY: 0, bubbles: true }))
            await vi.advanceTimersByTimeAsync(500)
            container.dispatchEvent(new PointerEvent('pointermove', { pointerId: 4, clientX: 50, clientY: 0, bubbles: true }))
            expect(container.style.transform).toBe('translateX(50px)')
            container.dispatchEvent(new PointerEvent('pointerup', { pointerId: 4, clientX: 50, clientY: 0, bubbles: true }))
            expect(el.open).toBe(true)
            expect(container.style.transform).toBe('')

            // Large swipe (> 35% width) dismisses with reason 'swipe'
            let closedReason: string | undefined
            el.addEventListener(SnackbarClosedEvent, (e) => {
                closedReason = (e as CustomEvent<ISnackbarCloseEventDetail>).detail.reason
            })
            simulatePointerDrag(container, {
                from: { x: 200, y: 0 },
                to: { x: -10, y: 0 },
                steps: 2,
                pointerId: 5,
            })
            await el.updateComplete
            expect(el.open).toBe(false)
            await vi.advanceTimersByTimeAsync(200)
            expect(closedReason).toBe('swipe')

            // Disabled swipeToDismiss ignores drag
            const noSwipe = await fixture<MDCSnackbar>(html`
                <mdc-snackbar open .swipeToDismiss=${false} duration="indefinite">Locked</mdc-snackbar>
            `)
            const noSwipeContainer = noSwipe.shadowRoot!.querySelector('.container') as HTMLDivElement
            simulatePointerDrag(noSwipeContainer, {
                from: { x: 0, y: 0 },
                to: { x: 250, y: 0 },
                steps: 2,
                pointerId: 6,
            })
            expect(noSwipe.open).toBe(true)
        } finally {
            vi.useRealTimers()
        }
    })
})

describe('mdc-snackbar-host (DOM)', () => {
    it('resolves with "close" when close icon is clicked and keeps default SVG', async () => {
        vi.useFakeTimers()
        try {
            const host = await fixture<MDCSnackbarHost>(html`<mdc-snackbar-host></mdc-snackbar-host>`)
            const promise = host.show({
                message: 'Hello',
                hasCloseIcon: true,
                duration: 'indefinite',
            })
            await host.updateComplete

            const snackbar = host.shadowRoot!.querySelector('mdc-snackbar')!
            await snackbar.updateComplete

            const svg = snackbar.shadowRoot!.querySelector('.close-icon svg')
            expect(svg).not.toBeNull()

            const closeBtn = snackbar.shadowRoot!.querySelector('.close-icon') as HTMLButtonElement
            closeBtn.click()
            await snackbar.updateComplete

            vi.advanceTimersByTime(200)
            const result = await promise
            expect(result).toBe('close')
        } finally {
            vi.useRealTimers()
        }
    })

    it('replaces current snackbar when replace: true is passed', async () => {
        vi.useFakeTimers()
        try {
            const host = await fixture<MDCSnackbarHost>(html`<mdc-snackbar-host></mdc-snackbar-host>`)
            const firstPromise = host.show({ message: 'First', duration: 'indefinite' })
            await host.updateComplete

            const secondPromise = host.show({ message: 'Second', duration: 'indefinite', replace: true })
            await host.updateComplete
            await vi.advanceTimersByTimeAsync(300)
            await host.updateComplete

            expect(await firstPromise).toBe('dismiss')

            const snackbar = host.shadowRoot!.querySelector('mdc-snackbar')!
            expect(snackbar.textContent).toContain('Second')

            host.dismissCurrent('dismiss')
            await host.updateComplete
            await vi.advanceTimersByTimeAsync(200)
            expect(await secondPromise).toBe('dismiss')
        } finally {
            vi.useRealTimers()
        }
    })

    it('stacks up to maxVisible snackbars and allows independent action clicks', async () => {
        vi.useFakeTimers()
        try {
            const host = await fixture<MDCSnackbarHost>(
                html`<mdc-snackbar-host max-visible="3"></mdc-snackbar-host>`
            )
            const p1 = host.show({ message: 'First', action: 'Undo 1', duration: 'indefinite' })
            const p2 = host.show({ message: 'Second', action: 'Undo 2', duration: 'indefinite' })
            const p3 = host.show({ message: 'Third', action: 'Undo 3', duration: 'indefinite' })
            await host.updateComplete

            const snackbars = Array.from(host.shadowRoot!.querySelectorAll('mdc-snackbar'))
            expect(snackbars.length).toBe(3)

            // Click action on the first (oldest) snackbar while others remain open
            await snackbars[0].updateComplete
            ;(snackbars[0].shadowRoot!.querySelector('.action') as HTMLButtonElement).click()
            await vi.advanceTimersByTimeAsync(200)
            expect(await p1).toBe('action')

            await host.updateComplete
            expect(host.shadowRoot!.querySelectorAll('mdc-snackbar').length).toBe(2)

            host.dismissAll('dismiss')
            await vi.advanceTimersByTimeAsync(200)
            expect(await p2).toBe('dismiss')
            expect(await p3).toBe('dismiss')
        } finally {
            vi.useRealTimers()
        }
    })

    it('coalesces snackbars with the same tag in place without closing', async () => {
        vi.useFakeTimers()
        try {
            const host = await fixture<MDCSnackbarHost>(html`<mdc-snackbar-host></mdc-snackbar-host>`)
            const p1 = host.show({ tag: 'sync', message: 'Synced 1', action: 'Undo', duration: 1000 })
            await host.updateComplete

            await vi.advanceTimersByTimeAsync(600)
            const p2 = host.show({ tag: 'sync', message: 'Synced 2', action: 'Undo', duration: 1000 })
            await host.updateComplete

            expect(await p1).toBe('dismiss')
            const snackbars = host.shadowRoot!.querySelectorAll('mdc-snackbar')
            expect(snackbars.length).toBe(1)
            expect(snackbars[0].textContent).toContain('Synced 2')

            // Timer was reset to 1000ms, so after 600ms it should still be open
            await vi.advanceTimersByTimeAsync(600)
            expect(snackbars[0].open).toBe(true)

            // After another 500ms it times out
            await vi.advanceTimersByTimeAsync(500)
            await vi.advanceTimersByTimeAsync(200)
            expect(await p2).toBe('timeout')
        } finally {
            vi.useRealTimers()
        }
    })

    it('reflects placement attribute on standalone mdc-snackbar for all 6 positions', async () => {
        for (const placement of Object.values(SnackbarPlacement)) {
            const el = await fixture<MDCSnackbar>(
                html`<mdc-snackbar open placement=${placement}>Placed</mdc-snackbar>`
            )
            await el.updateComplete
            expect(el.placement).toBe(placement)
            expect(el.getAttribute('placement')).toBe(placement)
        }
    })

    it('returns an awaitable ISnackbarRef with update() and dismiss()', async () => {
        vi.useFakeTimers()
        try {
            const host = await fixture<MDCSnackbarHost>(html`<mdc-snackbar-host></mdc-snackbar-host>`)
            const ref = host.show('Initial', { duration: 'indefinite' })
            await host.updateComplete

            expect(typeof ref.id).toBe('string')
            expect(ref.id.length).toBeGreaterThan(0)
            expect(ref.closed).toBeInstanceOf(Promise)
            expect(host.shadowRoot!.textContent).toContain('Initial')

            ref.update({ message: 'Updated message', action: 'Undo' })
            await host.updateComplete
            expect(host.shadowRoot!.textContent).toContain('Updated message')
            expect(host.shadowRoot!.textContent).toContain('Undo')

            ref.dismiss(SnackbarResult.Dismiss)
            await vi.advanceTimersByTimeAsync(200)
            expect(await ref).toBe('dismiss')
        } finally {
            vi.useRealTimers()
        }
    })

    it('renders mdc-icon when options.icon is provided and invokes onAction/onClose callbacks', async () => {
        vi.useFakeTimers()
        try {
            const host = await fixture<MDCSnackbarHost>(html`<mdc-snackbar-host></mdc-snackbar-host>`)
            let actionCalls = 0
            let closedReason: SnackbarResult | undefined

            // First: onAction returns false -> keeps snackbar open
            const ref = host.show({
                message: 'With icon',
                icon: 'check_circle',
                action: 'Retry',
                duration: 'indefinite',
                onAction: () => {
                    actionCalls += 1
                    return actionCalls === 1 ? false : true
                },
                onClose: (reason) => {
                    closedReason = reason
                },
            })
            await host.updateComplete

            const snackbar = host.shadowRoot!.querySelector('mdc-snackbar')!
            await snackbar.updateComplete

            const icon = snackbar.querySelector('mdc-icon[slot="icon"]')
            expect(icon).not.toBeNull()
            expect((icon as { name?: string }).name).toBe('check_circle')

            const actionBtn = snackbar.shadowRoot!.querySelector('.action') as HTMLButtonElement
            actionBtn.click()
            await snackbar.updateComplete
            expect(actionCalls).toBe(1)
            expect(snackbar.open).toBe(true)

            // Second click returns true -> closes with 'action'
            actionBtn.click()
            await snackbar.updateComplete
            await vi.advanceTimersByTimeAsync(200)

            expect(actionCalls).toBe(2)
            expect(await ref).toBe('action')
            expect(closedReason).toBe('action')
        } finally {
            vi.useRealTimers()
        }
    })

    it('routes mdc-snackbar-show events to matching placement host without duplication and ignores scoped hosts', async () => {
        const topHost = await fixture<MDCSnackbarHost>(
            html`<mdc-snackbar-host placement="top-end"></mdc-snackbar-host>`
        )
        const scopedHost = await fixture<MDCSnackbarHost>(
            html`<mdc-snackbar-host placement="top-end" scoped></mdc-snackbar-host>`
        )
        const bottomHost = await fixture<MDCSnackbarHost>(
            html`<mdc-snackbar-host placement="bottom-center"></mdc-snackbar-host>`
        )

        window.dispatchEvent(new CustomEvent<ISnackbarShowEventDetail>(MdcSnackbarShowEvent, {
            cancelable: true,
            detail: {
                message: 'Top right toast',
                placement: SnackbarPlacement.TopEnd,
                duration: 'indefinite',
            },
        }))

        await topHost.updateComplete
        await scopedHost.updateComplete
        await bottomHost.updateComplete

        expect(topHost.shadowRoot!.querySelectorAll('mdc-snackbar')).toHaveLength(1)
        expect(topHost.shadowRoot!.textContent).toContain('Top right toast')
        expect(scopedHost.shadowRoot!.querySelectorAll('mdc-snackbar')).toHaveLength(0)
        expect(bottomHost.shadowRoot!.querySelectorAll('mdc-snackbar')).toHaveLength(0)

        topHost.dismissAll()
    })
})

describe('SnackbarService (DOM)', () => {
    afterEach(() => {
        SnackbarService.clearQueue()
        SnackbarService.dismissAll()
        SnackbarService.resetConfig()
        document.body.innerHTML = ''
    })

    it('lazily creates and reuses non-scoped hosts per placement and applies configure() defaults', async () => {
        SnackbarService.configure({
            placement: SnackbarPlacement.TopStart,
            variant: 'error',
            hasCloseIcon: true,
            maxVisible: 2,
        })

        const host = SnackbarService.getHost()!
        expect(host).not.toBeNull()
        expect(host.placement).toBe('top-start')
        expect(host.maxVisible).toBe(2)
        expect(SnackbarService.getHost(SnackbarPlacement.TopStart)).toBe(host)

        // Updating maxVisible propagates to connected cached hosts
        SnackbarService.configure({ maxVisible: 4 })
        expect(host.maxVisible).toBe(4)

        const ref = SnackbarService.show('Disk full', { duration: 'indefinite' })
        await host.updateComplete

        const snackbar = host.shadowRoot!.querySelector('mdc-snackbar')!
        await snackbar.updateComplete
        expect(snackbar.variant).toBe('error')
        expect(snackbar.hasCloseIcon).toBe(true)
        expect(snackbar.textContent).toContain('Disk full')

        SnackbarService.dismissCurrent(SnackbarResult.Dismiss)
        expect(await ref).toBe('dismiss')
    })

    it('supports dismiss(idOrTag), dismissAll(), and clearQueue() across hosts', async () => {
        vi.useFakeTimers()
        try {
            const first = SnackbarService.show({
                message: 'Uploading',
                tag: 'upload',
                duration: 'indefinite',
            })
            const queued = SnackbarService.show({
                message: 'Queued item',
                duration: 'indefinite',
            })
            const top = SnackbarService.show({
                message: 'Top notice',
                placement: SnackbarPlacement.TopEnd,
                duration: 'indefinite',
            })

            const defaultHost = SnackbarService.getHost()!
            await defaultHost.updateComplete
            expect(defaultHost.shadowRoot!.querySelectorAll('mdc-snackbar')).toHaveLength(1)

            // Clear queued item before dismissing active ones
            SnackbarService.clearQueue()
            expect(await queued).toBe('dismiss')

            // Dismiss by tag
            SnackbarService.dismiss('upload', SnackbarResult.Action)
            await vi.advanceTimersByTimeAsync(200)
            expect(await first).toBe('action')

            // Dismiss remaining across all hosts
            SnackbarService.dismissAll(SnackbarResult.Dismiss)
            await vi.advanceTimersByTimeAsync(200)
            expect(await top).toBe('dismiss')
        } finally {
            vi.useRealTimers()
        }
    })
})
