// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MDCSurface } from './surface'
import './surface'

describe('mdc-surface (DOM)', () => {
    let container: HTMLElement

    afterEach(() => {
        container?.remove()
    })

    const mount = async (markup: string): Promise<MDCSurface> => {
        container = document.createElement('div')
        container.innerHTML = markup
        document.body.appendChild(container)
        const el = container.querySelector('mdc-surface') as MDCSurface
        await el.updateComplete
        return el
    }

    it('renders a static <div> container by default with default attributes', async () => {
        const el = await mount(`<mdc-surface>Hello</mdc-surface>`)
        expect(el.tone).toBe('surface-container')
        expect(el.shape).toBe('none')
        expect(el.tonalElevation).toBe(0)
        expect(el.shadowElevation).toBe(0)
        expect(el.outlined).toBe(false)
        expect(el.clip).toBe(false)
        expect(el.interactive).toBe(false)
        expect(el.selected).toBe(false)
        expect(el.isInteractive).toBe(false)

        const root = el.shadowRoot?.querySelector('[part="container"]')
        expect(root?.tagName).toBe('DIV')
        expect(el.shadowRoot?.querySelector('mdc-ripple')).toBeNull()
        expect(el.shadowRoot?.querySelector('mdc-focus-ring')).toBeNull()
        expect(el.shadowRoot?.querySelector('mdc-elevation')).not.toBeNull()
        expect(el.shadowRoot?.querySelector('[part="outline"]')).toBeNull()
    })

    it('renders <button> with ripple and focus-ring when interactive', async () => {
        const el = await mount(`<mdc-surface interactive>Action</mdc-surface>`)
        expect(el.isInteractive).toBe(true)

        const root = el.shadowRoot?.querySelector('[part="container"]') as HTMLButtonElement
        expect(root.tagName).toBe('BUTTON')
        expect(root.getAttribute('type')).toBe('button')
        expect(root.getAttribute('aria-pressed')).toBeNull()

        const ripple = el.shadowRoot?.querySelector('mdc-ripple')
        expect(ripple).not.toBeNull()
        expect(ripple?.getAttribute('exportparts')).toContain('ripple-surface')

        const focusRing = el.shadowRoot?.querySelector('mdc-focus-ring')
        expect(focusRing).not.toBeNull()

        const elevation = el.shadowRoot?.querySelector('mdc-elevation')
        expect(elevation?.getAttribute('exportparts')).toBe('surface: elevation-surface')
    })

    it('sets aria-pressed="true" and selected class when interactive + selected', async () => {
        const el = await mount(`<mdc-surface interactive selected>Selected</mdc-surface>`)
        const root = el.shadowRoot?.querySelector('[part="container"]') as HTMLButtonElement
        expect(root.getAttribute('aria-pressed')).toBe('true')
        expect(root.classList.contains('selected')).toBe(true)
    })

    it('renders <a> when href is provided and forwards target', async () => {
        const el = await mount(`<mdc-surface href="https://example.com" target="_blank">Link</mdc-surface>`)
        expect(el.isInteractive).toBe(true)

        const root = el.shadowRoot?.querySelector('[part="container"]') as HTMLAnchorElement
        expect(root.tagName).toBe('A')
        expect(root.getAttribute('href')).toBe('https://example.com')
        expect(root.getAttribute('target')).toBe('_blank')
    })

    it('renders outline part when outlined is true and clips content when clip is true', async () => {
        const el = await mount(`<mdc-surface outlined clip shape="large" tone="primary-container" tonal-elevation="3" shadow-elevation="2">Content</mdc-surface>`)
        expect(el.getAttribute('tone')).toBe('primary-container')
        expect(el.getAttribute('shape')).toBe('large')
        expect(el.getAttribute('tonal-elevation')).toBe('3')
        expect(el.getAttribute('shadow-elevation')).toBe('2')

        const root = el.shadowRoot?.querySelector('[part="container"]')
        expect(root?.classList.contains('shape-large')).toBe(true)
        expect(el.shadowRoot?.querySelector('[part="outline"]')).not.toBeNull()

        const clipWrapper = el.shadowRoot?.querySelector('.content-clip')
        expect(clipWrapper?.classList.contains('clipped')).toBe(true)
    })

    it('blocks click and keyboard activation when disabled or soft-disabled', async () => {
        const el = await mount(`<mdc-surface interactive soft-disabled>Soft Disabled</mdc-surface>`)
        const onClick = vi.fn()
        el.addEventListener('click', onClick)

        const root = el.shadowRoot?.querySelector('[part="container"]') as HTMLButtonElement
        expect(root.getAttribute('aria-disabled')).toBe('true')
        expect(el.shadowRoot?.querySelector('mdc-ripple')).toBeNull()

        const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true })
        root.dispatchEvent(clickEvent)
        expect(clickEvent.defaultPrevented).toBe(true)

        const keyEvent = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
        root.dispatchEvent(keyEvent)
        expect(keyEvent.defaultPrevented).toBe(true)
    })

    it('sets tabindex="-1" and disabled attribute when interactive + disabled', async () => {
        const el = await mount(`<mdc-surface interactive disabled>Disabled</mdc-surface>`)
        const root = el.shadowRoot?.querySelector('[part="container"]') as HTMLButtonElement
        expect(root.disabled).toBe(true)
        expect(root.getAttribute('tabindex')).toBe('-1')
        expect(root.getAttribute('aria-disabled')).toBe('true')
    })

    it('omits href and blocks activation when a link surface is disabled', async () => {
        const el = await mount(`<mdc-surface href="https://example.com" disabled>Disabled Link</mdc-surface>`)
        const root = el.shadowRoot?.querySelector('[part="container"]') as HTMLAnchorElement
        expect(root.tagName).toBe('A')
        expect(root.hasAttribute('href')).toBe(false)
        expect(root.getAttribute('tabindex')).toBe('-1')
        expect(root.getAttribute('aria-disabled')).toBe('true')

        const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true })
        root.dispatchEvent(clickEvent)
        expect(clickEvent.defaultPrevented).toBe(true)
    })
})
