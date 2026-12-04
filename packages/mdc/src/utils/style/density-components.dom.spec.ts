// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, type CSSResultGroup } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import '../../components/button/button'
import '../../components/button/toggle-button'
import '../../components/chip/chip'
import '../../components/data-table/data-table'
import '../../components/field/field'
import '../../components/icon-button/icon-button'
import '../../components/list/list'
import '../../components/list/list-item'
import '../../components/select/select'
import '../../components/select/select-option'
import '../../components/tabs/tab'
import '../../components/tabs/tabs'
import '../../components/text-field/text-field'
import type { MDCButton } from '../../components/button/button'
import type { MDCChip } from '../../components/chip/chip'
import type { MDCDataTable } from '../../components/data-table/data-table'
import type { MDCField } from '../../components/field/field'
import type { MDCIconButton } from '../../components/icon-button/icon-button'
import type { MDCListItem } from '../../components/list/list-item'
import type { MDCSelect } from '../../components/select/select'
import type { Tab } from '../../components/tabs/tab'
import type { MDCTextField } from '../../components/text-field/text-field'
import { fixture } from '../testing/fixture'

const getElementCssText = (el: HTMLElement): string => {
    const ctor = el.constructor as unknown as { elementStyles?: CSSResultGroup[] }
    const flatten = (group: CSSResultGroup): string =>
        Array.isArray(group) ? group.map(flatten).join('\n') : group.cssText
    return (ctor.elementStyles ?? []).map(flatten).join('\n')
}

describe('Pure CSS --md-sys-density-scale DOM integration', () => {
    afterEach(() => {
        document.documentElement.style.removeProperty('--md-sys-density-scale')
        document.body.innerHTML = ''
    })

    it('adopts density CSS into every target shadow root without overriding --md-sys-density-scale on :host', async () => {
        const wrapper = await fixture<HTMLDivElement>(html`
            <div style="--md-sys-density-scale: -2;">
                <mdc-button>Save</mdc-button>
                <mdc-icon-button aria-label="Edit"></mdc-icon-button>
                <mdc-field label="Name"><input /></mdc-field>
                <mdc-text-field label="Email"></mdc-text-field>
                <mdc-select label="Country">
                    <mdc-select-option value="us">US</mdc-select-option>
                </mdc-select>
                <mdc-list>
                    <mdc-list-item headline="Item 1"></mdc-list-item>
                </mdc-list>
                <mdc-data-table></mdc-data-table>
                <mdc-tabs>
                    <mdc-tab>One</mdc-tab>
                </mdc-tabs>
                <mdc-chip label="Tag"></mdc-chip>
            </div>
        `)

        const btn = wrapper.querySelector('mdc-button') as MDCButton
        const iconBtn = wrapper.querySelector('mdc-icon-button') as MDCIconButton
        const field = wrapper.querySelector('mdc-field') as MDCField
        const tf = wrapper.querySelector('mdc-text-field') as MDCTextField
        const select = wrapper.querySelector('mdc-select') as MDCSelect
        const listItem = wrapper.querySelector('mdc-list-item') as MDCListItem
        const table = wrapper.querySelector('mdc-data-table') as MDCDataTable
        const tab = wrapper.querySelector('mdc-tab') as Tab
        const chip = wrapper.querySelector('mdc-chip') as MDCChip

        expect(wrapper.style.getPropertyValue('--md-sys-density-scale').trim()).toBe('-2')

        // Components directly styled for density adopt --_density-offset without shadowing --md-sys-density-scale
        for (const el of [btn, iconBtn, field, listItem, table, tab, chip]) {
            const cssText = getElementCssText(el)
            expect(cssText).toContain('--_density-scale: clamp(-3, var(--md-sys-density-scale, 0), 0)')
            expect(cssText).toContain('--_density-offset: calc(var(--_density-scale) * 4px)')
            expect(cssText).toContain('var(--_density-offset)')
            expect(cssText).not.toContain('--md-sys-density-scale: 0;')
        }

        // Field inside text-field and select inherits --md-sys-density-scale across shadow boundary
        const tfField = tf.shadowRoot!.querySelector('mdc-field')!
        const selectField = select.shadowRoot!.querySelector('mdc-field')!
        expect(getElementCssText(tfField)).toContain('var(--_density-offset)')
        expect(getElementCssText(selectField)).toContain('var(--_density-offset)')

        // Touch targets and focus rings remain intact in DOM under density scaling
        expect(btn.shadowRoot!.querySelector('.touch-target')).not.toBeNull()
        expect(btn.shadowRoot!.querySelector('mdc-focus-ring')).not.toBeNull()
        expect(iconBtn.shadowRoot!.querySelector('.touch-target')).not.toBeNull()
        expect(iconBtn.shadowRoot!.querySelector('mdc-focus-ring')).not.toBeNull()
        expect(chip.shadowRoot!.querySelector('.touch-target')).not.toBeNull()
        expect(chip.shadowRoot!.querySelector('mdc-focus-ring')).not.toBeNull()
        expect(listItem.shadowRoot!.querySelector('.touch-target')).not.toBeNull()
        expect(tab.shadowRoot!.querySelector('mdc-focus-ring')).not.toBeNull()
    })

    it.each(['0', '-1', '-2', '-3', '-5', '2'])(
        'supports host --md-sys-density-scale: %s on mdc-button without breaking rendering',
        async (scale) => {
            const btn = await fixture<MDCButton>(html`
                <mdc-button style="--md-sys-density-scale: ${scale};">Action</mdc-button>
            `)
            const container = btn.shadowRoot!.querySelector('.container')!
            expect(btn.style.getPropertyValue('--md-sys-density-scale').trim()).toBe(scale)
            expect(container.classList.contains('small')).toBe(true)
            expect(btn.shadowRoot!.querySelector('.touch-target')).not.toBeNull()
        },
    )
})
