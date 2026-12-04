/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { LitElement } from 'lit'
import type { IMixinDisabledCursorAttributes, IMixinSoftDisabledAttributes } from '../../utils/behaviors'
import type { FieldVariant, FloatingLabelBehavior } from '../field/field.interface'
import { SelectMenuColorStyle, SelectMenuPlacement } from '../select/select.interface'

export type { FieldVariant, FloatingLabelBehavior }
export { SelectMenuColorStyle as ComboboxMenuColorStyle, SelectMenuPlacement as ComboboxMenuPlacement }

/**
 * Option item descriptor for data-driven `mdc-combobox` usage.
 */
export interface IMDCComboboxOption {
    value: string
    label: string
    disabled?: boolean
    supportingText?: string
}

export interface IMDCComboboxMenuEventDetail {
    combobox: IMDCCombobox
}

export interface IMDCComboboxQueryEventDetail {
    query: string
}

export interface IMDCComboboxAttributes {
    /** Visual variant ('filled' | 'outlined'). Default 'filled'. */
    variant: FieldVariant
    /** Current selected or entered value (single-select or first selected value in `multiple` mode). */
    value: string
    /** Selected values when `multiple` is enabled. */
    values: string[]
    /** Current text inside the combobox input. */
    inputValue: string
    /** Data-driven option items (alternative or alongside slotted `<mdc-select-option>` elements). */
    options: IMDCComboboxOption[]
    /** Name of the combobox control for form submission. */
    name: string
    /** Floating label text. */
    label: string
    /** Placeholder text shown when empty. */
    placeholder: string
    /** Helper text shown below the field. */
    supportingText: string
    /** Error text shown below the field when invalid. */
    errorText: string
    /** Manual error override flag. */
    error: boolean
    /** Inline prefix text rendered before the input. */
    prefixText: string
    /** Inline suffix text rendered after the input. */
    suffixText: string
    /** Whether the combobox control is disabled. */
    disabled: boolean
    /** Whether the combobox input is read-only. */
    readOnly: boolean
    /** Whether a selection/value is required for constraint validation. */
    required: boolean
    /** Suppresses the required asterisk (*) in the label. */
    noAsterisk: boolean
    /** Whether the dropdown listbox is currently open. */
    open: boolean
    /** Skips menu open/close animations. */
    quick: boolean
    /** Enables multi-selection with removable chips/tags. */
    multiple: boolean
    /** Allows arbitrary user-entered values not present in options. */
    freeSolo: boolean
    /** Disables built-in client-side filtering for async/manual data sources. */
    manualFilter: boolean
    /** Displays a loading indicator while async options are fetched. */
    loading: boolean
    /** Displays a clear icon button when a value or input text is present. */
    clearable: boolean
    /** Controls whether selecting an option closes the menu in `multiple` mode. */
    closeOnSelect: boolean
    /** Controls when the label floats ('auto' | 'always' | 'never'). */
    floatingLabelBehavior: FloatingLabelBehavior
    /** Aligns input text to the end of the field. */
    alignEnd: boolean
    /** Clamps the dropdown menu width to match the trigger field width. */
    clampMenuWidth: boolean
    /** Preferred placement of the dropdown menu relative to the field. */
    menuPlacement: SelectMenuPlacement
    /** Color style of the dropdown menu surface ('standard' | 'vibrant'). */
    menuColorStyle: SelectMenuColorStyle
    /** Automatically runs constraint validation on blur/change. */
    autoValidate: boolean
    /** BCP-47 locale override for localized clear, loading, empty, and chip-remove labels. */
    locale: string
    /** Explicit override for the clear button `aria-label`. */
    clearLabel: string
    /** Explicit override for the empty options text. */
    noOptionsText: string
    /** Explicit override for the loading status text. */
    loadingText: string
}

export interface IMDCComboboxEvents {
    'input': Event
    'change': Event
    'clear': Event
    'query-change': CustomEvent<IMDCComboboxQueryEventDetail>
    'opening': CustomEvent<IMDCComboboxMenuEventDetail>
    'opened': CustomEvent<IMDCComboboxMenuEventDetail>
    'closing': CustomEvent<IMDCComboboxMenuEventDetail>
    'closed': CustomEvent<IMDCComboboxMenuEventDetail>
}

/**
 * Material Design 3 Combobox component contract (`mdc-combobox`).
 *
 * Combines `mdc-field` chrome and an editable `<input role="combobox">` with
 * a floating `role="listbox"` menu (`@floating-ui/dom`), client-side or manual
 * filtering, async `loading` state, `multiple` removable chips, `freeSolo`
 * arbitrary entry, `clearable` action, keyboard navigation, and form association.
 */
export interface IMDCCombobox extends LitElement, IMDCComboboxAttributes, IMixinSoftDisabledAttributes, IMixinDisabledCursorAttributes {
    /** Opens the dropdown listbox. */
    show(): Promise<void>
    /** Closes the dropdown listbox. */
    close(): Promise<void>
    /** Clears the current value(s) and input text. */
    clear(): void
    /** Resets the combobox to its initial state. */
    reset(): void
}
