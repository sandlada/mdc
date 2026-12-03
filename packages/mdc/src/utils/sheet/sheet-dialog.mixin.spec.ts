/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
// @vitest-environment happy-dom

import { html, LitElement } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { composeMixin, hasMixin } from '../compose-mixin'
import { mixinSheetDialog } from './sheet-dialog.mixin'

class TestSheetDialog extends composeMixin(mixinSheetDialog)(LitElement) {
    public override variant = 'modal'

    public get focusable(): HTMLElement[] {
        return this.getFocusableElements()
    }

    protected override render() {
        return html`
            <div class="container">
                <button id="visible-btn">Visible</button>
                <button id="disabled-btn" disabled>Disabled</button>
                <button id="inert-btn" inert>Inert</button>
                <div inert><button id="inert-ancestor-btn">Inert Ancestor</button></div>
                <button id="hidden-btn" hidden>Hidden</button>
                <div hidden><button id="hidden-ancestor-btn">Hidden Ancestor</button></div>
                <button id="display-none-btn" style="display: none">Display None</button>
                <button id="visibility-hidden-btn" style="visibility: hidden">Visibility Hidden</button>
                <button id="aria-hidden-btn" aria-hidden="true">Aria Hidden</button>
                <div class="focus-trap" tabindex="0"></div>
                <div class="drag-handle" tabindex="0"></div>
                <a id="valid-link" href="#ok">Link</a>
            </div>
        `
    }
}
customElements.define('test-sheet-dialog', TestSheetDialog)

describe('mixinSheetDialog', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('is branded with defineMixin and is idempotent', () => {
        expect(hasMixin(TestSheetDialog, mixinSheetDialog)).toBe(true)
        const Reapplied = mixinSheetDialog(TestSheetDialog)
        expect(Reapplied).toBe(TestSheetDialog)
    })

    it('getFocusableElements skips disabled, inert, hidden, display:none, visibility:hidden, aria-hidden, and traps/handles', async () => {
        const el = document.createElement('test-sheet-dialog') as TestSheetDialog
        document.body.appendChild(el)
        await el.updateComplete

        const ids = el.focusable.map((node) => node.id)
        expect(ids).toEqual(['visible-btn', 'valid-link'])
    })
})
