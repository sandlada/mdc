/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { customElement } from 'lit/decorators.js'
import { BaseSelectOptionGroup } from './internal/base-select-option-group'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-select-option-group': MDCSelectOptionGroup
    }
}

/**
 * Material Design 3 Select Option Group (`mdc-select-option-group`).
 *
 * Groups related `<mdc-select-option>` elements inside an `<mdc-select>` menu
 * with `role="group"`, `aria-labelledby`, and optional group-level `disabled`.
 *
 * @slot - `<mdc-select-option>` children belonging to this group.
 * @slot label - Custom group header content (falls back to `label` property).
 */
@customElement('mdc-select-option-group')
export class MDCSelectOptionGroup extends BaseSelectOptionGroup {}
