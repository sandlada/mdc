// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture, nextFrame, type LitElementLike } from '../../utils/testing/fixture'
import './button'
import './toggle-button'
import type { MDCButton } from './button'
import type { MDCTogglableButton } from './toggle-button'

describe('mdc-button (DOM)', () => {
    it.each(['mdc-button', 'mdc-toggle-button'] as const)('displays a plain-text label in %s', async (tag) => {
        const el = await fixture<HTMLElementTagNameMap[typeof tag]>(`<${tag}>Save</${tag}>`)

        const label = el.shadowRoot!.querySelector('.label')!
        expect(getComputedStyle(label).display).not.toBe('none')
    })

    it.each([
        ['<span>Save</span>', true],
        ['<span slot="icon">+</span>Save', true],
        ['<span slot="icon">+</span>\n    ', false],
    ])('uses the expected label visibility for %j', async (content, visible) => {
        const el = await fixture<MDCButton>(`<mdc-button>${content}</mdc-button>`)
        await nextFrame()

        const label = el.shadowRoot!.querySelector('.label')!
        expect(getComputedStyle(label).display !== 'none').toBe(visible)
    })

    it('updates label visibility when the assigned text node changes in place', async () => {
        const el = await fixture<MDCButton>('<mdc-button> </mdc-button>')
        await nextFrame()
        const text = el.firstChild as Text
        const label = el.shadowRoot!.querySelector('.label')!
        expect(getComputedStyle(label).display).toBe('none')

        text.data = 'Save'
        await nextFrame()
        expect(getComputedStyle(label).display).not.toBe('none')

        const parent = el.parentElement!
        el.remove()
        text.data = ' '
        parent.append(el)
        await nextFrame()
        expect(getComputedStyle(label).display).toBe('none')

        text.data = 'Save'
        await nextFrame()
        expect(getComputedStyle(label).display).not.toBe('none')

        text.data = ' '
        await nextFrame()
        expect(getComputedStyle(label).display).toBe('none')
    })

    it('renders slotted label and reflects variant/size/shape attributes', async () => {
        const el = await fixture<MDCButton>(html`
            <mdc-button variant="outlined" size="large" shape="square">Save</mdc-button>
        `)

        expect(el.variant).toBe('outlined')
        expect(el.size).toBe('large')
        expect(el.shape).toBe('square')
        expect(el.textContent?.trim()).toBe('Save')
        expect(el.shadowRoot?.querySelector('button')).not.toBeNull()
    })

    it('blocks click events when disabled', async () => {
        const el = await fixture<MDCButton>(html`<mdc-button disabled>Disabled</mdc-button>`)
        const onClick = vi.fn()
        el.addEventListener('click', onClick)

        const innerButton = el.shadowRoot?.querySelector('button')
        expect(innerButton?.disabled).toBe(true)
        innerButton?.click()
        expect(onClick).not.toHaveBeenCalled()
    })

    it('triggers click handler when enabled', async () => {
        const el = await fixture<MDCButton>(html`<mdc-button>Submit</mdc-button>`)
        const onClick = vi.fn()
        el.addEventListener('click', onClick)

        const innerButton = el.shadowRoot?.querySelector('button')
        innerButton?.click()
        expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('supports soft-disabled without disabling native button or pointer-events', async () => {
        const el = await fixture<MDCButton>(html`<mdc-button soft-disabled>Soft</mdc-button>`)
        const onClick = vi.fn()
        el.addEventListener('click', onClick)

        const innerButton = el.shadowRoot!.querySelector('button')!
        expect(el.disabled).toBe(false)
        expect(el.softDisabled).toBe(true)
        expect(innerButton.disabled).toBe(false)
        expect(innerButton.getAttribute('aria-disabled')).toBe('true')
        expect(getComputedStyle(innerButton).pointerEvents).not.toBe('none')

        innerButton.click()
        expect(onClick).not.toHaveBeenCalled()
    })

    it('applies not-allowed cursor via disabled-cursor without blocking clicks', async () => {
        const el = await fixture<MDCButton>(html`<mdc-button disabled-cursor>Cursor</mdc-button>`)
        const onClick = vi.fn()
        el.addEventListener('click', onClick)

        const innerButton = el.shadowRoot!.querySelector('button')!
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
        expect(getComputedStyle(innerButton).cursor).toBe('not-allowed')

        innerButton.click()
        expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('keeps host not-allowed cursor when both disabled and disabled-cursor are set', async () => {
        const el = await fixture<MDCButton>(html`<mdc-button disabled disabled-cursor>Both</mdc-button>`)
        expect(getComputedStyle(el).pointerEvents).toBe('auto')
        expect(getComputedStyle(el).cursor).toBe('not-allowed')
    })

    describe('Focus management', () => {
        it('delegates focus() and blur() to the inner button', async () => {
            const el = await fixture<MDCButton>(html`<mdc-button>Focus</mdc-button>`)
            const innerButton = el.shadowRoot!.querySelector('button')!

            el.focus()
            expect(el.shadowRoot!.activeElement).toBe(innerButton)

            el.blur()
            expect(el.shadowRoot!.activeElement).toBeNull()
        })

        it('keeps soft-disabled button focusable while disabling native disabled button', async () => {
            const soft = await fixture<MDCButton>(html`<mdc-button soft-disabled>Soft</mdc-button>`)
            const softInner = soft.shadowRoot!.querySelector('button')!
            soft.focus()
            expect(soft.shadowRoot!.activeElement).toBe(softInner)
            soft.blur()

            const disabled = await fixture<MDCButton>(html`<mdc-button disabled>Disabled</mdc-button>`)
            const disabledInner = disabled.shadowRoot!.querySelector('button')!
            expect(disabledInner.disabled).toBe(true)
            disabled.focus()
            expect(document.activeElement).not.toBe(disabled)
        })
    })

    describe('ARIA attributes', () => {
        it('delegates aria-label, aria-haspopup, and aria-expanded to inner button', async () => {
            const el = await fixture<MDCButton>(html`
                <mdc-button aria-label="More options" aria-haspopup="menu" aria-expanded="true">More</mdc-button>
            `)
            const innerButton = el.shadowRoot!.querySelector('button')!
            expect(innerButton.getAttribute('aria-label')).toBe('More options')
            expect(innerButton.getAttribute('aria-haspopup')).toBe('menu')
            expect(innerButton.getAttribute('aria-expanded')).toBe('true')
        })

        it('sets role, aria-checked, aria-required, and aria-disabled on mdc-toggle-button', async () => {
            const el = await fixture<MDCTogglableButton>(html`
                <mdc-toggle-button type="checkbox" required>Toggle</mdc-toggle-button>
            `)
            const innerButton = el.shadowRoot!.querySelector('button')!
            expect(innerButton.getAttribute('role')).toBe('checkbox')
            expect(innerButton.getAttribute('aria-checked')).toBe('false')
            expect(innerButton.getAttribute('aria-required')).toBe('true')
            expect(innerButton.getAttribute('aria-disabled')).toBe('false')

            el.checked = true
            el.softDisabled = true
            await el.updateComplete
            expect(innerButton.getAttribute('aria-checked')).toBe('true')
            expect(innerButton.getAttribute('aria-disabled')).toBe('true')
        })
    })

    describe('Keyboard & toggle interaction', () => {
        it('toggles checked state on click for mdc-toggle-button checkbox', async () => {
            const el = await fixture<MDCTogglableButton>(html`<mdc-toggle-button>Toggle</mdc-toggle-button>`)
            expect(el.checked).toBe(false)

            el.click()
            await el.updateComplete
            expect(el.checked).toBe(true)

            el.click()
            await el.updateComplete
            expect(el.checked).toBe(false)
        })

        it('does not toggle mdc-toggle-button when disabled or soft-disabled', async () => {
            const el = await fixture<MDCTogglableButton>(html`<mdc-toggle-button soft-disabled>Toggle</mdc-toggle-button>`)
            el.click()
            await el.updateComplete
            expect(el.checked).toBe(false)
        })

        it('navigates and selects mdc-toggle-button type="radio" with Arrow keys', async () => {
            const group = await fixture<LitElementLike>(html`
                <div>
                    <mdc-toggle-button type="radio" name="grp" value="a" checked>A</mdc-toggle-button>
                    <mdc-toggle-button type="radio" name="grp" value="b" disabled>B</mdc-toggle-button>
                    <mdc-toggle-button type="radio" name="grp" value="c">C</mdc-toggle-button>
                </div>
            `)
            const buttons = Array.from(group.querySelectorAll('mdc-toggle-button')) as MDCTogglableButton[]
            await Promise.all(buttons.map((b) => b.updateComplete))

            buttons[0].focus()
            buttons[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, composed: true }))
            await Promise.all(buttons.map((b) => b.updateComplete))

            // Should skip disabled button[1] and select button[2]
            expect(buttons[2].checked).toBe(true)
            expect(buttons[0].checked).toBe(false)
        })
    })
})
