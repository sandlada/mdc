// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'
import './split-button'
import type { SplitButton } from './split-button'
import {
    SplitButtonLeadingInteractionEvent,
    SplitButtonTrailingInteractionEvent,
} from './split-button.interface'

describe('mdc-split-button (DOM)', () => {
    describe('ARIA attributes', () => {
        it('sets aria-label, aria-haspopup="menu", aria-expanded, and aria-disabled on leading and trailing buttons', async () => {
            const el = await fixture<SplitButton>(html`
                <mdc-split-button aria-label="Save document" trailing-aria-label="More save options">
                    Save
                </mdc-split-button>
            `)
            const leading = el.leadingButtonElement!
            const trailing = el.trailingButtonElement!

            expect(leading.getAttribute('aria-label')).toBe('Save document')
            expect(leading.hasAttribute('aria-disabled')).toBe(false)

            expect(trailing.getAttribute('aria-label')).toBe('More save options')
            expect(trailing.getAttribute('aria-haspopup')).toBe('menu')
            expect(trailing.getAttribute('aria-expanded')).toBe('false')
            expect(trailing.hasAttribute('aria-disabled')).toBe(false)

            el.expanded = true
            el.softDisabled = true
            await el.updateComplete

            expect(trailing.getAttribute('aria-expanded')).toBe('true')
            expect(leading.getAttribute('aria-disabled')).toBe('true')
            expect(trailing.getAttribute('aria-disabled')).toBe('true')
        })
    })

    describe('Focus management', () => {
        it('allows independent focus on leading and trailing buttons and disables focus when disabled', async () => {
            const el = await fixture<SplitButton>(html`
                <mdc-split-button leading-disabled>
                    Save
                </mdc-split-button>
            `)
            const leading = el.leadingButtonElement!
            const trailing = el.trailingButtonElement!

            expect(leading.disabled).toBe(true)
            expect(trailing.disabled).toBe(false)

            trailing.focus()
            expect(el.shadowRoot!.activeElement).toBe(trailing)
        })
    })

    describe('Interaction & disabled states', () => {
        it('emits leading-button-interaction and trailing-button-interaction when enabled', async () => {
            const el = await fixture<SplitButton>(html`<mdc-split-button>Send</mdc-split-button>`)
            const onLeading = vi.fn()
            const onTrailing = vi.fn()
            el.addEventListener(SplitButtonLeadingInteractionEvent, onLeading)
            el.addEventListener(SplitButtonTrailingInteractionEvent, onTrailing)

            el.leadingButtonElement!.click()
            el.trailingButtonElement!.click()

            expect(onLeading).toHaveBeenCalledTimes(1)
            expect(onTrailing).toHaveBeenCalledTimes(1)
        })

        it('blocks interactions when disabled, soft-disabled, or individually disabled', async () => {
            const el = await fixture<SplitButton>(html`<mdc-split-button trailing-disabled>Send</mdc-split-button>`)
            const onLeading = vi.fn()
            const onTrailing = vi.fn()
            el.addEventListener(SplitButtonLeadingInteractionEvent, onLeading)
            el.addEventListener(SplitButtonTrailingInteractionEvent, onTrailing)

            el.leadingButtonElement!.click()
            el.trailingButtonElement!.click()
            expect(onLeading).toHaveBeenCalledTimes(1)
            expect(onTrailing).not.toHaveBeenCalled()

            el.softDisabled = true
            await el.updateComplete
            el.leadingButtonElement!.click()
            expect(onLeading).toHaveBeenCalledTimes(1)
        })
    })
})
