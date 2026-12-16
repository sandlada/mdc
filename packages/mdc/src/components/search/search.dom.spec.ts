// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
    fixture,
    getActiveElement,
    mockElementAnimate,
    mockMatchMedia,
    oneEvent,
    pressKey,
} from '../../utils/testing/fixture'
import './search-bar'
import './search-view'
import type { MDCSearchBar } from './search-bar'
import type { MDCSearchView } from './search-view'
import type { ISearchValueEventDetail } from './search.interface'

const createRect = (left: number, top: number, width: number, height: number): DOMRect => ({
    x: left,
    y: top,
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    toJSON: () => ({ x: left, y: top, left, top, right: left + width, bottom: top + height, width, height }),
})

const flushMicrotasks = async (): Promise<void> => {
    await new Promise((resolve) => setTimeout(resolve, 0))
}

describe('mdc-search-bar (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.restoreAllMocks()
    })
    it('supports soft-disabled without disabling native input or pointer-events', async () => {
        const el = await fixture<MDCSearchBar>(html`<mdc-search-bar soft-disabled></mdc-search-bar>`)
        const onInput = vi.fn()
        el.addEventListener('input', onInput)

        const input = el.shadowRoot!.querySelector('input')!
        const container = el.shadowRoot!.querySelector('.search')!
        expect(el.disabled).toBe(false)
        expect(el.softDisabled).toBe(true)
        expect(input.disabled).toBe(false)
        expect(input.readOnly).toBe(true)
        expect(input.getAttribute('aria-disabled')).toBe('true')
        expect(getComputedStyle(container).pointerEvents).not.toBe('none')

        input.dispatchEvent(new Event('input', { bubbles: true }))
        expect(onInput).not.toHaveBeenCalled()
    })

    it('applies not-allowed cursor via disabled-cursor without blocking clicks', async () => {
        const el = await fixture<MDCSearchBar>(html`<mdc-search-bar disabled-cursor></mdc-search-bar>`)
        const onClick = vi.fn()
        el.addEventListener('click', onClick)

        const input = el.shadowRoot!.querySelector('input')!
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
        expect(getComputedStyle(input).cursor).toBe('not-allowed')

        input.click()
        expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('keeps host not-allowed cursor when both disabled and disabled-cursor are set', async () => {
        const el = await fixture<MDCSearchBar>(html`<mdc-search-bar disabled disabled-cursor></mdc-search-bar>`)
        expect(getComputedStyle(el).pointerEvents).toBe('auto')
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
    })

    it('renders role="search", aria-placeholder, and coordinates with mdc-search-view', async () => {
        const wrapper = document.createElement('div')
        wrapper.innerHTML = `
            <mdc-search-bar id="bar" for="view" supporting-text="Search docs"></mdc-search-bar>
            <mdc-search-view id="view" supporting-text="Search docs"></mdc-search-view>
        `
        document.body.appendChild(wrapper)
        const bar = wrapper.querySelector('#bar') as MDCSearchBar
        const view = wrapper.querySelector('#view') as MDCSearchView
        bar.searchView = view
        await bar.updateComplete
        await view.updateComplete

        const searchEl = bar.shadowRoot!.querySelector('.search')!
        const inputEl = bar.shadowRoot!.querySelector('input')!
        expect(searchEl.getAttribute('role')).toBe('search')
        expect(inputEl.getAttribute('aria-placeholder')).toBe('Search docs')
        expect(inputEl.getAttribute('aria-haspopup')).toBe('dialog')
        expect(inputEl.getAttribute('aria-expanded')).toBe('false')

        const openPromise = oneEvent(view, 'opened')
        await view.show()
        await openPromise
        await bar.updateComplete
        expect(view.open).toBe(true)
        expect(inputEl.getAttribute('aria-expanded')).toBe('true')
    })

    it('handles standalone search-bar input, change, Enter search, avatar-click, slots, and linked activation', async () => {
        const bar = await fixture<MDCSearchBar>(html`
            <mdc-search-bar alignment="center" hide-leading-icon hide-avatar></mdc-search-bar>
        `)
        await bar.updateComplete

        const input = bar.shadowRoot!.querySelector('input')!
        const searchRoot = bar.shadowRoot!.querySelector('.search')!
        expect(searchRoot.classList.contains('is-centered')).toBe(true)
        expect(searchRoot.classList.contains('hide-avatar')).toBe(true)
        expect(searchRoot.classList.contains('has-leading-icon')).toBe(false)

        const events: Array<{ type: string; value: string }> = []
        const recordEvent = (type: string) => (e: Event) => {
            if (e instanceof CustomEvent) {
                events.push({ type, value: (e as CustomEvent<ISearchValueEventDetail>).detail.value })
            }
        }
        bar.addEventListener('input', recordEvent('input'))
        bar.addEventListener('change', recordEvent('change'))
        bar.addEventListener('search', recordEvent('search'))

        input.value = 'lit'
        input.dispatchEvent(new Event('input', { bubbles: true }))
        expect(bar.value).toBe('lit')

        input.dispatchEvent(new Event('change', { bubbles: true }))
        pressKey(input, 'Enter', { isComposing: true })
        pressKey(input, 'Enter', { repeat: true })
        pressKey(input, 'Enter')
        expect(events).toEqual([
            { type: 'input', value: 'lit' },
            { type: 'change', value: 'lit' },
            { type: 'search', value: 'lit' },
            { type: 'search', value: 'lit' },
        ])

        const avatarBtn = bar.shadowRoot!.querySelector<HTMLElement>('.avatar')!
        const avatarPromise = oneEvent(bar, 'avatar-click')
        avatarBtn.click()
        await avatarPromise

        // Append custom slots
        const lead = document.createElement('span')
        lead.slot = 'leading-icon'
        const trail = document.createElement('button')
        trail.slot = 'trailing-icon'
        const avatar = document.createElement('button')
        avatar.slot = 'avatar'
        bar.append(lead, trail, avatar)
        await flushMicrotasks()
        await bar.updateComplete
        expect(searchRoot.classList.contains('has-leading-icon')).toBe(true)
        expect(searchRoot.classList.contains('has-trailing-icon')).toBe(true)
        expect(searchRoot.classList.contains('has-avatar')).toBe(true)

        // Link via nested default slot search-view
        const nestedView = document.createElement('mdc-search-view') as MDCSearchView
        nestedView.quick = true
        bar.appendChild(nestedView)
        await flushMicrotasks()
        await nestedView.updateComplete
        expect(bar.searchView).toBe(nestedView)

        // Clicking trailing button does not open view, clicking bar/input or pressing Space opens view
        trail.click()
        expect(nestedView.open).toBe(false)
        pressKey(input, ' ')
        expect(nestedView.open).toBe(true)
        nestedView.close()
        await nestedView.updateComplete
        input.click()
        expect(nestedView.open).toBe(true)
    })
})

