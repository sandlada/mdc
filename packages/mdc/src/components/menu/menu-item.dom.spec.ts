// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './menu-item'
import type { MDCMenuItem } from './menu-item'

describe('mdc-menu-item (DOM)', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('renders button, link, and text types with expected native roots and disabled semantics', async () => {
        const buttonItem = await fixture<MDCMenuItem>(html`<mdc-menu-item value="save">Save</mdc-menu-item>`)
        expect(buttonItem.shadowRoot!.querySelector('button[role="menuitem"]')).not.toBeNull()

        const linkItem = await fixture<MDCMenuItem>(html`
            <mdc-menu-item href="https://example.com" target="_blank" disabled>Docs</mdc-menu-item>
        `)
        const anchor = linkItem.shadowRoot!.querySelector('a[role="menuitem"]')
        expect(anchor).not.toBeNull()
        expect(anchor!.getAttribute('href')).toBe('https://example.com')
        expect(anchor!.getAttribute('target')).toBe('_blank')
        expect(linkItem.type).toBe('link')
        expect(linkItem.isDisabled).toBe(false)
        expect(anchor!.hasAttribute('aria-disabled')).toBe(false)

        const textItem = await fixture<MDCMenuItem>(html`<mdc-menu-item type="text">Header</mdc-menu-item>`)
        const li = textItem.shadowRoot!.querySelector('li[role="menuitem"]')
        expect(li).not.toBeNull()
        expect(li!.getAttribute('tabindex')).toBe('-1')
    })

    it('renders ARIA roles, selection, disabled, shortcut, and listTabIndex attributes', async () => {
        const checkbox = await fixture<MDCMenuItem>(html`
            <mdc-menu-item checkable selected shortcut="Control+K">Wrap</mdc-menu-item>
        `)
        const checkboxRoot = checkbox.shadowRoot!.querySelector('[role="menuitemcheckbox"]')!
        expect(checkboxRoot.getAttribute('aria-checked')).toBe('true')
        expect(checkboxRoot.getAttribute('aria-keyshortcuts')).toBe('Control+K')
        expect(checkbox.shadowRoot!.querySelector('.container')!.classList.contains('has-leading')).toBe(true)
        expect(checkbox.shadowRoot!.querySelector('.container')!.classList.contains('has-trailing')).toBe(true)

        const radio = await fixture<MDCMenuItem>(html`<mdc-menu-item radio>UTF-8</mdc-menu-item>`)
        const radioRoot = radio.shadowRoot!.querySelector('[role="menuitemradio"]')!
        expect(radioRoot.getAttribute('aria-checked')).toBe('false')

        const plainSelected = await fixture<MDCMenuItem>(html`<mdc-menu-item selected>Selected</mdc-menu-item>`)
        const plainRoot = plainSelected.shadowRoot!.querySelector('[role="menuitem"]')!
        expect(plainRoot.getAttribute('aria-selected')).toBe('true')

        plainSelected.listTabIndex = 7
        await plainSelected.updateComplete
        expect(plainRoot.getAttribute('tabindex')).toBe('7')

        plainSelected.disabled = true
        await plainSelected.updateComplete
        expect(plainRoot.getAttribute('aria-disabled')).toBe('true')
        expect(plainRoot.getAttribute('tabindex')).toBe('-1')
    })

    it('dispatches request-activation and item-activated on click, Enter, and Space keyup', async () => {
        const item = await fixture<MDCMenuItem>(html`<mdc-menu-item value="save">Save</mdc-menu-item>`)
        const requestEvents: CustomEvent[] = []
        const activatedEvents: CustomEvent[] = []
        item.addEventListener('request-activation', (e) => requestEvents.push(e as CustomEvent))
        item.addEventListener('item-activated', (e) => activatedEvents.push(e as CustomEvent))

        item.click()
        expect(requestEvents).toHaveLength(1)
        expect(activatedEvents).toHaveLength(1)
        expect(requestEvents[0].bubbles).toBe(true)
        expect(requestEvents[0].composed).toBe(true)
        expect(requestEvents[0].detail.item).toBe(item)
        expect('value' in requestEvents[0].detail).toBe(false)
        expect(activatedEvents[0].detail.item).toBe(item)
        expect(activatedEvents[0].detail.value).toBe('save')

        const root = item.shadowRoot!.querySelector('button')!
        const enterEvent = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
        root.dispatchEvent(enterEvent)
        expect(enterEvent.defaultPrevented).toBe(true)
        expect(activatedEvents).toHaveLength(2)

        const spaceDown = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
        root.dispatchEvent(spaceDown)
        expect(spaceDown.defaultPrevented).toBe(true)
        expect(activatedEvents).toHaveLength(2)

        const spaceUp = new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true })
        root.dispatchEvent(spaceUp)
        expect(spaceUp.defaultPrevented).toBe(true)
        expect(activatedEvents).toHaveLength(3)
    })

    it('blocks activation for disabled, soft-disabled, and text items, and leaves links to native navigation', async () => {
        const disabledItem = await fixture<MDCMenuItem>(html`<mdc-menu-item disabled>Disabled</mdc-menu-item>`)
        const softItem = await fixture<MDCMenuItem>(html`<mdc-menu-item soft-disabled disabled-cursor>Soft</mdc-menu-item>`)
        const textItem = await fixture<MDCMenuItem>(html`<mdc-menu-item type="text">Label</mdc-menu-item>`)
        const linkItem = await fixture<MDCMenuItem>(html`<mdc-menu-item href="https://example.com" disabled>Link</mdc-menu-item>`)

        const fired: Event[] = []
        for (const el of [disabledItem, softItem, textItem, linkItem]) {
            el.addEventListener('item-activated', (e) => fired.push(e))
        }

        const softRoot = softItem.shadowRoot!.querySelector('button')!
        const softClick = new MouseEvent('click', { bubbles: true, cancelable: true })
        softRoot.dispatchEvent(softClick)
        expect(softClick.defaultPrevented).toBe(true)

        disabledItem.shadowRoot!.querySelector('button')!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
        )
        textItem.shadowRoot!.querySelector('li')!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
        )
        expect(fired).toHaveLength(0)

        // Link items leave Enter/Space to native navigation (no synthetic item-activated on keydown)
        const linkRoot = linkItem.shadowRoot!.querySelector('a')!
        linkRoot.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
        linkRoot.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }))
        expect(fired).toHaveLength(0)

        // Clicking disabled-flagged link still activates because links are never disabled
        linkRoot.addEventListener('click', (e) => e.preventDefault(), { once: true })
        linkRoot.click()
        expect(fired).toHaveLength(1)
    })

    it('toggles selected on checkable items and keeps radio selected on repeat activation', async () => {
        const checkable = await fixture<MDCMenuItem>(html`<mdc-menu-item checkable>Wrap</mdc-menu-item>`)
        expect(checkable.selected).toBe(false)
        checkable.click()
        await checkable.updateComplete
        expect(checkable.selected).toBe(true)
        checkable.click()
        await checkable.updateComplete
        expect(checkable.selected).toBe(false)

        const radio = await fixture<MDCMenuItem>(html`<mdc-menu-item radio>UTF-8</mdc-menu-item>`)
        radio.click()
        await radio.updateComplete
        expect(radio.selected).toBe(true)
        radio.click()
        await radio.updateComplete
        expect(radio.selected).toBe(true)
    })

    it('renders badge for zero and hides trailing for empty badge, and rejects unsupported type/variant', async () => {
        const item = await fixture<MDCMenuItem>(html`<mdc-menu-item>Notifications</mdc-menu-item>`)
        const container = item.shadowRoot!.querySelector('.container')!

        item.badge = ''
        await item.updateComplete
        expect(container.classList.contains('has-trailing')).toBe(false)

        item.badge = 0
        await item.updateComplete
        expect(container.classList.contains('has-trailing')).toBe(true)
        expect(item.shadowRoot!.querySelector('mdc-badge')).not.toBeNull()

        const badType = document.createElement('mdc-menu-item') as MDCMenuItem
        badType.setAttribute('type', 'invalid')
        document.body.appendChild(badType)
        await expect(badType.updateComplete).rejects.toThrow(/Unsupported type/)

        const badVariant = document.createElement('mdc-menu-item') as MDCMenuItem
        badVariant.setAttribute('variant', 'invalid')
        document.body.appendChild(badVariant)
        await expect(badVariant.updateComplete).rejects.toThrow(/Unsupported variant/)
    })
})
