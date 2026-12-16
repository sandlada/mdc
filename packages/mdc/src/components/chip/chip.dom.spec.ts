// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture, mockMatchMedia, nextFrame, oneEvent, pressKey } from '../../utils/testing/fixture'
import './chip'
import './chip-set'
import type { MDCChip } from './chip'
import type { MDCChipSet } from './chip-set'
import { ChipCloseEvent, ChipNavigateEvent, ChipToggleEvent } from './chip.interface'

describe('mdc-chip (DOM)', () => {
    it('renders label and reflects disabled state', async () => {
        const el = await fixture<MDCChip>(html`<mdc-chip label="Filter"></mdc-chip>`)
        expect(el.label).toBe('Filter')
        expect(el.disabled).toBe(false)

        el.disabled = true
        await el.updateComplete
        expect(el.disabled).toBe(true)
    })

    it('supports soft-disabled and disabled-cursor', async () => {
        const el = await fixture<MDCChip>(html`<mdc-chip label="Filter" soft-disabled disabled-cursor></mdc-chip>`)
        const primary = el.shadowRoot!.querySelector('.container') as HTMLElement

        expect(el.softDisabled).toBe(true)
        expect(primary.getAttribute('aria-disabled')).toBe('true')
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
        expect(getComputedStyle(primary).cursor).toBe('not-allowed')
    })

    it('dispatches chip-navigate for assist/suggestion chips and supports elevated, href, and trailing-icon slots', async () => {
        const assist = await fixture<MDCChip>(html`
            <mdc-chip variant="assist" elevated></mdc-chip>
        `)
        const iconEl = document.createElement('span')
        iconEl.slot = 'icon'
        iconEl.textContent = '*'
        const trailingEl = document.createElement('span')
        trailingEl.slot = 'trailing-icon'
        trailingEl.textContent = '>'
        assist.append(iconEl, document.createTextNode('Open Docs'), trailingEl)
        await nextFrame()
        await assist.updateComplete

        const container = assist.shadowRoot!.querySelector('.container') as HTMLButtonElement
        expect(container.getAttribute('role')).toBe('button')
        expect(container.classList.contains('elevated')).toBe(true)
        expect(container.classList.contains('has-icon')).toBe(true)
        expect(container.classList.contains('has-trailing')).toBe(true)
        expect(assist.shadowRoot!.querySelector('mdc-elevation')).not.toBeNull()
        expect(assist.effectiveLabel).toBe('Open Docs')
        expect(assist.resolvedValue).toBe('Open Docs')

        const navPromise = oneEvent<CustomEvent>(assist, ChipNavigateEvent)
        container.click()
        const navEvt = await navPromise
        expect(navEvt.detail.chip).toBe(assist)

        // Suggestion chip with href renders <a role="link">
        const linkChip = await fixture<MDCChip>(html`
            <mdc-chip variant="suggestion" label="MD3" href="https://m3.material.io" target="_blank"></mdc-chip>
        `)
        const anchor = linkChip.shadowRoot!.querySelector('a.container') as HTMLAnchorElement
        expect(anchor).not.toBeNull()
        expect(anchor.getAttribute('role')).toBe('link')
        expect(anchor.getAttribute('href')).toBe('https://m3.material.io')
        expect(anchor.getAttribute('target')).toBe('_blank')

        // Disabled link omits href and blocks click
        linkChip.disabled = true
        await linkChip.updateComplete
        expect(anchor.hasAttribute('href')).toBe(false)
        expect(anchor.getAttribute('aria-disabled')).toBe('true')
        const onNav = vi.fn()
        linkChip.addEventListener(ChipNavigateEvent, onNav)
        anchor.click()
        expect(onNav).not.toHaveBeenCalled()
    })

    it('toggles filter chips, manages checkmark animation state, and supports hide-checkmark and avatar/selected-icon slots', async () => {
        const filter = await fixture<MDCChip>(html`
            <mdc-chip variant="filter" label="Vegetarian" value="veg"></mdc-chip>
        `)
        expect(filter.resolvedValue).toBe('veg')

        const togglePromise = oneEvent<CustomEvent>(filter, ChipToggleEvent)
        filter.shadowRoot!.querySelector<HTMLButtonElement>('.container')!.click()
        const toggleEvt = await togglePromise
        await filter.updateComplete

        expect(toggleEvt.detail.selected).toBe(true)
        expect(filter.selected).toBe(true)
        const container = filter.shadowRoot!.querySelector('.container')!
        expect(container.getAttribute('aria-checked')).toBe('true')
        expect(container.classList.contains('selecting')).toBe(true)

        // Checkmark animationend clears selecting state
        const leading = filter.shadowRoot!.querySelector('.leading')!
        const selectAnim = new Event('animationend')
        Object.defineProperty(selectAnim, 'animationName', { value: 'chip-checkmark-draw-in' })
        leading.dispatchEvent(selectAnim)
        await filter.updateComplete
        expect(container.classList.contains('selecting')).toBe(false)

        // Deselect enters deselecting state and clears on animationend
        filter.selected = false
        await filter.updateComplete
        expect(container.classList.contains('deselecting')).toBe(true)
        const collapseAnim = new Event('animationend')
        Object.defineProperty(collapseAnim, 'animationName', { value: 'chip-checkmark-collapse' })
        leading.dispatchEvent(collapseAnim)
        await filter.updateComplete
        expect(container.classList.contains('deselecting')).toBe(false)

        // Slotted avatar + selected-icon + hideCheckmark + reduced motion
        const media = mockMatchMedia(true)
        try {
            const avatarChip = await fixture<MDCChip>(html`
                <mdc-chip variant="filter" avatar hide-checkmark selected></mdc-chip>
            `)
            const img = document.createElement('img')
            img.slot = 'icon'
            img.alt = ''
            const selIcon = document.createElement('span')
            selIcon.slot = 'selected-icon'
            selIcon.textContent = 'OK'
            const lbl = document.createElement('span')
            lbl.textContent = 'Alex'
            avatarChip.append(img, selIcon, lbl)
            await nextFrame()
            await avatarChip.updateComplete
            expect(avatarChip.hasAvatar).toBe(true)
            expect(avatarChip.hasSelectedIcon).toBe(true)
            expect(avatarChip.hasLabel).toBe(true)
            expect(avatarChip.shadowRoot!.querySelector('.container')!.classList.contains('hide-checkmark')).toBe(true)

            const explicitAvatar = await fixture<MDCChip>(html`
                <mdc-chip variant="filter"></mdc-chip>
            `)
            const avatarEl = document.createElement('span')
            avatarEl.slot = 'avatar'
            avatarEl.textContent = 'A'
            explicitAvatar.append(avatarEl, document.createTextNode('Sam'))
            await nextFrame()
            await explicitAvatar.updateComplete
            expect(explicitAvatar.hasAvatar).toBe(true)
        } finally {
            media.restore()
        }
    })

    it('supports removable input chips, Delete/Backspace keyboard close, remove-only, no-remove, and href split mode', async () => {
        const inputChip = await fixture<MDCChip>(html`
            <mdc-chip variant="input" label="TypeScript"></mdc-chip>
        `)
        const primaryBtn = inputChip.shadowRoot!.querySelector('.primary-action') as HTMLButtonElement
        const closeBtn = inputChip.shadowRoot!.querySelector('.trailing-action') as HTMLButtonElement
        expect(primaryBtn).not.toBeNull()
        expect(closeBtn.getAttribute('aria-label')).toBe('Remove TypeScript')
        expect(inputChip.rippleControl).toBe(primaryBtn)
        expect(inputChip.focusRingControl).toBe(primaryBtn)

        // Primary click toggles selection
        primaryBtn.click()
        await inputChip.updateComplete
        expect(inputChip.selected).toBe(true)
        expect(primaryBtn.getAttribute('aria-pressed')).toBe('true')

        // Focus & blur delegate to primary action
        inputChip.focus()
        expect(inputChip.shadowRoot!.activeElement).toBe(primaryBtn)
        inputChip.blur()

        // Delete / Backspace on primary and trailing action dispatch chip-close
        const closeEvents: CustomEvent[] = []
        inputChip.addEventListener(ChipCloseEvent, (e) => closeEvents.push(e as CustomEvent))

        pressKey(primaryBtn, 'Delete')
        pressKey(closeBtn, 'Backspace')
        closeBtn.click()
        expect(closeEvents).toHaveLength(3)

        // remove-only renders .primary-content and delegates focus to trailing-action
        const removeOnly = await fixture<MDCChip>(html`
            <mdc-chip variant="input" remove-only aria-label-remove="Delete tag">Tag</mdc-chip>
        `)
        expect(removeOnly.shadowRoot!.querySelector('.primary-content')).not.toBeNull()
        expect(removeOnly.rippleControl).toBeNull()
        expect(removeOnly.focusRingControl).toBeNull()
        removeOnly.focus()
        expect(removeOnly.shadowRoot!.activeElement).toBe(removeOnly.shadowRoot!.querySelector('.trailing-action'))

        // no-remove renders single button without trailing-action
        const noRemove = await fixture<MDCChip>(html`
            <mdc-chip variant="input" no-remove label="Locked"></mdc-chip>
        `)
        expect(noRemove.shadowRoot!.querySelector('.trailing-action')).toBeNull()

        // href split input chip
        const linkInput = await fixture<MDCChip>(html`
            <mdc-chip variant="input" label="Link" href="https://example.com"></mdc-chip>
        `)
        expect(linkInput.shadowRoot!.querySelector('a.primary-action')).not.toBeNull()

        // Disabled blocks close(), click, and Enter/Space keydown
        inputChip.softDisabled = true
        await inputChip.updateComplete
        const countBefore = closeEvents.length
        inputChip.close()
        closeBtn.click()
        const enterEvt = pressKey(primaryBtn, 'Enter')
        const spaceEvt = pressKey(closeBtn, ' ')
        expect(enterEvt.defaultPrevented).toBe(true)
        expect(spaceEvt.defaultPrevented).toBe(true)
        expect(closeEvents).toHaveLength(countBefore)

        // always-focusable keeps disabled chip focusable
        inputChip.softDisabled = false
        inputChip.disabled = true
        inputChip.alwaysFocusable = true
        await inputChip.updateComplete
        expect(primaryBtn.tabIndex).toBe(0)
        expect(primaryBtn.getAttribute('aria-disabled')).toBe('true')
    })
})