describe('mdc-search-view (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.restoreAllMocks()
    })

    it('opens/closes fullscreen and docked variants, respects open/close preventDefault(), and updates docked geometry on viewport changes', async () => {
        const wrapper = document.createElement('div')
        wrapper.innerHTML = `
            <mdc-search-bar id="sv-bar" value="init"></mdc-search-bar>
            <mdc-search-view id="sv-view" for="sv-bar" variant="fullscreen" quick></mdc-search-view>
        `
        document.body.appendChild(wrapper)

        const bar = wrapper.querySelector<MDCSearchBar>('#sv-bar')!
        const view = wrapper.querySelector<MDCSearchView>('#sv-view')!
        bar.getBoundingClientRect = () => createRect(40, 20, 480, 56)

        await bar.updateComplete
        await view.updateComplete
        await flushMicrotasks()
        expect(view.searchBar).toBe(bar)
        expect(bar.searchView).toBe(view)

        const dialog = view.shadowRoot!.querySelector('dialog')!

        // Prevent open event reverts open = false
        let blockOpen = true
        view.addEventListener('open', (e) => {
            if (blockOpen) e.preventDefault()
        })
        view.show()
        await view.updateComplete
        expect(view.open).toBe(false)

        // Allow open -> syncs value from searchBar, focuses input
        bar.value = 'init'
        blockOpen = false
        const openedPromise = oneEvent(view, 'opened')
        view.show()
        await openedPromise
        await view.updateComplete
        expect(view.value).toBe('init')
        expect(dialog.open).toBe(true)

        // Duplicate show() is a no-op
        view.show()
        expect(view.open).toBe(true)

        // Switch to docked while open -> attaches viewport listeners & sets docked vars
        view.variant = 'docked'
        await view.updateComplete
        expect(dialog.style.getPropertyValue('--_docked-width')).toBe('480px')
        expect(dialog.style.getPropertyValue('--_docked-left')).toBe('40px')
        expect(dialog.style.getPropertyValue('--_docked-top')).toBe('20px')

        // Viewport resize/scroll updates docked geometry
        bar.getBoundingClientRect = () => createRect(80, 32, 420, 56)
        window.dispatchEvent(new Event('resize'))
        expect(dialog.style.getPropertyValue('--_docked-width')).toBe('420px')

        // Switch back to fullscreen while open -> clears docked CSS vars
        view.variant = 'fullscreen'
        await view.updateComplete
        expect(dialog.style.getPropertyValue('--_docked-width')).toBe('')

        // Prevent close reverts open = true
        let blockClose = true
        view.addEventListener('close', (e) => {
            if (blockClose) e.preventDefault()
        })
        view.close()
        await view.updateComplete
        expect(view.open).toBe(true)

        // Docked backdrop click closes; fullscreen backdrop click does not
        blockClose = false
        dialog.click()
        await view.updateComplete
        expect(view.open).toBe(true)

        view.variant = 'docked'
        await view.updateComplete
        const closedPromise = oneEvent(view, 'closed')
        dialog.click()
        await closedPromise
        expect(view.open).toBe(false)

        // Duplicate close() when closed is a no-op
        view.close()
        expect(view.open).toBe(false)

        // Docked without linked searchBar centers geometry
        view.setupWithSearchBar(null)
        view.show()
        await view.updateComplete
        expect(dialog.style.getPropertyValue('--_docked-left')).toBe('50%')
    })

    it('manages clear button visibility, clear action, input/change/search events, and form submission', async () => {
        const bar = await fixture<MDCSearchBar>(html`<mdc-search-bar id="clear-bar"></mdc-search-bar>`)
        const view = await fixture<MDCSearchView>(html`
            <mdc-search-view for="clear-bar" quick supporting-text="Find components"></mdc-search-view>
        `)
        await bar.updateComplete
        await view.updateComplete
        await flushMicrotasks()

        view.show()
        await view.updateComplete

        const input = view.shadowRoot!.querySelector<HTMLInputElement>('.input')!
        const clearBtn = view.shadowRoot!.querySelector<HTMLElement>('.clear-button')!
        expect(input.placeholder).toBe('Find components')
        expect(clearBtn.hasAttribute('hidden')).toBe(true)

        const received: Array<{ type: string; value: string }> = []
        for (const eventName of ['input', 'change', 'search', 'clear'] as const) {
            view.addEventListener(eventName, (e) => {
                received.push({
                    type: eventName,
                    value: (e as CustomEvent<ISearchValueEventDetail>).detail.value,
                })
            })
        }

        // Typing updates value, shows clear button, syncs bar
        input.value = 'drawer'
        input.dispatchEvent(new Event('input', { bubbles: true }))
        await view.updateComplete
        expect(view.value).toBe('drawer')
        expect(bar.value).toBe('drawer')
        expect(clearBtn.hasAttribute('hidden')).toBe(false)

        // Change & Enter submit
        input.dispatchEvent(new Event('change', { bubbles: true }))
        pressKey(input, 'Enter', { isComposing: true })
        pressKey(input, 'Enter', { repeat: true })
        pressKey(input, 'Enter')

        // Clicking clear resets value, hides clear button, focuses input, emits input + clear
        const focusSpy = vi.spyOn(input, 'focus')
        clearBtn.click()
        await view.updateComplete
        expect(view.value).toBe('')
        expect(bar.value).toBe('')
        expect(clearBtn.hasAttribute('hidden')).toBe(true)
        expect(focusSpy).toHaveBeenCalled()
        expect(received).toEqual([
            { type: 'input', value: 'drawer' },
            { type: 'change', value: 'drawer' },
            { type: 'search', value: 'drawer' },
            { type: 'input', value: '' },
            { type: 'clear', value: '' },
        ])

        // Re-binding setupWithSearchBar(otherBar) unlinks previous bar; back button & dialog cancel close view
        const bar2 = await fixture<MDCSearchBar>(html`<mdc-search-bar></mdc-search-bar>`)
        view.setupWithSearchBar(bar2)
        expect(bar.searchView).toBeNull()
        expect(bar2.searchView).toBe(view)

        view.shadowRoot!.querySelector<HTMLElement>('.back-button')!.click()
        await view.updateComplete
        expect(view.open).toBe(false)

        view.show()
        await view.updateComplete
        view.shadowRoot!.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }))
        await view.updateComplete
        expect(view.open).toBe(false)
    })

    it('navigates slotted suggestions with ArrowDown and ArrowUp and returns to input', async () => {
        const view = await fixture<MDCSearchView>(html`
            <mdc-search-view quick>
                <button id="sug-1" role="option">Button Option</button>
                <div>
                    <a id="sug-2" href="#item">Link Suggestion</a>
                </div>
                <button id="sug-disabled" disabled>Disabled</button>
            </mdc-search-view>
        `)
        await view.updateComplete
        view.show()
        await view.updateComplete

        const input = view.shadowRoot!.querySelector<HTMLInputElement>('.input')!
        const sug1 = view.querySelector<HTMLButtonElement>('#sug-1')!
        const sug2 = view.querySelector<HTMLAnchorElement>('#sug-2')!

        // ArrowDown from input focuses first suggestion
        input.focus()
        pressKey(input, 'ArrowDown')
        expect(document.activeElement).toBe(sug1)

        // ArrowDown on suggestion moves to second suggestion
        pressKey(sug1, 'ArrowDown')
        expect(document.activeElement).toBe(sug2)

        // ArrowDown at last suggestion stays on last suggestion
        pressKey(sug2, 'ArrowDown')
        expect(document.activeElement).toBe(sug2)

        // ArrowUp moves back to sug1, then back to input
        pressKey(sug2, 'ArrowUp')
        expect(document.activeElement).toBe(sug1)

        pressKey(sug1, 'ArrowUp')
        expect(getActiveElement()).toBe(input)
    })

    it('runs WAAPI open/close container transform animations, handles mid-flight cancel, and respects prefers-reduced-motion', async () => {
        const animateMock = mockElementAnimate()
        const mql = mockMatchMedia(false)

        const bar = await fixture<MDCSearchBar>(html`<mdc-search-bar id="anim-bar"></mdc-search-bar>`)
        const view = await fixture<MDCSearchView>(html`
            <mdc-search-view for="anim-bar"></mdc-search-view>
        `)
        await bar.updateComplete
        await view.updateComplete
        await flushMicrotasks()

        const dialog = view.shadowRoot!.querySelector('dialog')!
        bar.getBoundingClientRect = () => createRect(20, 16, 400, 56)
        dialog.getBoundingClientRect = () => createRect(0, 0, 1024, 768)

        // Open with barRect -> animates from barRect to dialogRect
        const openedPromise = oneEvent(view, 'opened')
        view.show()
        await view.updateComplete
        expect(animateMock.getAnimations(dialog).length).toBeGreaterThan(0)
        animateMock.finishAll()
        await openedPromise

        // Close mid-flight then interrupt with re-open before close finishes
        view.close()
        await view.updateComplete
        expect(animateMock.getAnimations(dialog).length).toBeGreaterThan(1)
        view.show()
        await view.updateComplete
        animateMock.finishAll()
        await flushMicrotasks()
        expect(view.open).toBe(true)

        // Normal close finishes cleanly and restores focus to bar
        const closedPromise = oneEvent(view, 'closed')
        view.close()
        await view.updateComplete
        animateMock.finishAll()
        await closedPromise
        expect(view.open).toBe(false)

        // Docked variant without barRect uses scaleY(0.88)
        view.setupWithSearchBar(null)
        view.variant = 'docked'
        const dockedOpened = oneEvent(view, 'opened')
        view.show()
        await view.updateComplete
        animateMock.finishAll()
        await dockedOpened

        // prefers-reduced-motion skips animations
        mql.setMatches(true)
        const countBefore = animateMock.animations.length
        const closedReduced = oneEvent(view, 'closed')
        view.close()
        await closedReduced
        expect(animateMock.animations.length).toBe(countBefore)

        // Disconnect cancels any active animation
        mql.setMatches(false)
        view.show()
        await view.updateComplete
        view.remove()

        mql.restore()
        animateMock.restore()
    })

    it('supports form wrapping, Enter search submission, and dynamic supportingText / locale updates', async () => {
        const form = document.createElement('form')
        form.innerHTML = `<mdc-search-view quick></mdc-search-view>`
        document.body.appendChild(form)

        const view = form.querySelector<MDCSearchView>('mdc-search-view')!
        await view.updateComplete

        view.supportingText = 'Search packages'
        await view.updateComplete
        const input = view.shadowRoot!.querySelector<HTMLInputElement>('.input')!
        expect(input.placeholder).toBe('Search packages')

        let submitted = false
        form.addEventListener('submit', (e) => {
            e.preventDefault()
            submitted = true
        })

        view.show()
        await view.updateComplete
        input.value = 'material'
        input.dispatchEvent(new Event('input', { bubbles: true }))
        const searchPromise = oneEvent<CustomEvent<ISearchValueEventDetail>>(view, 'search')
        pressKey(input, 'Enter')
        const searchEvt = await searchPromise
        expect(searchEvt.detail.value).toBe('material')

        form.requestSubmit()
        expect(submitted).toBe(true)
    })
})
