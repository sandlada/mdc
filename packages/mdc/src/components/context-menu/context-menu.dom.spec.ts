// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './context-menu'
import type { MDCContextMenu } from './context-menu'
import type { ContextMenuEntry } from './context-menu.interface'

const SampleItems: ContextMenuEntry[] = [
    { type: 'item', id: 'cut', label: 'Cut', shortcut: 'Ctrl+X' },
    { type: 'item', id: 'copy', label: 'Copy', disabled: true },
    { type: 'divider', id: 'div-1' },
    { type: 'checkbox', id: 'grid', label: 'Show Grid', checked: true },
    {
        type: 'submenu',
        id: 'share',
        label: 'Share',
        children: [
            { type: 'item', id: 'email', label: 'Email' },
            { type: 'item', id: 'slack', label: 'Slack' },
        ],
    },
]

describe('mdc-context-menu (DOM)', () => {
    it('renders menu ARIA roles, aria-checked, aria-disabled, aria-keyshortcuts, and aria-expanded', async () => {
        const el = await fixture<MDCContextMenu>(html`
            <mdc-context-menu label="Editor actions" quick .items=${SampleItems}>
                <div id="target" tabindex="0">Right-click me</div>
            </mdc-context-menu>
        `)
        await el.showAt(100, 100)
        await el.updateComplete

        const menu = el.shadowRoot?.querySelector('[role="menu"]')
        expect(menu).not.toBeNull()
        expect(menu?.getAttribute('aria-label')).toBe('Editor actions')

        const cut = el.shadowRoot?.querySelector('[data-entry-id="cut"]')
        expect(cut?.getAttribute('role')).toBe('menuitem')
        expect(cut?.getAttribute('aria-keyshortcuts')).toBe('Ctrl+X')
        expect(cut?.getAttribute('aria-disabled')).toBe('false')

        const copy = el.shadowRoot?.querySelector('[data-entry-id="copy"]')
        expect(copy?.getAttribute('aria-disabled')).toBe('true')

        expect(el.shadowRoot?.querySelector('[role="separator"]')).not.toBeNull()

        const grid = el.shadowRoot?.querySelector('[data-entry-id="grid"]')
        expect(grid?.getAttribute('role')).toBe('menuitemcheckbox')
        expect(grid?.getAttribute('aria-checked')).toBe('true')

        const share = el.shadowRoot?.querySelector('[data-entry-id="share"]')
        expect(share?.getAttribute('aria-haspopup')).toBe('menu')
        expect(share?.getAttribute('aria-expanded')).toBe('false')
    })

    it('opens via Shift+F10 / ContextMenu key, navigates with ArrowDown/Up/Home/End/ArrowRight/Left, and closes on Escape', async () => {
        const el = await fixture<MDCContextMenu>(html`
            <mdc-context-menu quick .items=${SampleItems}>
                <button id="ctx-target">Target</button>
            </mdc-context-menu>
        `)
        await el.updateComplete

        const target = el.querySelector<HTMLButtonElement>('#ctx-target')!
        target.focus()

        target.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true }))
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(true)

        const menu = el.shadowRoot?.querySelector<HTMLElement>('[role="menu"]')!
        // First focusable is 'cut' (index 0)
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('cut')

        // ArrowDown skips disabled 'copy' and divider -> 'grid'
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        await el.updateComplete
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('grid')

        // End -> 'share'
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
        await el.updateComplete
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('share')

        // ArrowRight opens submenu and moves focus to its first nested item
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        await el.updateComplete
        await el.updateComplete
        expect(el.shadowRoot?.querySelector('[data-entry-id="share"]')?.getAttribute('aria-expanded')).toBe('true')
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('email')

        // ArrowDown inside submenu navigates nested items ('email' -> 'slack')
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        await el.updateComplete
        await el.updateComplete
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('slack')

        // Escape when submenu is open closes only the submenu and refocuses trigger
        const slackBtn = el.shadowRoot?.activeElement as HTMLElement
        slackBtn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
        await el.updateComplete
        await el.updateComplete
        expect(el.open).toBe(true)
        expect(el.shadowRoot?.querySelector('[data-entry-id="share"]')?.getAttribute('aria-expanded')).toBe('false')
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('share')

        // ArrowRight reopens submenu -> ArrowLeft closes submenu and refocuses trigger
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        await el.updateComplete
        await el.updateComplete
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('email')

        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
        await el.updateComplete
        await el.updateComplete
        expect(el.shadowRoot?.querySelector('[data-entry-id="share"]')?.getAttribute('aria-expanded')).toBe('false')
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('share')

        // Home -> 'cut'
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
        await el.updateComplete
        await el.updateComplete
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('cut')

        // Escape closes menu when no submenu is open
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(false)
        expect(document.activeElement).toBe(target)
    })

    it('supports typeahead from current item and ignores horizontal arrows on non-submenu items', async () => {
        const el = await fixture<MDCContextMenu>(html`
            <mdc-context-menu quick .items=${SampleItems}>
                <button id="ctx-target">Target</button>
            </mdc-context-menu>
        `)
        await el.showAt(80, 80)
        await el.updateComplete

        const menu = el.shadowRoot?.querySelector<HTMLElement>('[role="menu"]')!
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('cut')

        // Horizontal arrow on non-submenu item should not advance focus
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        await el.updateComplete
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('cut')

        // Typeahead 's' matches 'Share' (skips 'Show Grid' unless prefix matches)
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 's', bubbles: true }))
        await el.updateComplete
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('grid')

        // Pressing 's' again wraps/advances from current ('grid') to 'share'
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 's', bubbles: true }))
        await el.updateComplete
        expect(el.shadowRoot?.activeElement?.getAttribute('data-entry-id')).toBe('share')
    })

    it('matches mdc-menu submenu trigger click (non-toggling), hover-intent open delay (120ms), and sibling close delay (250ms)', async () => {
        const el = await fixture<MDCContextMenu>(html`
            <mdc-context-menu quick .items=${SampleItems}>
                <div>Target</div>
            </mdc-context-menu>
        `)
        await el.showAt(80, 80)
        await el.updateComplete

        const shareBtn = el.shadowRoot?.querySelector<HTMLButtonElement>('[data-entry-id="share"]')!
        shareBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
        await el.updateComplete
        expect(shareBtn.getAttribute('aria-expanded')).toBe('true')
        expect(el.shadowRoot?.querySelector('.submenu-surface')).not.toBeNull()

        // Pitfall #13 / mdc-menu parity: clicking an open submenu trigger stays open
        shareBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
        await el.updateComplete
        expect(shareBtn.getAttribute('aria-expanded')).toBe('true')
        expect(el.shadowRoot?.querySelector('.submenu-surface')).not.toBeNull()

        // Close submenu via Escape before testing hover intent
        shareBtn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await el.updateComplete
        expect(shareBtn.getAttribute('aria-expanded')).toBe('false')

        // Hover intent waits openDelay (120ms) before opening
        const submenuRow = shareBtn.closest('.submenu-row')!
        submenuRow.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }))
        await new Promise((r) => setTimeout(r, 40))
        await el.updateComplete
        expect(shareBtn.getAttribute('aria-expanded')).toBe('false')

        await new Promise((r) => setTimeout(r, 110))
        await el.updateComplete
        expect(shareBtn.getAttribute('aria-expanded')).toBe('true')

        // Move focus away from share before testing sibling-hover close delay (250ms)
        const cutBtn = el.shadowRoot?.querySelector<HTMLButtonElement>('[data-entry-id="cut"]')!
        cutBtn.focus()
        cutBtn.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))
        await new Promise((r) => setTimeout(r, 80))
        await el.updateComplete
        expect(shareBtn.getAttribute('aria-expanded')).toBe('true')

        await new Promise((r) => setTimeout(r, 220))
        await el.updateComplete
        expect(shareBtn.getAttribute('aria-expanded')).toBe('false')
    })

    it('dismisses on outside click and respects closeOnScroll', async () => {
        const el = await fixture<MDCContextMenu>(html`
            <mdc-context-menu quick .items=${SampleItems}>
                <div class="region">Target</div>
            </mdc-context-menu>
        `)
        await el.showAt(80, 80)
        await el.updateComplete
        expect(el.open).toBe(true)

        // Clicking inside the menu surface keeps it open
        const surface = el.shadowRoot?.querySelector<HTMLElement>('.surface')!
        surface.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        await new Promise((r) => setTimeout(r, 0))
        expect(el.open).toBe(true)

        // Clicking outside dismisses it
        document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(false)

        // closeOnScroll = false keeps menu open on scroll
        el.closeOnScroll = false
        await el.showAt(80, 80)
        await el.updateComplete
        window.dispatchEvent(new Event('scroll'))
        await new Promise((r) => setTimeout(r, 0))
        expect(el.open).toBe(true)

        // closeOnScroll = true dismisses on scroll
        el.closeOnScroll = true
        window.dispatchEvent(new Event('scroll'))
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(false)
    })

    it('renders custom <slot name="menu"> content in place of declarative items', async () => {
        const el = await fixture<MDCContextMenu>(html`
            <mdc-context-menu quick .items=${SampleItems}>
                <div>Target</div>
                <div slot="menu" class="custom-menu">
                    <button type="button" role="menuitem">Custom Action</button>
                </div>
            </mdc-context-menu>
        `)
        await el.showAt(50, 50)
        await el.updateComplete

        expect(el.shadowRoot?.querySelector('[data-entry-id="cut"]')).toBeNull()
        const slot = el.shadowRoot?.querySelector<HTMLSlotElement>('slot[name="menu"]')
        expect(slot?.assignedElements().length).toBe(1)
    })

    it('promotes surface and submenu-surface to popover top layer and uses inward focus rings', async () => {
        const el = await fixture<MDCContextMenu>(html`
            <mdc-context-menu quick .items=${SampleItems}>
                <div>Target</div>
            </mdc-context-menu>
        `)

        const surface = el.shadowRoot?.querySelector<HTMLElement>('.surface')!
        expect(surface.getAttribute('popover')).toBe('manual')

        let popoverOpen = false
        let showCalls = 0
        let hideCalls = 0
        surface.showPopover = () => {
            showCalls++
            popoverOpen = true
        }
        surface.hidePopover = () => {
            hideCalls++
            popoverOpen = false
        }
        const origMatches = surface.matches.bind(surface)
        surface.matches = (selector: string) => selector === ':popover-open' ? popoverOpen : origMatches(selector)

        await el.showAt(80, 80)
        await el.updateComplete
        expect(showCalls).toBe(1)

        const enabledRing = el.shadowRoot?.querySelector('[data-entry-id="cut"] mdc-focus-ring')
        const disabledRing = el.shadowRoot?.querySelector('[data-entry-id="copy"] mdc-focus-ring')
        const submenuTriggerRing = el.shadowRoot?.querySelector('[data-entry-id="share"] mdc-focus-ring')
        expect(enabledRing?.hasAttribute('inward')).toBe(true)
        expect(enabledRing?.hasAttribute('disabled')).toBe(false)
        expect(disabledRing?.hasAttribute('inward')).toBe(true)
        expect(disabledRing?.hasAttribute('disabled')).toBe(true)
        expect(submenuTriggerRing?.hasAttribute('inward')).toBe(true)

        const shareBtn = el.shadowRoot?.querySelector<HTMLButtonElement>('[data-entry-id="share"]')!
        shareBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
        await el.updateComplete
        const submenuSurface = el.shadowRoot?.querySelector<HTMLElement>('.submenu-surface')!
        expect(submenuSurface.getAttribute('popover')).toBe('manual')

        await el.hide()
        await el.updateComplete
        expect(hideCalls).toBe(1)
    })

    it('plays WAAPI enter and exit animations on submenu-surface when quick is false', async () => {
        const el = await fixture<MDCContextMenu>(html`
            <mdc-context-menu .items=${SampleItems}>
                <div>Target</div>
            </mdc-context-menu>
        `)

        const origMatchMedia = window.matchMedia
        window.matchMedia = ((query: string) => ({
            matches: false,
            media: query,
            onchange: null,
            addListener: () => {},
            removeListener: () => {},
            addEventListener: () => {},
            removeEventListener: () => {},
            dispatchEvent: () => false,
        })) as unknown as typeof window.matchMedia

        const animateCalls: Array<{ target: string; firstOpacity: unknown; secondOpacity: unknown }> = []
        const proto = HTMLElement.prototype
        const origAnimate = proto.animate
        proto.animate = function (this: HTMLElement, keyframes: Keyframe[] | PropertyIndexedKeyframes | null) {
            const frames = Array.isArray(keyframes) ? keyframes : []
            animateCalls.push({
                target: this.className,
                firstOpacity: frames[0]?.['opacity'],
                secondOpacity: frames[frames.length - 1]?.['opacity'],
            })
            return {
                finished: Promise.resolve(),
                cancel: () => {},
            } as unknown as Animation
        }

        try {
            await el.showAt(80, 80)
            await el.updateComplete

            const shareBtn = el.shadowRoot?.querySelector<HTMLButtonElement>('[data-entry-id="share"]')!
            shareBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
            await el.updateComplete
            await new Promise((r) => setTimeout(r, 20))

            const submenuOpenAnim = animateCalls.find(
                (entry) => entry.target.includes('submenu-surface') && entry.firstOpacity === 0 && entry.secondOpacity === 1,
            )
            expect(submenuOpenAnim).toBeDefined()

            shareBtn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
            await el.updateComplete
            await new Promise((r) => setTimeout(r, 20))

            const submenuCloseAnim = animateCalls.find(
                (entry) => entry.target.includes('submenu-surface') && entry.firstOpacity === 1 && entry.secondOpacity === 0,
            )
            expect(submenuCloseAnim).toBeDefined()
        } finally {
            proto.animate = origAnimate
            window.matchMedia = origMatchMedia
        }
    })
})
