/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { Middleware } from '@floating-ui/dom'
import { html, isServer, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, queryAssignedElements, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { announce, mixinDelegatesAria } from '../../../utils/aria'
import {
    CreateValidator,
    GetValidityAnchor,
    mixinConstraintValidation,
    mixinDisabledCursor,
    mixinElementInternals,
    mixinSoftDisabled,
} from '../../../utils/behaviors'
import { SelectValidator } from '../../../utils/behaviors/validators/select-validator'
import { composeMixin } from '../../../utils/compose-mixin'
import { mixinContextDefaults } from '../../../utils/context-provider'
import {
    GetFormState,
    GetFormValue,
    mixinFormAssociated,
    type FormRestoreState,
    type FormValue,
} from '../../../utils/form'
import { LocaleController } from '../../../utils/i18n'
import '../../chip/chip'
import { mixinElevationOptions } from '../../elevation/elevation-options.mixin'
import '../../field/field'
import type { MDCField } from '../../field/field'
import { mixinFocusRingOptions } from '../../focus-ring/focus-ring-options.mixin'
import '../../icon/icon'
import '../../icon-button/icon-button'
import '../../select/select-option'
import {
    type IMDCSelectOption,
    type IMDCSelectOptionGroup,
    SelectMenuColorStyle,
    SelectMenuPlacement,
    SelectOptionRequestSelectionEvent,
} from '../../select/select.interface'
import { SelectOptionGroupSlotChangeEvent } from '../../select/internal/base-select-option-group'
import {
    type FieldVariant,
    type FloatingLabelBehavior,
    type IMDCCombobox,
    type IMDCComboboxMenuEventDetail,
    type IMDCComboboxOption,
    type IMDCComboboxQueryEventDetail,
} from '../combobox.interface'
import { ComboboxStyles } from '../combobox.style'
import { ComboboxMenuController } from './combobox-menu-controller'

const ValidVariants: readonly string[] = ['filled', 'outlined']
const ValidMenuPlacements: readonly string[] = Object.values(SelectMenuPlacement)
const ValidMenuColorStyles: readonly string[] = Object.values(SelectMenuColorStyle)

const isOptionDisabled = (option: IMDCSelectOption): boolean => {
    return option.disabled || option.groupDisabled
}

/**
 * Abstract base for `mdc-combobox`.
 *
 * Implements Material Design 3 Combobox: `mdc-field` chrome, `<input role="combobox">`,
 * floating `role="listbox"` menu positioned via `@floating-ui/dom`, client-side &
 * manual filtering, async `loading` state, `multiple` removable chips, `freeSolo`
 * entry, `clearable` action, keyboard navigation, i18n, and form association.
 */
export abstract class BaseCombobox extends composeMixin(
    mixinContextDefaults,
    mixinDelegatesAria,
    mixinConstraintValidation,
    mixinFormAssociated,
    mixinElementInternals,
    mixinFocusRingOptions,
    mixinElevationOptions,
    mixinSoftDisabled,
    mixinDisabledCursor,
)(LitElement) implements IMDCCombobox {

    public static override styles = ComboboxStyles

    public static override shadowRootOptions: ShadowRootInit = {
        mode: 'open',
        delegatesFocus: true,
    }

    declare name: string
    declare disabled: boolean

    @property({ type: String, reflect: true })
    public variant: FieldVariant = 'filled'

    @property({ type: String })
    public value: string = ''

    @property({ type: Array })
    public values: string[] = []

    @property({ type: String, attribute: 'input-value' })
    public inputValue: string = ''

    @property({ type: Array })
    public options: IMDCComboboxOption[] = []

    @property({ type: String })
    public label: string = ''

    @property({ type: String })
    public placeholder: string = ''

    @property({ type: String, attribute: 'supporting-text' })
    public supportingText: string = ''

    @property({ type: String, attribute: 'error-text' })
    public errorText: string = ''

    @property({ type: Boolean, reflect: true })
    public error: boolean = false

    @property({ type: String, attribute: 'prefix-text' })
    public prefixText: string = ''

    @property({ type: String, attribute: 'suffix-text' })
    public suffixText: string = ''

    @property({ type: Boolean, attribute: 'readonly', reflect: true })
    public readOnly: boolean = false

    @property({ type: Boolean, reflect: true })
    public required: boolean = false

    @property({ type: Boolean, attribute: 'no-asterisk', reflect: true })
    public noAsterisk: boolean = false

    @property({ type: Boolean, reflect: true })
    public open: boolean = false

    @property({ type: Boolean, reflect: true })
    public quick: boolean = false

    @property({ type: Boolean, reflect: true })
    public multiple: boolean = false

    @property({ type: Boolean, attribute: 'free-solo', reflect: true })
    public freeSolo: boolean = false

    @property({ type: Boolean, attribute: 'manual-filter', reflect: true })
    public manualFilter: boolean = false

    @property({ type: Boolean, reflect: true })
    public loading: boolean = false

    @property({ type: Boolean, reflect: true })
    public clearable: boolean = false

    @property({ type: Boolean, attribute: 'close-on-select', reflect: true })
    public closeOnSelect: boolean = false

    @property({ type: String, attribute: 'floating-label-behavior' })
    public floatingLabelBehavior: FloatingLabelBehavior = 'auto'

    @property({ type: Boolean, attribute: 'align-end', reflect: true })
    public alignEnd: boolean = false

    @property({ type: Boolean, attribute: 'clamp-menu-width', reflect: true })
    public clampMenuWidth: boolean = false

    @property({ type: String, attribute: 'menu-placement', reflect: true })
    public menuPlacement: SelectMenuPlacement = SelectMenuPlacement.BottomStart

    @property({ type: String, attribute: 'menu-color-style', reflect: true })
    public menuColorStyle: SelectMenuColorStyle = SelectMenuColorStyle.Standard

    @property({ type: Boolean, attribute: 'auto-validate' })
    public autoValidate: boolean = false

    @property({ type: String })
    public locale: string = ''

    @property({ type: String, attribute: 'clear-label' })
    public clearLabel: string = ''

    @property({ type: String, attribute: 'no-options-text' })
    public noOptionsText: string = ''

    @property({ type: String, attribute: 'loading-text' })
    public loadingText: string = ''

    @state()
    protected focused: boolean = false

    @state()
    protected nativeError: boolean = false

    @state()
    protected activeIndex: number = -1

    @state()
    protected isFiltering: boolean = false

    @query('.field')
    protected readonly fieldElement!: MDCField | null

    @query('.input')
    protected readonly inputElement!: HTMLInputElement | null

    @query('.menu')
    protected readonly menuElement!: HTMLElement | null

    @queryAssignedElements({ flatten: true })
    private readonly assignedElementsList!: HTMLElement[]

    private initialValue: string | null = null
    private hasCompletedFirstUpdate: boolean = false
    private pendingSlottedFilterAnnouncement: boolean = false

    protected readonly localeController = new LocaleController(this, {
        getExplicitLocale: () => this.locale,
    })

    private readonly menuController = new ComboboxMenuController(this, {
        getAnchorElement: () => this.fieldElement ?? this.inputElement,
        getMenuElement: () => this.menuElement,
        getPlacement: () => this.menuPlacement,
        getClampMenuWidth: () => this.clampMenuWidth,
        isOpen: () => this.open,
        onDismiss: () => {
            void this.close()
        },
        createMiddleware: () => this.createPositionMiddleware(),
    })

    public override get focusRingControl(): HTMLElement | null {
        return this.inputElement ?? null
    }

    protected get slottedOptionGroups(): (HTMLElement & IMDCSelectOptionGroup)[] {
        if (isServer || !this.children) {
            return []
        }
        const direct = Array.from(this.children).filter(
            (el): el is HTMLElement & IMDCSelectOptionGroup => el.tagName === 'MDC-SELECT-OPTION-GROUP',
        )
        if (direct.length > 0) {
            return direct
        }
        return (this.assignedElementsList ?? []).filter(
            (el): el is HTMLElement & IMDCSelectOptionGroup => el.tagName === 'MDC-SELECT-OPTION-GROUP',
        )
    }

    protected get slottedOptions(): (HTMLElement & IMDCSelectOption)[] {
        if (isServer || !this.children) {
            return []
        }
        const result: (HTMLElement & IMDCSelectOption)[] = []
        const collectFrom = (parent: ParentNode): void => {
            for (const child of Array.from(parent.children)) {
                if (child.tagName === 'MDC-SELECT-OPTION') {
                    result.push(child as HTMLElement & IMDCSelectOption)
                } else if (child.tagName === 'MDC-SELECT-OPTION-GROUP') {
                    collectFrom(child)
                }
            }
        }
        collectFrom(this)
        if (result.length > 0) {
            return result
        }
        return (this.assignedElementsList ?? []).filter(
            (el): el is HTMLElement & IMDCSelectOption => el.tagName === 'MDC-SELECT-OPTION',
        )
    }

    protected get useDataOptions(): boolean {
        return this.options.length > 0 || this.slottedOptions.length === 0
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        if (this.initialValue === null) {
            this.initialValue = this.getAttribute('value')
        }
        if (this.hasAttribute('value') && !this.value) {
            this.value = this.getAttribute('value') ?? ''
        }
        this.addEventListener(SelectOptionRequestSelectionEvent, this.handleOptionRequestSelection)
        this.addEventListener(SelectOptionGroupSlotChangeEvent, this.handleGroupSlotChange)
    }

    public override disconnectedCallback(): void {
        this.removeEventListener(SelectOptionRequestSelectionEvent, this.handleOptionRequestSelection)
        this.removeEventListener(SelectOptionGroupSlotChangeEvent, this.handleGroupSlotChange)
        super.disconnectedCallback()
    }

    public override focus(options?: FocusOptions): void {
        this.inputElement?.focus(options)
    }

    public override blur(): void {
        this.inputElement?.blur()
    }

    public async show(): Promise<void> {
        if (this.open || this.isDisabledOrSoftDisabled || this.readOnly) {
            return
        }
        const opening = new CustomEvent<IMDCComboboxMenuEventDetail>('opening', {
            bubbles: true,
            composed: true,
            cancelable: true,
            detail: { combobox: this },
        })
        this.dispatchEvent(opening)
        if (opening.defaultPrevented) {
            return
        }

        this.open = true
        if (this.isConnected) {
            await this.updateComplete
        }
        this.menuController.startPositionTracking()
        this.menuController.attachDismissListeners()
        this.syncActiveDescendant()

        this.dispatchEvent(new CustomEvent<IMDCComboboxMenuEventDetail>('opened', {
            bubbles: true,
            composed: true,
            detail: { combobox: this },
        }))
    }

    public async close(): Promise<void> {
        if (!this.open) {
            return
        }
        const closing = new CustomEvent<IMDCComboboxMenuEventDetail>('closing', {
            bubbles: true,
            composed: true,
            cancelable: true,
            detail: { combobox: this },
        })
        this.dispatchEvent(closing)
        if (closing.defaultPrevented) {
            return
        }

        this.open = false
        this.activeIndex = -1
        this.isFiltering = false
        if (!this.freeSolo && !this.multiple) {
            this.inputValue = this.value ? this.getLabelForValue(this.value) : ''
        }
        this.syncSlottedOptions()
        this.syncActiveDescendant()
        this.menuController.stopPositionTracking()
        this.menuController.detachDismissListeners()
        if (this.isConnected) {
            await this.updateComplete
        }

        this.dispatchEvent(new CustomEvent<IMDCComboboxMenuEventDetail>('closed', {
            bubbles: true,
            composed: true,
            detail: { combobox: this },
        }))
    }

    public clear(): void {
        this.value = ''
        this.values = []
        this.inputValue = ''
        this.isFiltering = false
        this.activeIndex = -1
        this.nativeError = false
        this.syncSlottedOptions()
        this.syncActiveDescendant()
    }

    public reset(): void {
        if (this.multiple) {
            this.values = this.initialValue ? [this.initialValue] : []
            this.value = this.values[0] ?? ''
            this.inputValue = ''
        } else {
            this.value = this.initialValue ?? ''
            this.values = this.value ? [this.value] : []
            this.inputValue = this.value ? this.getLabelForValue(this.value) : ''
        }
        this.isFiltering = false
        this.activeIndex = -1
        this.nativeError = false
        this.syncSlottedOptions()
        this.syncActiveDescendant()
    }

    public async updatePosition(): Promise<void> {
        return this.menuController.updatePosition()
    }

    protected createPositionMiddleware(): Middleware[] {
        return this.menuController.createDefaultMiddleware()
    }

    // ── Form Association ────────────────────────────────────────────────────

    public override [GetFormValue](): FormValue | null {
        if (this.disabled) {
            return null
        }
        if (this.multiple) {
            if (!this.name || this.values.length === 0) {
                return null
            }
            const formData = new FormData()
            for (const val of this.values) {
                formData.append(this.name, val)
            }
            return formData
        }
        return this.value
    }

    public override [GetFormState](): string {
        if (this.multiple) {
            return JSON.stringify(this.values)
        }
        return this.value
    }

    public override formResetCallback(): void {
        this.reset()
    }

    public override formStateRestoreCallback(state: FormRestoreState | null): void {
        if (this.multiple) {
            if (Array.isArray(state)) {
                this.values = state.map(([, v]) => String(v))
                this.value = this.values[0] ?? ''
                return
            }
            if (typeof state === 'string') {
                try {
                    const parsed = JSON.parse(state)
                    if (Array.isArray(parsed)) {
                        this.values = parsed.map(String)
                        this.value = this.values[0] ?? ''
                        return
                    }
                } catch {
                    this.values = state ? [state] : []
                    this.value = this.values[0] ?? ''
                    return
                }
            }
            this.values = []
            this.value = ''
            return
        }
        this.value = typeof state === 'string' ? state : ''
        this.inputValue = this.value ? this.getLabelForValue(this.value) : ''
    }

    public override formDisabledCallback(disabled: boolean): void {
        this.disabled = disabled
    }

    // ── Constraint Validation ───────────────────────────────────────────────

    public override [CreateValidator](): SelectValidator {
        return new SelectValidator(() => ({
            value: this.multiple ? (this.values[0] ?? '') : this.value,
            required: this.required,
        }))
    }

    public override [GetValidityAnchor](): HTMLElement | null {
        return this.inputElement ?? null
    }

    // ── Lifecycle ───────────────────────────────────────────────────────────

    protected override willUpdate(changedProperties: PropertyValues): void {
        super.willUpdate(changedProperties)

        if (!ValidVariants.includes(this.variant)) {
            throw new Error(`[mdc-combobox] Unsupported variant "${String(this.variant)}". Supported variants are "filled" | "outlined".`)
        }
        if (!ValidMenuPlacements.includes(this.menuPlacement)) {
            throw new Error(`[mdc-combobox] Unsupported menuPlacement "${String(this.menuPlacement)}".`)
        }
        if (!ValidMenuColorStyles.includes(this.menuColorStyle)) {
            throw new Error(`[mdc-combobox] Unsupported menuColorStyle "${String(this.menuColorStyle)}". Supported values are "standard" | "vibrant".`)
        }

        if (changedProperties.has('value') && !this.multiple && !this.isFiltering) {
            const nextLabel = this.value ? this.getLabelForValue(this.value) : ''
            if (nextLabel && this.inputValue !== nextLabel && !this.freeSolo) {
                this.inputValue = nextLabel
            } else if (this.freeSolo && this.inputValue !== this.value && !changedProperties.has('inputValue')) {
                this.inputValue = this.value
            }
        }

        if (changedProperties.has('values') && this.multiple) {
            this.value = this.values[0] ?? ''
        } else if (this.multiple && this.value && this.values.length === 0 && !changedProperties.has('values')) {
            this.values = [this.value]
        }

        if (
            !this.hasUpdated
            || changedProperties.has('menuColorStyle')
            || changedProperties.has('multiple')
            || changedProperties.has('value')
            || changedProperties.has('values')
            || changedProperties.has('inputValue')
            || changedProperties.has('isFiltering')
            || changedProperties.has('manualFilter')
            || changedProperties.has('open')
            || changedProperties.has('activeIndex')
        ) {
            this.syncSlottedOptions()
        }

        if ((changedProperties.has('disabled') || changedProperties.has('softDisabled')) && this.isDisabledOrSoftDisabled && this.open) {
            void this.close()
        }
    }

    protected override firstUpdated(changedProperties: PropertyValues<this>): void {
        super.firstUpdated(changedProperties)
        this.hasCompletedFirstUpdate = true
        if (!this.multiple && this.value && !this.inputValue) {
            this.inputValue = this.getLabelForValue(this.value)
        }
        this.syncSlottedOptions()
    }

    protected override updated(changedProperties: PropertyValues): void {
        super.updated(changedProperties)

        if (changedProperties.has('open')) {
            this.menuController.syncOpenState(this.open)
        }
        if (changedProperties.has('activeIndex') || changedProperties.has('open') || changedProperties.has('options')) {
            this.syncActiveDescendant()
        }

        const shouldAnnounceFilter = this.hasCompletedFirstUpdate
            && this.open
            && this.isFiltering
            && !this.loading
            && (
                changedProperties.has('inputValue')
                || changedProperties.has('isFiltering')
                || changedProperties.has('options')
                || (changedProperties.has('loading') && !this.loading)
                || this.pendingSlottedFilterAnnouncement
            )
        this.pendingSlottedFilterAnnouncement = false
        if (shouldAnnounceFilter) {
            this.announceFilteredCount()
        }
    }

    // ── Option Filtering & Helpers ──────────────────────────────────────────

    protected getFilteredDataOptions(): IMDCComboboxOption[] {
        if (!this.isFiltering || this.manualFilter) {
            return this.options
        }
        const query = this.inputValue.trim().toLowerCase()
        if (!query) {
            return this.options
        }
        return this.options.filter(
            (opt) => opt.label.toLowerCase().includes(query) || opt.value.toLowerCase().includes(query),
        )
    }

    protected getLabelForValue(val: string): string {
        const dataMatch = this.options.find((opt) => opt.value === val)
        if (dataMatch) {
            return dataMatch.label
        }
        const slottedMatch = this.slottedOptions.find((opt) => opt.value === val)
        if (slottedMatch) {
            return slottedMatch.headlineText
        }
        return val
    }

    protected syncSlottedOptions(): void {
        const groups = this.slottedOptionGroups
        for (const group of groups) {
            group.variant = this.menuColorStyle
        }
        const slotted = this.slottedOptions
        if (slotted.length === 0) {
            for (const group of groups) {
                group.hidden = false
            }
            return
        }
        const selectedSet = this.multiple
            ? new Set(this.values)
            : new Set(this.value ? [this.value] : [])
        const query = this.inputValue.trim().toLowerCase()
        const shouldFilter = this.isFiltering && !this.manualFilter && query.length > 0

        for (const opt of slotted) {
            opt.variant = this.menuColorStyle
            opt.multiple = this.multiple
            opt.selected = selectedSet.has(opt.value)
            const matches = !shouldFilter
                || opt.headlineText.toLowerCase().includes(query)
                || opt.value.toLowerCase().includes(query)
            opt.hidden = !matches
        }

        for (const group of groups) {
            const groupOptions = Array.from(group.children).filter(
                (el): el is HTMLElement & IMDCSelectOption => el.tagName === 'MDC-SELECT-OPTION',
            )
            group.hidden = shouldFilter && groupOptions.length > 0 && groupOptions.every((opt) => opt.hidden)
        }

        const visible = slotted.filter((opt) => !opt.hidden)
        for (let i = 0; i < visible.length; i++) {
            visible[i].active = this.open && i === this.activeIndex
        }
    }

    protected getVisibleOptionDescriptors(): Array<{
        value: string
        label: string
        disabled: boolean
        element: HTMLElement | null
    }> {
        if (this.useDataOptions) {
            const filtered = this.getFilteredDataOptions()
            return filtered.map((opt, index) => ({
                value: opt.value,
                label: opt.label,
                disabled: Boolean(opt.disabled),
                element: this.renderRoot.querySelector(`#combobox-option-${index}`) as HTMLElement | null,
            }))
        }
        return this.slottedOptions
            .filter((opt) => !opt.hidden)
            .map((opt) => ({
                value: opt.value,
                label: opt.headlineText,
                disabled: isOptionDisabled(opt),
                element: opt,
            }))
    }

    protected syncActiveDescendant(): void {
        const input = this.inputElement
        if (!input) {
            return
        }
        if (!this.open || this.activeIndex < 0) {
            input.ariaActiveDescendantElement = null
            return
        }
        const visible = this.getVisibleOptionDescriptors()
        const target = visible[this.activeIndex]?.element ?? null
        input.ariaActiveDescendantElement = target
    }

    // ── Computed State ──────────────────────────────────────────────────────

    public isPopulated(): boolean {
        return this.inputValue.length > 0
            || this.value.length > 0
            || this.values.length > 0
            || this.open
    }

    public isInvalid(): boolean {
        return this.error || this.nativeError || (this.autoValidate && !this.validity.valid)
    }

    public getErrorText(): string {
        if (this.errorText) {
            return this.errorText
        }
        if (!this.validity.valid) {
            return this.validationMessage
        }
        return ''
    }

    protected get shouldHidePlaceholder(): boolean {
        return this.label.length > 0
            && this.floatingLabelBehavior === 'auto'
            && !this.focused
            && !this.open
            && !this.isPopulated()
    }

    protected getResolvedClearLabel(): string {
        return this.localeController.message(
            'combobox',
            'clear',
            'common',
            'clear',
            this.clearLabel || undefined,
        )
    }

    protected getResolvedNoOptionsText(): string {
        return this.localeController.message(
            'combobox',
            'noOptions',
            undefined,
            undefined,
            this.noOptionsText || undefined,
        )
    }

    protected getResolvedLoadingText(): string {
        return this.localeController.message(
            'combobox',
            'loading',
            undefined,
            undefined,
            this.loadingText || undefined,
        )
    }

    // ── Render ──────────────────────────────────────────────────────────────

    protected override render(): TemplateResult {
        const { ariaInvalid, ariaLabel } = this
        const filteredData = this.getFilteredDataOptions()
        const visibleSlotted = this.slottedOptions.filter((opt) => !opt.hidden)
        const visibleCount = this.useDataOptions ? filteredData.length : visibleSlotted.length
        const hasAnyValue = this.inputValue.length > 0 || this.value.length > 0 || this.values.length > 0
        const showClearButton = this.clearable && hasAnyValue && !this.isDisabledOrSoftDisabled && !this.readOnly
        const showChips = this.multiple && this.values.length > 0
        const inputClass = this.shouldHidePlaceholder ? 'input hide-placeholder' : 'input'
        const activeOptionId = this.useDataOptions && this.open && this.activeIndex >= 0 && this.activeIndex < filteredData.length
            ? `combobox-option-${this.activeIndex}`
            : undefined

        return html`
            <mdc-field
                class="field"
                part="field"
                exportparts="container: field-container, background: field-background, outline: field-outline, indicator: field-indicator, leading-icon, content: field-content, prefix, input: field-input, suffix, trailing-icon, label, supporting-wrapper: field-supporting-wrapper, supporting-text, counter, focus-ring"
                .variant=${this.variant}
                .label=${this.label}
                .supportingText=${this.supportingText}
                .errorText=${this.getErrorText()}
                .prefixText=${this.prefixText}
                .suffixText=${this.suffixText}
                .disabled=${this.disabled}
                .softDisabled=${this.softDisabled}
                .disabledCursor=${this.disabledCursor}
                .required=${this.required}
                .noAsterisk=${this.noAsterisk}
                .populated=${this.isPopulated()}
                .focused=${this.focused || this.open}
                .invalid=${this.isInvalid()}
                .floatingLabelBehavior=${this.floatingLabelBehavior}
                .alignEnd=${this.alignEnd}
                .multiline=${showChips}
                @click=${this.handleFieldClick}
                @field-label-pointer=${this.handleFieldLabelPointer}
            >
                <slot name="leading-icon" slot="leading-icon"></slot>
                <slot name="prefix" slot="prefix"></slot>

                <div class="combobox-control" part="control">
                    ${showChips
                        ? html`
                            <div class="chips" part="chips">
                                ${this.values.map((val) => {
                                    const chipLabel = this.getLabelForValue(val)
                                    const removeAriaLabel = this.localeController.format('combobox', 'removeItem', { label: chipLabel })
                                    return html`
                                        <mdc-chip
                                            part="chip"
                                            variant="input"
                                            remove-only
                                            ?disabled=${this.isDisabledOrSoftDisabled}
                                            .label=${chipLabel}
                                            .value=${val}
                                            .ariaLabelRemove=${removeAriaLabel}
                                            @chip-close=${(event: Event) => this.handleChipClose(event, val)}
                                            @click=${this.stopPropagation}
                                        >${chipLabel}</mdc-chip>
                                    `
                                })}
                            </div>
                        `
                        : nothing}
                    <input
                        id="input"
                        class=${inputClass}
                        part="input"
                        type="text"
                        role="combobox"
                        autocomplete="off"
                        .value=${this.inputValue}
                        ?disabled=${this.disabled}
                        ?required=${this.required && !this.multiple}
                        ?readonly=${this.readOnly || this.softDisabled}
                        placeholder=${this.placeholder || nothing}
                        aria-autocomplete="list"
                        aria-haspopup="listbox"
                        aria-expanded=${this.open ? 'true' : 'false'}
                        aria-controls="listbox"
                        aria-activedescendant=${activeOptionId || nothing}
                        aria-disabled=${this.isDisabledOrSoftDisabled ? 'true' : nothing}
                        aria-required=${this.required ? 'true' : nothing}
                        aria-invalid=${ariaInvalid || (this.isInvalid() ? 'true' : nothing)}
                        aria-label=${ariaLabel || this.label || nothing}
                        @input=${this.handleInput}
                        @keydown=${this.handleKeyDown}
                        @focus=${this.handleInputFocus}
                        @blur=${this.handleInputBlur}
                    />
                </div>

                <slot name="suffix" slot="suffix"></slot>

                ${this.loading
                    ? html`
                        <span class="trailing-control-wrapper" slot="trailing-icon">
                            <span
                                class="loading-spinner"
                                part="loading"
                                role="status"
                                aria-label=${this.getResolvedLoadingText()}
                            ></span>
                        </span>
                    `
                    : nothing}

                ${showClearButton
                    ? html`
                        <span class="trailing-control-wrapper" slot="trailing-icon">
                            <mdc-icon-button
                                class="clear-button"
                                part="clear-button"
                                exportparts="container: clear-button-container"
                                variant="standard"
                                size="extra-small"
                                aria-label=${this.getResolvedClearLabel()}
                                @click=${this.handleClearClick}
                            >
                                <mdc-icon>close</mdc-icon>
                            </mdc-icon-button>
                        </span>
                    `
                    : nothing}

                <span class="trailing-control-wrapper" slot="trailing-icon">
                    <slot name="trailing-icon">
                        <mdc-icon-button
                            class="toggle-button"
                            part="toggle-button"
                            exportparts="container: toggle-button-container"
                            variant="standard"
                            size="extra-small"
                            tabindex="-1"
                            aria-hidden="true"
                            ?disabled=${this.disabled}
                            .softDisabled=${this.softDisabled}
                            .disabledCursor=${this.disabledCursor}
                            @click=${this.handleToggleClick}
                        >
                            <mdc-icon class="toggle-icon">arrow_drop_down</mdc-icon>
                        </mdc-icon-button>
                    </slot>
                </span>

                <slot name="supporting-text" slot="supporting-text"></slot>
            </mdc-field>

            <div
                id="listbox"
                class="menu ${classMap({ open: this.open, quick: this.quick })}"
                part="menu"
                role="listbox"
                popover="manual"
                data-placement=${this.menuController.resolvedPlacement}
                aria-multiselectable=${this.multiple ? 'true' : nothing}
                aria-busy=${this.loading ? 'true' : nothing}
                aria-label=${ariaLabel || this.label || nothing}
                @mousedown=${this.handleMenuMousedown}
            >
                ${this.renderElevation()}
                <div class="menu-items" part="listbox">
                    ${this.useDataOptions
                        ? filteredData.map((opt, index) => {
                            const selected = this.multiple
                                ? this.values.includes(opt.value)
                                : this.value === opt.value
                            return html`
                                <mdc-select-option
                                    id=${`combobox-option-${index}`}
                                    part="option"
                                    exportparts="container: option-container, headline: option-headline"
                                    .value=${opt.value}
                                    .disabled=${Boolean(opt.disabled)}
                                    .selected=${selected}
                                    .active=${this.open && index === this.activeIndex}
                                    .multiple=${this.multiple}
                                    .variant=${this.menuColorStyle}
                                    .supportingText=${opt.supportingText ?? ''}
                                    @request-selection=${(event: Event) => this.handleDataOptionSelect(event, opt)}
                                >
                                    ${opt.label}
                                </mdc-select-option>
                            `
                        })
                        : nothing}
                    <slot ?hidden=${this.useDataOptions && this.options.length > 0} @slotchange=${this.handleSlotChange}></slot>
                    ${visibleCount === 0
                        ? html`
                            <div class="empty-state" part="empty" role="status">
                                ${this.loading ? this.getResolvedLoadingText() : this.getResolvedNoOptionsText()}
                            </div>
                        `
                        : nothing}
                </div>
            </div>
        `
    }

    // ── Event Handlers ──────────────────────────────────────────────────────

    private readonly handleSlotChange = (): void => {
        this.syncSlottedOptions()
        if (this.open && this.isFiltering && !this.loading) {
            this.pendingSlottedFilterAnnouncement = true
        }
        this.requestUpdate()
    }

    private readonly handleGroupSlotChange = (): void => {
        this.syncSlottedOptions()
        if (this.open && this.isFiltering && !this.loading) {
            this.pendingSlottedFilterAnnouncement = true
        }
        this.requestUpdate()
    }

    private readonly handleFieldClick = (event: MouseEvent): void => {
        if (this.isDisabledOrSoftDisabled) {
            return
        }
        const target = event.target as HTMLElement | null
        if (target?.closest('.clear-button, .toggle-button, mdc-chip')) {
            return
        }
        this.focus()
        if (!this.open && !this.readOnly) {
            void this.show()
        }
    }

    private readonly handleFieldLabelPointer = (): void => {
        if (this.isDisabledOrSoftDisabled) {
            return
        }
        this.focus()
    }

    private readonly handleToggleClick = (event: MouseEvent): void => {
        event.preventDefault()
        event.stopPropagation()
        if (this.isDisabledOrSoftDisabled || this.readOnly) {
            return
        }
        this.focus()
        if (this.open) {
            void this.close()
        } else {
            this.isFiltering = false
            void this.show()
        }
    }

    private readonly handleMenuMousedown = (event: MouseEvent): void => {
        // Prevent input blur while clicking options inside the floating menu.
        event.preventDefault()
    }

    private readonly handleInputFocus = (): void => {
        this.focused = true
    }

    private readonly handleInputBlur = (): void => {
        this.focused = false
        if (!this.open) {
            if (!this.freeSolo && !this.multiple) {
                this.inputValue = this.value ? this.getLabelForValue(this.value) : ''
                this.isFiltering = false
            }
            if (this.autoValidate) {
                this.nativeError = !this.checkValidity()
            }
        }
    }

    private readonly handleInput = (event: Event): void => {
        const target = event.target as HTMLInputElement
        if (this.isDisabledOrSoftDisabled || this.readOnly) {
            event.preventDefault()
            event.stopPropagation()
            target.value = this.inputValue
            return
        }
        this.inputValue = target.value
        this.isFiltering = true
        this.activeIndex = -1

        if (this.freeSolo && !this.multiple) {
            this.value = this.inputValue
            this.values = this.value ? [this.value] : []
        }

        this.dispatchEvent(new CustomEvent<IMDCComboboxQueryEventDetail>('query-change', {
            bubbles: true,
            composed: true,
            detail: { query: this.inputValue },
        }))

        if (!this.open) {
            void this.show()
        }
        if (this.autoValidate) {
            this.nativeError = !this.checkValidity()
        }
    }

    private readonly handleKeyDown = (event: KeyboardEvent): void => {
        if (this.isDisabledOrSoftDisabled) {
            return
        }

        switch (event.key) {
            case 'ArrowDown':
                event.preventDefault()
                if (!this.open) {
                    void this.show().then(() => this.moveActiveOption(1))
                } else {
                    this.moveActiveOption(1)
                }
                break
            case 'ArrowUp':
                event.preventDefault()
                if (!this.open) {
                    void this.show().then(() => this.moveActiveOption(-1))
                } else {
                    this.moveActiveOption(-1)
                }
                break
            case 'Home':
                if (this.open) {
                    event.preventDefault()
                    this.moveActiveToEdge('first')
                }
                break
            case 'End':
                if (this.open) {
                    event.preventDefault()
                    this.moveActiveToEdge('last')
                }
                break
            case 'Enter': {
                const visible = this.getVisibleOptionDescriptors()
                if (this.open && this.activeIndex >= 0 && this.activeIndex < visible.length) {
                    const active = visible[this.activeIndex]
                    if (active && !active.disabled) {
                        event.preventDefault()
                        this.commitOptionSelection(active.value, active.label)
                        return
                    }
                }
                if (this.freeSolo) {
                    event.preventDefault()
                    this.commitFreeSoloValue()
                }
                break
            }
            case 'Escape':
                if (this.open) {
                    event.preventDefault()
                    void this.close()
                }
                break
            case 'Backspace':
                if (this.multiple && this.inputValue === '' && this.values.length > 0 && !this.readOnly) {
                    event.preventDefault()
                    this.removeValueAt(this.values.length - 1)
                }
                break
            case 'Tab':
                if (this.open) {
                    void this.close()
                }
                break
        }
    }

    private moveActiveOption(delta: 1 | -1): void {
        const visible = this.getVisibleOptionDescriptors()
        const enabledIndices = visible
            .map((opt, idx) => (opt.disabled ? -1 : idx))
            .filter((idx) => idx !== -1)

        if (enabledIndices.length === 0) {
            this.activeIndex = -1
            return
        }

        const currentPos = enabledIndices.indexOf(this.activeIndex)
        let nextPos: number
        if (currentPos === -1) {
            nextPos = delta === 1 ? 0 : enabledIndices.length - 1
        } else {
            nextPos = (currentPos + delta + enabledIndices.length) % enabledIndices.length
        }

        this.activeIndex = enabledIndices[nextPos]
        visible[this.activeIndex]?.element?.scrollIntoView?.({ block: 'nearest' })
    }

    private moveActiveToEdge(edge: 'first' | 'last'): void {
        const visible = this.getVisibleOptionDescriptors()
        const enabledIndices = visible
            .map((opt, idx) => (opt.disabled ? -1 : idx))
            .filter((idx) => idx !== -1)

        if (enabledIndices.length === 0) {
            this.activeIndex = -1
            return
        }

        this.activeIndex = edge === 'first'
            ? enabledIndices[0]
            : enabledIndices[enabledIndices.length - 1]
        visible[this.activeIndex]?.element?.scrollIntoView?.({ block: 'nearest' })
    }

    private announceFilteredCount(): void {
        const filteredData = this.getFilteredDataOptions()
        const visibleSlotted = this.slottedOptions.filter((opt) => !opt.hidden)
        const visibleCount = this.useDataOptions ? filteredData.length : visibleSlotted.length
        if (visibleCount === 0) {
            announce(this.getResolvedNoOptionsText())
            return
        }
        announce(this.localeController.format('combobox', 'resultsCount', { count: visibleCount }))
    }

    private commitOptionSelection(value: string, label: string): void {
        if (this.multiple) {
            const exists = this.values.includes(value)
            this.values = exists
                ? this.values.filter((v) => v !== value)
                : [...this.values, value]
            this.value = this.values[0] ?? ''
            this.inputValue = ''
            this.isFiltering = false
            this.activeIndex = -1
            if (this.closeOnSelect) {
                void this.close()
            }
            if (this.values.length === 0) {
                announce(this.localeController.message('combobox', 'selectionCleared'))
            } else {
                announce(this.localeController.format('combobox', 'selectedCount', { count: this.values.length }))
            }
        } else {
            this.value = value
            this.values = value ? [value] : []
            this.inputValue = label
            this.isFiltering = false
            this.activeIndex = -1
            void this.close()
            announce(this.localeController.format('combobox', 'selectedOption', { label }))
        }

        if (this.autoValidate) {
            this.nativeError = !this.checkValidity()
        }
        this.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        this.dispatchEvent(new Event('change', { bubbles: true, composed: true }))
        this.focus()
    }

    private commitFreeSoloValue(): void {
        const trimmed = this.inputValue.trim()
        if (this.multiple) {
            if (!trimmed) {
                return
            }
            if (!this.values.includes(trimmed)) {
                this.values = [...this.values, trimmed]
                this.value = this.values[0] ?? ''
            }
            this.inputValue = ''
            this.isFiltering = false
            this.activeIndex = -1
            if (this.closeOnSelect) {
                void this.close()
            }
            announce(this.localeController.format('combobox', 'selectedCount', { count: this.values.length }))
        } else {
            this.value = this.inputValue
            this.values = this.value ? [this.value] : []
            this.isFiltering = false
            void this.close()
            if (this.value) {
                announce(this.localeController.format('combobox', 'selectedOption', { label: this.value }))
            }
        }

        if (this.autoValidate) {
            this.nativeError = !this.checkValidity()
        }
        this.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        this.dispatchEvent(new Event('change', { bubbles: true, composed: true }))
    }

    private removeValueAt(index: number): void {
        if (index < 0 || index >= this.values.length) {
            return
        }
        const removedLabel = this.getLabelForValue(this.values[index])
        this.values = this.values.filter((_, i) => i !== index)
        this.value = this.values[0] ?? ''
        if (this.autoValidate) {
            this.nativeError = !this.checkValidity()
        }
        announce(this.localeController.format('combobox', 'removedItem', { label: removedLabel }))
        this.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        this.dispatchEvent(new Event('change', { bubbles: true, composed: true }))
    }

    private readonly handleDataOptionSelect = (event: Event, opt: IMDCComboboxOption): void => {
        event.stopPropagation()
        if (opt.disabled) {
            return
        }
        this.commitOptionSelection(opt.value, opt.label)
    }

    private readonly handleOptionRequestSelection = (event: Event): void => {
        const option = (event as CustomEvent<{ option: IMDCSelectOption }>).detail?.option
        if (!option || isOptionDisabled(option)) {
            return
        }
        // Only handle light-DOM slotted options here (shadow data options are handled directly).
        if (!this.contains(option)) {
            return
        }
        event.stopPropagation()
        this.commitOptionSelection(option.value, option.headlineText)
    }

    private readonly handleChipClose = (event: Event, value: string): void => {
        event.stopPropagation()
        if (this.isDisabledOrSoftDisabled || this.readOnly) {
            return
        }
        const index = this.values.indexOf(value)
        if (index >= 0) {
            this.removeValueAt(index)
        }
        this.focus()
    }

    private readonly stopPropagation = (event: Event): void => {
        event.stopPropagation()
    }

    private readonly handleClearClick = (event: MouseEvent): void => {
        event.preventDefault()
        event.stopPropagation()
        if (this.isDisabledOrSoftDisabled || this.readOnly) {
            return
        }
        this.clear()
        announce(this.localeController.message('combobox', 'selectionCleared'))
        if (this.autoValidate) {
            this.nativeError = !this.checkValidity()
        }
        this.dispatchEvent(new Event('clear', { bubbles: true, composed: true }))
        this.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
        this.dispatchEvent(new Event('change', { bubbles: true, composed: true }))
        this.focus()
    }
}
