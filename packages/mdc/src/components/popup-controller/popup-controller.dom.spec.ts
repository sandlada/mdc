// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest'
import { html } from 'lit'
import { fixture, oneEvent } from '../../utils/testing/fixture'
import './popup-controller'
import type { MDCPopupController } from './popup-controller'

describe('mdc-popup-controller (DOM)', () => {
    it('toggles surface visibility on trigger click and emits mdc-popup-opened / mdc-popup-closed', async () => {
        const el = await fixture<MDCPopupController>(html`
            <mdc-popup-controller quick>
                <button slot="trigger" id="popup-trigger">Toggle</button>
                <div slot="surface" id="popup-surface">Surface</div>
            </mdc-popup-controller>
        `)
        await el.updateComplete

        const trigger = el.querySelector<HTMLButtonElement>('#popup-trigger')!
        const surface = el.querySelector<HTMLElement>('#popup-surface')!
        expect(surface.style.display).toBe('none')

        const opened = oneEvent(el, 'mdc-popup-opened')
        trigger.click()
        await opened
        await el.updateComplete
        expect(el.open).toBe(true)
        expect(surface.style.display).toBe('block')

        const closed = oneEvent(el, 'mdc-popup-closed')
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await closed
        await el.updateComplete
        expect(el.open).toBe(false)
        expect(surface.style.display).toBe('none')
    })

    it('closes on outside click', async () => {
        const el = await fixture<MDCPopupController>(html`
            <mdc-popup-controller quick open>
                <button slot="trigger">Toggle</button>
                <div slot="surface">Surface</div>
            </mdc-popup-controller>
        `)
        await new Promise((r) => setTimeout(r, 0))
        await el.updateComplete
        expect(el.open).toBe(true)

        const closed = oneEvent(el, 'mdc-popup-closed')
        document.body.click()
        await closed
        await el.updateComplete
        expect(el.open).toBe(false)
    })
})
