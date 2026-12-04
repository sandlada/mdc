/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { customElement } from 'lit/decorators.js'
import { DisabledCursorStyles } from '../../utils/behaviors'
import { ComboboxStyles } from './combobox.style'
import { BaseCombobox } from './internal/base-combobox'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-combobox': MDCCombobox
    }
}

/**
 * Material Design 3 Combobox (`mdc-combobox`).
 *
 * Combines `mdc-field` chrome and an editable `<input role="combobox">` with
 * a floating `role="listbox"` menu (`@floating-ui/dom`), client-side or manual
 * filtering, async `loading` state, `multiple` removable chips, `freeSolo`
 * arbitrary entry, `clearable` action, keyboard navigation, and form association.
 *
 * @slot - `<mdc-select-option>` or `<mdc-select-option-group>` children (optional when using `.options`).
 * @slot leading-icon - Icon placed before the input text.
 * @slot trailing-icon - Custom trailing icon replacing the dropdown toggle button.
 * @slot prefix - Custom prefix element before the input.
 * @slot suffix - Custom suffix element after the input.
 * @slot supporting-text - Custom supporting text below container.
 *
 * @version
 * Material Design 3
 */
@customElement('mdc-combobox')
export class MDCCombobox extends BaseCombobox {
    public static override styles = [...ComboboxStyles, DisabledCursorStyles]
}
