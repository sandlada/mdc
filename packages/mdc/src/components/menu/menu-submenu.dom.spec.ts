// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'

const PositionMockState = vi.hoisted(() => ({
    autoUpdateArgs: undefined as unknown[] | undefined,
    autoUpdateCalls: 0,
    autoUpdateCleaned: false,
    computePositionArgs: undefined as unknown[] | undefined,
    computePositionCalls: 0,
    reset() {
        this.autoUpdateArgs = undefined
        this.autoUpdateCalls = 0
        this.autoUpdateCleaned = false
        this.computePositionArgs = undefined
        this.computePositionCalls = 0
    },
}))

vi.mock('@floating-ui/dom', () => ({
    autoUpdate: (...args: unknown[]) => {
        PositionMockState.autoUpdateArgs = args
        PositionMockState.autoUpdateCalls += 1
        return () => {
            PositionMockState.autoUpdateCleaned = true
        }
    },
    computePosition: async (...args: unknown[]) => {
        PositionMockState.computePositionArgs = args
        PositionMockState.computePositionCalls += 1
        return { x: 7, y: 9 }
    },
    offset: (value: unknown) => ({ name: 'offset', options: value }),
    flip: () => ({ name: 'flip' }),
    shift: (value: unknown) => ({ name: 'shift', options: value }),
}))

import './menu-submenu'
import './menu-item'
import './menu-group'
import type { MDCMenuSubmenu } from './menu-submenu'
import type { MDCMenuItem } from './menu-item'
import type { MDCMenuGroup } from './menu-group'