describe('mdc-chip-set (DOM)', () => {
    it('renders role="toolbar" and manages roving tabindex with ArrowRight / ArrowLeft / Home / End', async () => {
        const el = await fixture<MDCChipSet>(html`
            <mdc-chip-set aria-label="Filters">
                <mdc-chip variant="filter" label="One"></mdc-chip>
                <mdc-chip variant="filter" label="Two" disabled></mdc-chip>
                <mdc-chip variant="filter" label="Three"></mdc-chip>
            </mdc-chip-set>
        `)
        await el.updateComplete

        const container = el.shadowRoot!.querySelector('.container')!
        expect(container.getAttribute('role')).toBe('toolbar')

        const chips = Array.from(el.querySelectorAll('mdc-chip')) as MDCChip[]
        await nextFrame()
        await Promise.all(chips.map((c) => c.updateComplete))

        chips[0].focus()
        chips[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, composed: true }))
        expect(document.activeElement).toBe(chips[2])

        chips[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, composed: true }))
        expect(document.activeElement).toBe(chips[0])

        chips[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, composed: true }))
        expect(document.activeElement).toBe(chips[2])
    })

    it('enforces single-select and dispatches chip-set-selection', async () => {
        const el = await fixture<MDCChipSet>(html`
            <mdc-chip-set single-select>
                <mdc-chip variant="filter" label="A" selected></mdc-chip>
                <mdc-chip variant="filter" label="B"></mdc-chip>
            </mdc-chip-set>
        `)
        await el.updateComplete

        const chips = Array.from(el.querySelectorAll('mdc-chip')) as MDCChip[]
        await nextFrame()
        await Promise.all(chips.map((c) => c.updateComplete))

        expect(el.selectedValues).toEqual(['A'])

        const selPromise = oneEvent<CustomEvent>(el, 'chip-set-selection')
        chips[1].shadowRoot!.querySelector<HTMLElement>('.container')!.click()
        await selPromise
        await el.updateComplete

        expect(chips[0].selected).toBe(false)
        expect(chips[1].selected).toBe(true)
    })
})
