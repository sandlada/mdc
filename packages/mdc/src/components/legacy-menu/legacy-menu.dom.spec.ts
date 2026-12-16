// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import './index'
import type { MDCLegacyMenu } from './legacy-menu'
import type { MDCLegacyMenuItem } from './legacy-menu-item'
import type { MDCLegacyMenuSubmenu } from './legacy-menu-submenu'

const flush = async (): Promise<void> => {
    await new Promise((resolve) => setTimeout(resolve, 0))
}

const makeAnimationEndEvent = (animationName: string): Event =>
    Object.assign(new Event('animationend', { bubbles: true }), { animationName })

describe('MDCLegacyMenu DOM integration', () => {
    const cleanups: HTMLElement[] = []

    afterEach(() => {
        vi.useRealTimers()
        vi.restoreAllMocks()
        document.documentElement.dir = ''
        if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur()
        }
        for (const el of cleanups.splice(0)) {
            el.remove()
        }
    })

    const mount = (markup: string): HTMLElement => {
        const container = document.createElement('div')
        container.innerHTML = markup
        document.body.appendChild(container)
        cleanups.push(container)
        return container
    }

    it('collects slotted items on first update and renders top-layer popover', async () => {
        const host = mount(`
            <mdc-legacy-menu quick label="Actions">
                <button slot="trigger" type="button">Open</button>
                <mdc-legacy-menu-item label="Cut"></mdc-legacy-menu-item>
                <mdc-legacy-menu-item label="Copy"></mdc-legacy-menu-item>
                <mdc-legacy-menu-item label="Paste"></mdc-legacy-menu-item>
            </mdc-legacy-menu>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        await menu.updateComplete

        expect(menu.items.length).toBe(3)

        const layer = menu.shadowRoot?.querySelector('.layer') as HTMLElement | null
        const surface = menu.shadowRoot?.querySelector('.surface') as HTMLElement | null
        expect(layer?.getAttribute('popover')).toBe('manual')
        expect(layer?.classList.contains('is-mounted')).toBe(false)

        await menu.show()
        await menu.updateComplete

        expect(menu.open).toBe(true)
        expect(layer?.classList.contains('is-mounted')).toBe(true)
        expect(surface?.classList.contains('open')).toBe(true)

        await menu.hide()
        await menu.updateComplete

        expect(menu.open).toBe(false)
        expect(layer?.classList.contains('is-mounted')).toBe(false)
    })

    it('staggers item delays forward when opening downward and reversed when opening upward', async () => {
        const downHost = mount(`
            <mdc-legacy-menu quick placement="bottom-start">
                <button slot="trigger" type="button">Open</button>
                <mdc-legacy-menu-item label="First"></mdc-legacy-menu-item>
                <mdc-legacy-menu-item label="Second"></mdc-legacy-menu-item>
                <mdc-legacy-menu-item label="Third"></mdc-legacy-menu-item>
            </mdc-legacy-menu>
        `)
        const downMenu = downHost.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        await downMenu.updateComplete
        await downMenu.show()
        await downMenu.updateComplete

        const downItems = Array.from(downHost.querySelectorAll('mdc-legacy-menu-item')) as MDCLegacyMenuItem[]
        expect(parseFloat(downItems[0].style.getPropertyValue('--_menu-item-open-delay'))).toBeCloseTo(0)
        expect(parseFloat(downItems[1].style.getPropertyValue('--_menu-item-open-delay'))).toBeCloseTo(250 / 3)
        expect(parseFloat(downItems[2].style.getPropertyValue('--_menu-item-open-delay'))).toBeCloseTo(500 / 3)
        expect(parseFloat(downItems[0].style.getPropertyValue('--_menu-item-close-delay'))).toBeCloseTo(50 + 160 / 3)
        expect(parseFloat(downItems[2].style.getPropertyValue('--_menu-item-close-delay'))).toBeCloseTo(50)

        const upHost = mount(`
            <mdc-legacy-menu quick placement="top-start">
                <button slot="trigger" type="button">Open</button>
                <mdc-legacy-menu-item label="First"></mdc-legacy-menu-item>
                <mdc-legacy-menu-item label="Second"></mdc-legacy-menu-item>
                <mdc-legacy-menu-item label="Third"></mdc-legacy-menu-item>
            </mdc-legacy-menu>
        `)
        const upMenu = upHost.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        await upMenu.updateComplete
        await upMenu.show()
        await upMenu.updateComplete

        const upItems = Array.from(upHost.querySelectorAll('mdc-legacy-menu-item')) as MDCLegacyMenuItem[]
        const firstOpenDelay = parseFloat(upItems[0].style.getPropertyValue('--_menu-item-open-delay'))
        const thirdOpenDelay = parseFloat(upItems[2].style.getPropertyValue('--_menu-item-open-delay'))

        const surface = upMenu.shadowRoot?.querySelector('.surface') as HTMLElement | null
        expect(surface?.classList.contains('is-above')).toBe(true)
        expect(firstOpenDelay).toBeGreaterThan(thirdOpenDelay)
    })

    it('marks upward placements with is-above on surface', async () => {
        const host = mount(`
            <mdc-legacy-menu quick placement="top">
                <button slot="trigger" type="button">Open</button>
                <mdc-legacy-menu-item label="Item"></mdc-legacy-menu-item>
            </mdc-legacy-menu>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        await menu.updateComplete
        await menu.show()
        await menu.updateComplete

        const surface = menu.shadowRoot?.querySelector('.surface') as HTMLElement
        expect(surface.classList.contains('is-above')).toBe(true)

        for (const placement of ['left-end', 'right-end'] as const) {
            menu.placement = placement
            await menu.updateComplete
            expect(surface.classList.contains('is-above')).toBe(true)
        }

        for (const placement of ['bottom-end', 'right-start'] as const) {
            menu.placement = placement
            await menu.updateComplete
            expect(surface.classList.contains('is-above')).toBe(false)
        }
    })

    it('does not close submenu when clicking trigger while opening/open or when trigger is focused', async () => {
        const host = mount(`
            <mdc-legacy-menu quick open>
                <button slot="trigger" type="button">Open</button>
                <mdc-legacy-menu-submenu quick label="Share">
                    <mdc-legacy-menu-item label="Email"></mdc-legacy-menu-item>
                </mdc-legacy-menu-submenu>
            </mdc-legacy-menu>
        `)
        const submenu = host.querySelector('mdc-legacy-menu-submenu') as MDCLegacyMenuSubmenu
        await submenu.updateComplete

        const trigger = submenu.shadowRoot?.querySelector('.trigger') as HTMLElement
        trigger.click()
        await submenu.updateComplete
        expect(submenu.open).toBe(true)

        trigger.click()
        await submenu.updateComplete
        expect(submenu.open).toBe(true)

        trigger.focus()
        submenu.scheduleClose()
        await new Promise((resolve) => setTimeout(resolve, submenu.closeDelay + 30))
        expect(submenu.open).toBe(true)
    })

    it('throws on unsupported color-style or layout', async () => {
        const host = mount(`
            <mdc-legacy-menu quick></mdc-legacy-menu>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        await menu.updateComplete

        Reflect.set(menu, 'colorStyle', 'vibrant')
        await expect(menu.updateComplete).rejects.toThrow(/Unsupported color-style/)

        const host2 = mount(`
            <mdc-legacy-menu quick></mdc-legacy-menu>
        `)
        const menu2 = host2.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        await menu2.updateComplete

        Reflect.set(menu2, 'layout', 'grouped')
        await expect(menu2.updateComplete).rejects.toThrow(/Unsupported layout/)
    })

    it('supports soft-disabled and disabled-cursor on menu items and submenus', async () => {
        const host = mount(`
            <mdc-legacy-menu quick open>
                <button slot="trigger" type="button">Open</button>
                <mdc-legacy-menu-item id="soft" label="Soft" soft-disabled disabled-cursor></mdc-legacy-menu-item>
                <mdc-legacy-menu-item id="cursor-only" label="Cursor" disabled-cursor></mdc-legacy-menu-item>
                <mdc-legacy-menu-submenu id="soft-sub" label="Soft Sub" soft-disabled disabled-cursor>
                    <mdc-legacy-menu-item label="Child"></mdc-legacy-menu-item>
                </mdc-legacy-menu-submenu>
            </mdc-legacy-menu>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        const softItem = host.querySelector('#soft') as MDCLegacyMenuItem
        const cursorOnlyItem = host.querySelector('#cursor-only') as MDCLegacyMenuItem
        const softSubmenu = host.querySelector('#soft-sub') as MDCLegacyMenuSubmenu
        await Promise.all([menu.updateComplete, softItem.updateComplete, cursorOnlyItem.updateComplete, softSubmenu.updateComplete])

        const softBtn = softItem.shadowRoot?.querySelector('.container') as HTMLButtonElement
        expect(softBtn.disabled).toBe(false)
        expect(softBtn.getAttribute('aria-disabled')).toBe('true')
        expect(softItem.focusRingControl).toBe(softBtn)
        expect(softItem.rippleControl).toBeNull()

        let activatedCount = 0
        menu.addEventListener('select', () => { activatedCount++ })

        softBtn.click()
        softBtn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
        softBtn.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }))
        expect(activatedCount).toBe(0)

        const cursorBtn = cursorOnlyItem.shadowRoot?.querySelector('.container') as HTMLButtonElement
        cursorBtn.click()
        await menu.updateComplete
        expect(activatedCount).toBe(1)
        expect(menu.open).toBe(false)

        const subTrigger = softSubmenu.shadowRoot?.querySelector('.trigger') as HTMLElement
        expect(subTrigger.getAttribute('aria-disabled')).toBe('true')
        expect(softSubmenu.focusRingControl).toBe(subTrigger)
        expect(softSubmenu.rippleControl).toBeNull()
        subTrigger.click()
        await softSubmenu.updateComplete
        expect(softSubmenu.open).toBe(false)
    })

    it('supports keyboard navigation (ArrowDown, ArrowUp, Home, End, ArrowLeft/Right LTR & RTL, Escape) and ARIA roles', async () => {
        const host = mount(`
            <mdc-legacy-menu quick label="Edit menu">
                <button slot="trigger" type="button" id="legacy-trigger">Edit</button>
                <mdc-legacy-menu-item label="Header" type="text"></mdc-legacy-menu-item>
                <mdc-legacy-menu-item label="Undo"></mdc-legacy-menu-item>
                <mdc-legacy-menu-item label="Redo" disabled></mdc-legacy-menu-item>
                <mdc-legacy-menu-item label="Cut"></mdc-legacy-menu-item>
            </mdc-legacy-menu>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        const trigger = host.querySelector('#legacy-trigger') as HTMLButtonElement
        const items = Array.from(host.querySelectorAll('mdc-legacy-menu-item')) as MDCLegacyMenuItem[]
        await Promise.all([menu.updateComplete, ...items.map((i) => i.updateComplete)])

        const surface = menu.shadowRoot?.querySelector('[role="menu"]')
        expect(surface).not.toBeNull()
        expect(surface?.getAttribute('aria-label')).toBe('Edit menu')
        expect(items[1].shadowRoot?.querySelector('[role="menuitem"]')).not.toBeNull()

        trigger.focus()
        await menu.show()
        await menu.updateComplete
        expect(menu.open).toBe(true)
        expect(items[1].listTabIndex).toBe(0)
        expect(items[3].listTabIndex).toBe(-1)

        items[1].focus()
        items[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        expect(document.activeElement).toBe(items[3])
        expect(items[3].listTabIndex).toBe(0)
        expect(items[1].listTabIndex).toBe(-1)

        // Wrap forward
        items[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        expect(document.activeElement).toBe(items[1])

        // Wrap backward
        items[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
        expect(document.activeElement).toBe(items[3])

        items[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
        expect(document.activeElement).toBe(items[1])

        items[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
        expect(document.activeElement).toBe(items[3])

        // ArrowLeft / ArrowRight in LTR
        items[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
        expect(document.activeElement).toBe(items[1])
        items[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        expect(document.activeElement).toBe(items[3])

        // ArrowLeft / ArrowRight mirrored in RTL
        menu.setAttribute('dir', 'rtl')
        await menu.updateComplete
        items[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        expect(document.activeElement).toBe(items[1])
        items[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
        expect(document.activeElement).toBe(items[3])

        // Imperative activateNextItem / activatePreviousItem
        menu.activateNextItem()
        expect(document.activeElement).toBe(items[1])
        menu.activatePreviousItem()
        expect(document.activeElement).toBe(items[3])

        // Escape closes and restores focus to trigger
        items[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await flush()
        await menu.updateComplete
        expect(menu.open).toBe(false)
        expect(document.activeElement).toBe(trigger)
    })

    it('supports typeahead prioritizing typeaheadText > label > textContent and ignores Space', async () => {
        const host = mount(`
            <mdc-legacy-menu quick>
                <button slot="trigger" type="button">Open</button>
                <mdc-legacy-menu-item>Apple</mdc-legacy-menu-item>
                <mdc-legacy-menu-item>Apricot</mdc-legacy-menu-item>
                <mdc-legacy-menu-item disabled>Avocado</mdc-legacy-menu-item>
                <mdc-legacy-menu-item typeahead-text="duplicate" label="Snip">Copy</mdc-legacy-menu-item>
                <mdc-legacy-menu-item label="Mango">Ignored</mdc-legacy-menu-item>
            </mdc-legacy-menu>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        const items = Array.from(host.querySelectorAll('mdc-legacy-menu-item')) as MDCLegacyMenuItem[]
        await Promise.all([menu.updateComplete, ...items.map((i) => i.updateComplete)])

        await menu.show()
        await menu.updateComplete
        items[0].focus()

        // 'a' matches Apple (index 0)
        items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
        expect(document.activeElement).toBe(items[0])

        // 'p' + 'r' accumulates to 'apr' -> Apricot (index 1)
        items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true }))
        items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'r', bubbles: true }))
        expect(document.activeElement).toBe(items[1])

        // 'd' matches typeahead-text="duplicate" on item 3 over label="Snip" / "Copy"
        items[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'd', bubbles: true }))
        expect(document.activeElement).toBe(items[3])

        // 'm' matches label="Mango" on item 4
        items[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true }))
        expect(document.activeElement).toBe(items[4])

        // Space does not hijack typeahead
        const spaceEvent = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
        items[4].dispatchEvent(spaceEvent)
        expect(spaceEvent.defaultPrevented).toBe(false)
    })

    it('closes sibling submenus on submenu-opened and closes on outside click unless stayOpenOnOutsideClick', async () => {
        const host = mount(`
            <div>
                <button id="outside-btn" type="button">Outside</button>
                <mdc-legacy-menu quick>
                    <button slot="trigger" type="button" id="anchor-btn">Open</button>
                    <mdc-legacy-menu-submenu id="sub-a" quick label="Sub A">
                        <mdc-legacy-menu-item label="A1"></mdc-legacy-menu-item>
                    </mdc-legacy-menu-submenu>
                    <mdc-legacy-menu-submenu id="sub-b" quick label="Sub B">
                        <mdc-legacy-menu-item label="B1"></mdc-legacy-menu-item>
                    </mdc-legacy-menu-submenu>
                </mdc-legacy-menu>
            </div>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        const anchorBtn = host.querySelector('#anchor-btn') as HTMLButtonElement
        const subA = host.querySelector('#sub-a') as MDCLegacyMenuSubmenu
        const subB = host.querySelector('#sub-b') as MDCLegacyMenuSubmenu
        const outsideBtn = host.querySelector('#outside-btn') as HTMLButtonElement
        await Promise.all([menu.updateComplete, subA.updateComplete, subB.updateComplete])

        await menu.show()
        await subA.show()
        expect(subA.open).toBe(true)

        await subB.show()
        await flush()
        expect(subB.open).toBe(true)
        expect(subA.open).toBe(false)

        // Pointerdown on anchor keeps menu open
        anchorBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        await flush()
        expect(menu.open).toBe(true)

        menu.stayOpenOnOutsideClick = true
        outsideBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        await flush()
        expect(menu.open).toBe(true)

        menu.stayOpenOnOutsideClick = false
        outsideBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        await flush()
        expect(menu.open).toBe(false)
        expect(subB.open).toBe(false)
    })

    it('supports stayOpenOnFocusout, skipRestoreFocus, and defaultFocus options', async () => {
        const host = mount(`
            <div>
                <button id="outside-focus" type="button">Outside</button>
                <button id="ext-anchor" type="button">Anchor</button>
                <mdc-legacy-menu quick anchor="ext-anchor">
                    <mdc-legacy-menu-item label="One"></mdc-legacy-menu-item>
                    <mdc-legacy-menu-item label="Two"></mdc-legacy-menu-item>
                    <mdc-legacy-menu-item label="Three"></mdc-legacy-menu-item>
                </mdc-legacy-menu>
            </div>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        const outsideFocus = host.querySelector('#outside-focus') as HTMLButtonElement
        const anchor = host.querySelector('#ext-anchor') as HTMLButtonElement
        const items = Array.from(host.querySelectorAll('mdc-legacy-menu-item')) as MDCLegacyMenuItem[]
        await Promise.all([menu.updateComplete, ...items.map((i) => i.updateComplete)])

        // defaultFocus = 'last-item'
        menu.defaultFocus = 'last-item'
        await menu.show()
        await menu.updateComplete
        expect(document.activeElement).toBe(items[2])
        expect(items[2].listTabIndex).toBe(0)
        expect(items[0].listTabIndex).toBe(-1)

        // stayOpenOnFocusout = true prevents focusout dismissal
        menu.stayOpenOnFocusout = true
        menu.dispatchEvent(new FocusEvent('focusout', { relatedTarget: outsideFocus, bubbles: true }))
        await flush()
        expect(menu.open).toBe(true)

        // stayOpenOnFocusout = false closes on focusout to outside element
        menu.stayOpenOnFocusout = false
        menu.dispatchEvent(new FocusEvent('focusout', { relatedTarget: outsideFocus, bubbles: true }))
        await flush()
        expect(menu.open).toBe(false)

        // defaultFocus = 'root' focuses surface
        menu.defaultFocus = 'root'
        await menu.show()
        await menu.updateComplete
        const surface = menu.shadowRoot?.querySelector('.surface') as HTMLElement
        expect(menu.shadowRoot?.activeElement).toBe(surface)

        // skipRestoreFocus prevents returning focus to anchor
        menu.skipRestoreFocus = true
        anchor.focus()
        await menu.hide()
        await menu.updateComplete
        expect(document.activeElement).toBe(anchor)

        // Wait: verify when focus was inside menu and skipRestoreFocus is true, anchor is NOT focused
        menu.defaultFocus = 'first-item'
        await menu.show()
        await menu.updateComplete
        expect(document.activeElement).toBe(items[0])
        await menu.hide()
        await menu.updateComplete
        expect(document.activeElement).not.toBe(anchor)
    })

    it('resolves anchor via anchorElement, shadowRoot anchor ID, and document fallback', async () => {
        class ShadowHost extends HTMLElement {
            public constructor() {
                super()
                const root = this.attachShadow({ mode: 'open' })
                root.innerHTML = `
                    <button id="shadow-anchor" type="button">Shadow Anchor</button>
                    <mdc-legacy-menu quick anchor="shadow-anchor">
                        <mdc-legacy-menu-item label="A"></mdc-legacy-menu-item>
                    </mdc-legacy-menu>
                `
            }
        }
        if (!customElements.get('legacy-menu-shadow-host')) {
            customElements.define('legacy-menu-shadow-host', ShadowHost)
        }

        const docAnchor = document.createElement('button')
        docAnchor.id = 'doc-fallback-anchor'
        document.body.appendChild(docAnchor)
        cleanups.push(docAnchor)

        const shadowHost = document.createElement('legacy-menu-shadow-host')
        document.body.appendChild(shadowHost)
        cleanups.push(shadowHost)

        const menu = shadowHost.shadowRoot!.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        await menu.updateComplete

        // Opens anchored to #shadow-anchor and restores focus there on Escape
        await menu.show()
        await menu.updateComplete
        const item = menu.querySelector('mdc-legacy-menu-item') as MDCLegacyMenuItem
        item.focus()
        item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await flush()
        expect(shadowHost.shadowRoot!.activeElement?.id).toBe('shadow-anchor')

        // Falls back to document.getElementById when shadowRoot does not contain anchor ID
        menu.anchor = 'doc-fallback-anchor'
        await menu.show()
        await menu.updateComplete
        item.focus()
        item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await flush()
        expect(document.activeElement).toBe(docAnchor)

        // anchorElement property overrides anchor ID
        const explicitAnchor = document.createElement('button')
        document.body.appendChild(explicitAnchor)
        cleanups.push(explicitAnchor)
        menu.anchorElement = explicitAnchor
        await menu.show()
        await menu.updateComplete
        item.focus()
        item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await flush()
        expect(document.activeElement).toBe(explicitAnchor)
    })

    it('handles non-quick animations, animationend submenu repositioning, and cancelling hide via show()/toggle()', async () => {
        const host = mount(`
            <mdc-legacy-menu>
                <button slot="trigger" type="button">Open</button>
                <mdc-legacy-menu-item label="First"></mdc-legacy-menu-item>
                <mdc-legacy-menu-submenu id="nested-sub" label="More">
                    <mdc-legacy-menu-item label="Child"></mdc-legacy-menu-item>
                </mdc-legacy-menu-submenu>
            </mdc-legacy-menu>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        const submenu = host.querySelector('#nested-sub') as MDCLegacyMenuSubmenu
        await Promise.all([menu.updateComplete, submenu.updateComplete])

        const layer = menu.shadowRoot?.querySelector('.layer') as HTMLElement
        const surface = menu.shadowRoot?.querySelector('.surface') as HTMLElement
        const subSurface = submenu.shadowRoot?.querySelector('.nested-surface') as HTMLElement

        const stubPendingAnimation = (el: HTMLElement): void => {
            Object.defineProperty(el, 'getAnimations', {
                configurable: true,
                value: () => [{ finished: new Promise<void>(() => {}) }],
            })
        }
        stubPendingAnimation(surface)
        stubPendingAnimation(subSurface)

        // Open non-quick: awaits enter animationend
        const showPromise = menu.show()
        await flush()
        expect(menu.open).toBe(true)
        expect(surface.classList.contains('is-entering')).toBe(true)

        surface.dispatchEvent(makeAnimationEndEvent('mdc-legacy-menu-enter'))
        await showPromise
        expect(surface.classList.contains('is-entering')).toBe(false)

        // Open nested submenu quickly, then trigger surface enter animationend to test reposition
        submenu.quick = true
        await submenu.show()
        const repositionSpy = vi.spyOn(submenu, 'reposition')
        surface.dispatchEvent(makeAnimationEndEvent('mdc-legacy-menu-enter'))
        expect(repositionSpy).toHaveBeenCalledTimes(1)

        // Exit animationend or bubbled event does not reposition submenu
        surface.dispatchEvent(makeAnimationEndEvent('mdc-legacy-menu-exit'))
        const item = menu.querySelector('mdc-legacy-menu-item') as MDCLegacyMenuItem
        item.dispatchEvent(makeAnimationEndEvent('mdc-legacy-menu-enter'))
        expect(repositionSpy).toHaveBeenCalledTimes(1)

        // Start hide -> waits for submenu close, keeps layer mounted & position styles until exit settles
        submenu.quick = false
        const hidePromise = menu.hide()
        await flush()
        subSurface.dispatchEvent(makeAnimationEndEvent('mdc-legacy-submenu-exit'))
        await flush()

        expect(menu.open).toBe(false)
        expect(surface.classList.contains('is-closing')).toBe(true)
        expect(layer.style.getPropertyValue('left')).not.toBe('')

        surface.dispatchEvent(makeAnimationEndEvent('mdc-legacy-menu-exit'))
        await hidePromise
        expect(layer.style.getPropertyValue('left')).toBe('')
        expect(layer.classList.contains('is-mounted')).toBe(false)

        // Start hide then call show() mid-exit to re-open
        menu.quick = true
        await menu.show()
        menu.quick = false
        const hide2 = menu.hide()
        await flush()
        expect(menu.open).toBe(false)
        const reopen = menu.show()
        surface.dispatchEvent(makeAnimationEndEvent('mdc-legacy-menu-exit'))
        await Promise.all([hide2, reopen])
        expect(menu.open).toBe(true)

        // Start hide then call toggle() mid-exit to re-open
        const hide3 = menu.hide()
        await flush()
        const toggleReopen = menu.toggle()
        surface.dispatchEvent(makeAnimationEndEvent('mdc-legacy-menu-exit'))
        await Promise.all([hide3, toggleReopen])
        expect(menu.open).toBe(true)
    })

    it('skips animations when prefers-reduced-motion matches and updates position on xOffset change', async () => {
        vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1024)
        vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(768)
        vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
            matches: query === '(prefers-reduced-motion: reduce)',
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        }))

        const host = mount(`
            <mdc-legacy-menu x-offset="15" y-offset="25" no-horizontal-flip no-vertical-flip>
                <button slot="trigger" type="button">Open</button>
                <mdc-legacy-menu-item label="First"></mdc-legacy-menu-item>
            </mdc-legacy-menu>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        await menu.updateComplete

        await menu.show()
        await menu.updateComplete
        const layer = menu.shadowRoot?.querySelector('.layer') as HTMLElement
        expect(menu.open).toBe(true)
        expect(layer.style.getPropertyValue('left')).toBe('15px')
        expect(layer.style.getPropertyValue('top')).toBe('31px')

        menu.xOffset = 42
        await menu.updateComplete
        await flush()
        expect(layer.style.getPropertyValue('left')).toBe('42px')

        await menu.hide()
        expect(menu.open).toBe(false)
    })

    it('supports menu items: button, link, text, checkable, radio groups, keepOpen, slots, shortcut, badge, and events', async () => {
        const host = mount(`
            <mdc-legacy-menu quick>
                <button slot="trigger" type="button">Open</button>
                <mdc-legacy-menu-item id="txt" type="text">Section</mdc-legacy-menu-item>
                <mdc-legacy-menu-item id="lnk" href="https://example.com" target="_blank" disabled>Docs</mdc-legacy-menu-item>
                <mdc-legacy-menu-item id="chk" checkable value="bold" shortcut="Ctrl+B" badge="NEW">
                    <span slot="leading">L</span>
                    <span slot="supporting">Toggle bold</span>
                    <span slot="trailing">T</span>
                    Bold
                </mdc-legacy-menu-item>
                <mdc-legacy-menu-item id="rad-a1" radio name="groupA" selected>A1</mdc-legacy-menu-item>
                <mdc-legacy-menu-item id="rad-a2" radio name="groupA">A2</mdc-legacy-menu-item>
                <mdc-legacy-menu-item id="rad-b1" radio name="groupB" selected>B1</mdc-legacy-menu-item>
                <mdc-legacy-menu-item id="keep" keep-open value="pin">Pin</mdc-legacy-menu-item>
                <mdc-legacy-menu-item id="plain" label="Save" value="save"></mdc-legacy-menu-item>
            </mdc-legacy-menu>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        const txt = host.querySelector('#txt') as MDCLegacyMenuItem
        const lnk = host.querySelector('#lnk') as MDCLegacyMenuItem
        const chk = host.querySelector('#chk') as MDCLegacyMenuItem
        const radA1 = host.querySelector('#rad-a1') as MDCLegacyMenuItem
        const radA2 = host.querySelector('#rad-a2') as MDCLegacyMenuItem
        const radB1 = host.querySelector('#rad-b1') as MDCLegacyMenuItem
        const keep = host.querySelector('#keep') as MDCLegacyMenuItem
        const plain = host.querySelector('#plain') as MDCLegacyMenuItem
        await Promise.all([
            menu.updateComplete, txt.updateComplete, lnk.updateComplete, chk.updateComplete,
            radA1.updateComplete, radA2.updateComplete, radB1.updateComplete, keep.updateComplete, plain.updateComplete,
        ])

        const selectedEvents: CustomEvent[] = []
        menu.addEventListener('select', (e) => selectedEvents.push(e as CustomEvent))

        await menu.show()

        // Text item renders <li> and ignores click/keyboard
        const txtContainer = txt.shadowRoot?.querySelector('li.container') as HTMLElement
        expect(txtContainer).not.toBeNull()
        txtContainer.click()
        txtContainer.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        expect(selectedEvents).toHaveLength(0)

        // Link item forces type='link', ignores disabled, prevents double activation on Enter
        expect(lnk.type).toBe('link')
        expect(lnk.isDisabled).toBe(false)
        const lnkEl = lnk.shadowRoot?.querySelector('a.container') as HTMLAnchorElement
        expect(lnkEl.getAttribute('href')).toBe('https://example.com')
        expect(lnkEl.getAttribute('target')).toBe('_blank')
        lnkEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        expect(selectedEvents).toHaveLength(0)

        // Checkable item toggles selected, exposes slots/shortcut/badge/aria-keyshortcuts, keeps menu open
        expect(chk.classList.contains('has-leading')).toBe(true)
        expect(chk.classList.contains('has-trailing')).toBe(true)
        expect(chk.classList.contains('has-supporting')).toBe(true)
        expect(chk.classList.contains('has-end')).toBe(true)
        const chkBtn = chk.shadowRoot?.querySelector('button.container') as HTMLButtonElement
        expect(chkBtn.getAttribute('role')).toBe('menuitemcheckbox')
        expect(chkBtn.getAttribute('aria-keyshortcuts')).toBe('Ctrl+B')
        expect(chk.shadowRoot?.querySelector('.shortcut')?.textContent).toBe('Ctrl+B')
        expect(chk.shadowRoot?.querySelector('.badge')?.textContent).toBe('NEW')

        chk.click()
        await chk.updateComplete
        expect(chk.selected).toBe(true)
        expect(chkBtn.getAttribute('aria-checked')).toBe('true')
        expect(menu.open).toBe(true)

        // Space keyup toggles back
        chkBtn.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }))
        chkBtn.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }))
        await chk.updateComplete
        expect(chk.selected).toBe(false)

        // Radio group isolation by name
        radA2.shadowRoot?.querySelector('button')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        await Promise.all([radA1.updateComplete, radA2.updateComplete, radB1.updateComplete])
        expect(radA2.selected).toBe(true)
        expect(radA1.selected).toBe(false)
        expect(radB1.selected).toBe(true)
        expect(menu.open).toBe(true)

        // keepOpen item keeps menu open
        keep.click()
        await flush()
        expect(menu.open).toBe(true)

        // Plain button item uses label as aria-label fallback, selects with value, and closes menu
        const plainBtn = plain.shadowRoot?.querySelector('button.container') as HTMLButtonElement
        expect(plainBtn.getAttribute('aria-label')).toBe('Save')
        plainBtn.click()
        await flush()
        expect(menu.open).toBe(false)
        expect(selectedEvents.at(-1)?.detail.item).toBe(plain)

        // Invalid item type throws
        plain.setAttribute('type', 'invalid')
        await expect(plain.updateComplete).rejects.toThrow(/Unsupported type/)
    })

    it('supports submenu hover-intent timers, keyboard navigation, RTL mirroring, 3-level cascade, and Escape hierarchy', async () => {
        const host = mount(`
            <mdc-legacy-menu quick>
                <button slot="trigger" type="button">Open</button>
                <mdc-legacy-menu-submenu id="outer" quick label="Outer">
                    <span slot="leading">I</span>
                    <mdc-legacy-menu-item id="o1" label="Alpha"></mdc-legacy-menu-item>
                    <mdc-legacy-menu-item id="o2" label="Beta"></mdc-legacy-menu-item>
                    <mdc-legacy-menu-submenu id="middle" quick label="Middle">
                        <mdc-legacy-menu-submenu id="inner" quick label="Inner">
                            <mdc-legacy-menu-item id="leaf" label="Leaf"></mdc-legacy-menu-item>
                        </mdc-legacy-menu-submenu>
                    </mdc-legacy-menu-submenu>
                </mdc-legacy-menu-submenu>
                <mdc-legacy-menu-item id="sibling-item" label="Other"></mdc-legacy-menu-item>
            </mdc-legacy-menu>
        `)
        const menu = host.querySelector('mdc-legacy-menu') as MDCLegacyMenu
        const outer = host.querySelector('#outer') as MDCLegacyMenuSubmenu
        const o1 = host.querySelector('#o1') as MDCLegacyMenuItem
        const o2 = host.querySelector('#o2') as MDCLegacyMenuItem
        const middle = host.querySelector('#middle') as MDCLegacyMenuSubmenu
        const inner = host.querySelector('#inner') as MDCLegacyMenuSubmenu
        const leaf = host.querySelector('#leaf') as MDCLegacyMenuItem
        await Promise.all([
            menu.updateComplete, outer.updateComplete, o1.updateComplete, o2.updateComplete,
            middle.updateComplete, inner.updateComplete, leaf.updateComplete,
        ])

        await menu.show()
        const outerTrigger = outer.shadowRoot?.querySelector('.trigger') as HTMLElement
        expect(outerTrigger.getAttribute('aria-expanded')).toBe('false')
        expect(outer.shadowRoot?.querySelector('.trigger-leading')?.hasAttribute('hidden')).toBe(false)

        // Open outer via ArrowRight -> focuses o1
        outer.focus()
        outerTrigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, composed: true }))
        await flush()
        await outer.updateComplete
        expect(outer.open).toBe(true)
        expect(outerTrigger.getAttribute('aria-expanded')).toBe('true')
        expect(document.activeElement).toBe(o1)

        // Nested navigation: ArrowDown, ArrowUp, Home, End, typeahead 'b' -> Beta
        o1.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, composed: true }))
        expect(document.activeElement).toBe(o2)
        o2.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, composed: true }))
        expect(document.activeElement).toBe(o1)
        o1.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, composed: true }))
        expect(document.activeElement).toBe(middle)
        middle.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', bubbles: true, composed: true }))
        expect(document.activeElement).toBe(o2)

        // 3-level cascade: open middle & inner, Escape closes inner only
        await middle.show()
        await inner.show()
        expect(inner.open).toBe(true)

        leaf.focus()
        leaf.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }))
        await flush()
        expect(inner.open).toBe(false)
        expect(middle.open).toBe(true)
        expect(outer.open).toBe(true)
        expect(menu.open).toBe(true)

        // Re-open inner and cascade hide from outer
        await inner.show()
        expect(inner.open).toBe(true)
        await outer.hide()
        expect(outer.open).toBe(false)
        expect(middle.open).toBe(false)
        expect(inner.open).toBe(false)

        // toggle() & close()
        await outer.toggle()
        expect(outer.open).toBe(true)
        await outer.close()
        expect(outer.open).toBe(false)

        // Space opens submenu; ArrowLeft closes & refocuses trigger
        outerTrigger.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, composed: true, cancelable: true }))
        await flush()
        expect(outer.open).toBe(true)
        o1.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, composed: true }))
        await flush()
        expect(outer.open).toBe(false)
        expect(outer.shadowRoot?.activeElement).toBe(outerTrigger)

        // RTL mirroring
        outer.setAttribute('dir', 'rtl')
        await outer.updateComplete
        expect(outer.getEffectivePlacement()).toBe('left-start')
        outerTrigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, composed: true }))
        await flush()
        expect(outer.open).toBe(true)
        o1.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, composed: true }))
        await flush()
        expect(outer.open).toBe(false)

        // Setting disabled while open closes submenu
        await outer.show()
        expect(outer.open).toBe(true)
        outer.disabled = true
        await outer.updateComplete
        await flush()
        expect(outer.open).toBe(false)
        await outer.toggle()
        expect(outer.open).toBe(false)
    })

    it('handles submenu hover-intent delays and mid-hide reopen in DOM', async () => {
        const host = mount(`
            <mdc-legacy-menu quick open>
                <button slot="trigger" type="button">Open</button>
                <mdc-legacy-menu-item label="First"></mdc-legacy-menu-item>
                <mdc-legacy-menu-submenu id="hover-sub" label="Hover" open-delay="200" close-delay="150">
                    <mdc-legacy-menu-item label="Child"></mdc-legacy-menu-item>
                </mdc-legacy-menu-submenu>
            </mdc-legacy-menu>
        `)
        const submenu = host.querySelector('#hover-sub') as MDCLegacyMenuSubmenu
        await submenu.updateComplete

        vi.useFakeTimers()

        const opened: Event[] = []
        const closed: Event[] = []
        submenu.addEventListener('submenu-opened', (e) => opened.push(e))
        submenu.addEventListener('submenu-closed', (e) => closed.push(e))

        // Hover enters -> opens after 200ms
        submenu.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }))
        await vi.advanceTimersByTimeAsync(199)
        expect(submenu.open).toBe(false)
        await vi.advanceTimersByTimeAsync(1)
        expect(submenu.open).toBe(true)
        expect(opened).toHaveLength(1)

        // Pointer leaves then re-enters before closeDelay -> stays open
        submenu.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }))
        await vi.advanceTimersByTimeAsync(100)
        submenu.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }))
        await vi.advanceTimersByTimeAsync(500)
        expect(submenu.open).toBe(true)

        // Pointer leaves -> closes after 150ms
        submenu.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }))
        await vi.advanceTimersByTimeAsync(149)
        expect(submenu.open).toBe(true)
        await vi.advanceTimersByTimeAsync(1)
        await Promise.resolve()
        await Promise.resolve()
        await Promise.resolve()
        expect(submenu.open).toBe(false)
        expect(closed).toHaveLength(1)

        // Pending open cancelled by pointerleave
        submenu.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }))
        await vi.advanceTimersByTimeAsync(60)
        submenu.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }))
        await vi.advanceTimersByTimeAsync(500)
        expect(submenu.open).toBe(false)

        vi.useRealTimers()

        // Mid-hide reopen via scheduleOpen()
        await submenu.show()
        const subSurface = submenu.shadowRoot?.querySelector('.nested-surface') as HTMLElement
        subSurface.dispatchEvent(makeAnimationEndEvent('mdc-legacy-submenu-enter'))
        await flush()

        Object.defineProperty(subSurface, 'getAnimations', {
            configurable: true,
            value: () => [{ finished: new Promise<void>(() => {}) }],
        })
        const hidePromise = submenu.hide()
        await flush()
        submenu.scheduleOpen()
        expect(submenu.open).toBe(true)
        subSurface.dispatchEvent(makeAnimationEndEvent('mdc-legacy-submenu-exit'))
        await hidePromise
        expect(submenu.open).toBe(true)
    })
})