describe('mdc-menu-submenu (DOM)', () => {
    beforeEach(() => {
        PositionMockState.reset()
    })

    afterEach(() => {
        vi.useRealTimers()
        document.body.innerHTML = ''
    })

    it('renders trigger with role="menuitem", aria-expanded sync, section-label slot, and ripple/focusRing controls', async () => {
        const submenu = await fixture<MDCMenuSubmenu>(html`
            <mdc-menu-submenu quick label="More">
                <span slot="section-label">Section</span>
                <mdc-menu-item value="one">One</mdc-menu-item>
            </mdc-menu-submenu>
        `)

        const trigger = submenu.shadowRoot!.querySelector<HTMLElement>('.trigger')!
        expect(trigger.getAttribute('role')).toBe('menuitem')
        expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
        expect(trigger.getAttribute('aria-expanded')).toBe('false')
        expect(submenu.rippleControl).toBe(trigger)
        expect(submenu.focusRingControl).toBe(trigger)

        await submenu.show()
        await submenu.updateComplete
        expect(trigger.getAttribute('aria-expanded')).toBe('true')

        await submenu.hide()
        await submenu.updateComplete
        expect(trigger.getAttribute('aria-expanded')).toBe('false')

        submenu.disabled = true
        await submenu.updateComplete
        expect(submenu.rippleControl).toBeNull()
        expect(submenu.focusRingControl).toBeNull()
    })

    it('opens on trigger click and stays open when clicked while already open or closing via hover', async () => {
        vi.useFakeTimers()
        const submenu = await fixture<MDCMenuSubmenu>(html`
            <mdc-menu-submenu quick label="Share">
                <mdc-menu-item value="email">Email</mdc-menu-item>
            </mdc-menu-submenu>
        `)
        const trigger = submenu.shadowRoot!.querySelector<HTMLElement>('.trigger')!

        submenu.scheduleOpen()
        trigger.click()
        await submenu.updateComplete
        expect(submenu.open).toBe(true)

        trigger.click()
        await submenu.updateComplete
        expect(submenu.open).toBe(true)

        submenu.scheduleClose()
        trigger.click()
        vi.advanceTimersByTime(1000)
        await submenu.updateComplete
        expect(submenu.open).toBe(true)
    })

    it('cancels pending hover close on focusin and keeps open while focus is within', async () => {
        vi.useFakeTimers()
        const submenu = await fixture<MDCMenuSubmenu>(html`
            <mdc-menu-submenu quick label="Share">
                <mdc-menu-item value="email">Email</mdc-menu-item>
            </mdc-menu-submenu>
        `)
        const item = submenu.querySelector('mdc-menu-item') as MDCMenuItem
        await item.updateComplete

        await submenu.show()
        await submenu.updateComplete

        submenu.scheduleClose()
        vi.advanceTimersByTime(100)
        item.focus()
        submenu.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
        vi.advanceTimersByTime(1000)
        expect(submenu.open).toBe(true)
    })

    it('navigates nested items with ArrowDown, ArrowUp, Home, End, skips disabled items, and ignores trigger ArrowDown', async () => {
        const submenu = await fixture<MDCMenuSubmenu>(html`
            <mdc-menu-submenu quick label="Format">
                <mdc-menu-item value="bold">Bold</mdc-menu-item>
                <mdc-menu-item value="italic" disabled>Italic</mdc-menu-item>
                <mdc-menu-item value="underline">Underline</mdc-menu-item>
            </mdc-menu-submenu>
        `)
        const items = Array.from(submenu.querySelectorAll('mdc-menu-item')) as MDCMenuItem[]
        await Promise.all(items.map((i) => i.updateComplete))

        await submenu.show()
        await submenu.updateComplete

        // ArrowDown on trigger itself does not navigate nested items
        const triggerDown = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
        submenu.dispatchEvent(triggerDown)
        expect(triggerDown.defaultPrevented).toBe(false)

        items[0].focus()
        items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
        expect(document.activeElement).toBe(items[2])

        items[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
        expect(document.activeElement).toBe(items[0])

        items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
        expect(document.activeElement).toBe(items[2])

        items[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }))
        expect(document.activeElement).toBe(items[0])

        items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }))
        expect(document.activeElement).toBe(items[2])
    })

    it('propagates variant to nested children and rejects unsupported variant', async () => {
        const submenu = await fixture<MDCMenuSubmenu>(html`
            <mdc-menu-submenu quick variant="vibrant" label="Tools">
                <mdc-menu-item value="a">A</mdc-menu-item>
                <mdc-menu-group>
                    <mdc-menu-item value="b">B</mdc-menu-item>
                </mdc-menu-group>
            </mdc-menu-submenu>
        `)
        const item = submenu.querySelector(':scope > mdc-menu-item') as MDCMenuItem
        const group = submenu.querySelector('mdc-menu-group') as MDCMenuGroup
        await Promise.all([item.updateComplete, group.updateComplete])

        expect(item.variant).toBe('vibrant')
        expect(group.variant).toBe('vibrant')

        const bad = document.createElement('mdc-menu-submenu') as MDCMenuSubmenu
        bad.setAttribute('variant', 'invalid')
        document.body.appendChild(bad)
        await expect(bad.updateComplete).rejects.toThrow(/Unsupported variant/)
    })

    it('positions nested surface via floating-ui, mirrors in RTL, and stops autoUpdate on hide', async () => {
        const submenu = await fixture<MDCMenuSubmenu>(html`
            <mdc-menu-submenu quick label="Export" placement="right-start">
                <mdc-menu-item value="pdf">PDF</mdc-menu-item>
            </mdc-menu-submenu>
        `)

        const trigger = submenu.shadowRoot!.querySelector<HTMLElement>('.trigger')!
        const surface = submenu.shadowRoot!.querySelector<HTMLElement>('.surface')!

        await submenu.show()
        await submenu.updateComplete

        expect(PositionMockState.autoUpdateCalls).toBe(1)
        expect(PositionMockState.autoUpdateArgs?.[0]).toBe(trigger)
        expect(PositionMockState.autoUpdateArgs?.[1]).toBe(surface)
        expect(PositionMockState.computePositionCalls).toBeGreaterThanOrEqual(1)
        const config = PositionMockState.computePositionArgs?.[2] as {
            placement: string
            middleware: Array<{ name: string }>
        }
        expect(config.placement).toBe('right-start')
        expect(config.middleware.map((entry) => entry.name)).toEqual(['offset', 'flip', 'shift'])
        expect(surface.style.left).toBe('7px')
        expect(surface.style.top).toBe('9px')

        await submenu.hide()
        await submenu.updateComplete
        expect(PositionMockState.autoUpdateCleaned).toBe(true)
        expect(surface.style.left).toBe('7px')
        expect(surface.style.top).toBe('9px')

        // Mirrors placement in RTL
        submenu.setAttribute('dir', 'rtl')
        await submenu.updatePosition()
        const rtlConfig = PositionMockState.computePositionArgs?.[2] as { placement: string }
        expect(rtlConfig.placement).toBe('left-start')
    })

    it('closes nested open descendants recursively and respects Escape hierarchy', async () => {
        const outer = await fixture<MDCMenuSubmenu>(html`
            <mdc-menu-submenu quick label="Outer">
                <mdc-menu-submenu quick label="Inner">
                    <mdc-menu-item value="leaf">Leaf</mdc-menu-item>
                </mdc-menu-submenu>
            </mdc-menu-submenu>
        `)
        const inner = outer.querySelector('mdc-menu-submenu') as MDCMenuSubmenu
        await inner.updateComplete

        await outer.show()
        await inner.show()
        await Promise.all([outer.updateComplete, inner.updateComplete])

        expect(outer.open).toBe(true)
        expect(inner.open).toBe(true)

        // Escape inside inner closes inner first, keeping outer open
        const leaf = inner.querySelector('mdc-menu-item') as MDCMenuItem
        leaf.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true, cancelable: true }))
        await Promise.all([outer.updateComplete, inner.updateComplete])
        expect(inner.open).toBe(false)
        expect(outer.open).toBe(true)

        // Cascade hide closes inner when outer hides
        await inner.show()
        expect(inner.open).toBe(true)
        await outer.hide()
        expect(outer.open).toBe(false)
        expect(inner.open).toBe(false)
    })
})
