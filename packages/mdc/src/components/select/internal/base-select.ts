/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { Middleware } from '@floating-ui/dom'
import { html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, queryAssignedElements, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { mixinDelegatesAria } from '../../../utils/aria'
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
} from '../../../utils/form'
import { mixinElevationOptions } from '../../elevation/elevation-options.mixin'
import '../../field/field'
import type { MDCField } from '../../field/field'
import { mixinFocusRingOptions } from '../../focus-ring/focus-ring-options.mixin'
import {
    type FieldVariant,
    type FloatingLabelBehavior,
    type IMDCSelect,
    type IMDCSelectMenuEventDetail,
    type IMDCSelectOption,
    SelectMenuColorStyle,
    SelectMenuPlacement,
} from '../select.interface'
import { SelectStyles } from '../select.style'
import { SelectMenuController } from './select-menu-controller'
import { SelectOptionsController } from './select-options-controller'

const ValidVariants: readonly string[] = ['filled', 'outlined']
const ValidMenuPlacements: readonly string[] = Object.values(SelectMenuPlacement)
const ValidMenuColorStyles: readonly string[] = Object.values(SelectMenuColorStyle)

/**
 * Abstract base for `mdc-select`.
 *
 * Implements Material Design 3 / Android Exposed Dropdown Menu semantics:
 * `mdc-field` chrome, `role="combobox"` trigger, floating `role="listbox"`
 * menu positioned via `@floating-ui/dom`, keyboard navigation + typeahead,
 * form association, and constraint validation via `SelectValidator`.
 */
export abstract class BaseSelect extends composeMixin(
    mixinContextDefaults,
    mixinDelegatesAria,
    mixinConstraintValidation,
    mixinFormAssociated,
    mixinElementInternals,
    mixinFocusRingOptions,
    mixinElevationOptions,
    mixinSoftDisabled,
    mixinDisabledCursor,
)(LitElement) implements IMDCSelect {

    public static override styles = SelectStyles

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

    @property({ type: Number, attribute: 'selected-index' })
    public selectedIndex: number = -1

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

    @property({ type: Boolean, reflect: true })
    public required: boolean = false

    @property({ type: Boolean, attribute: 'no-asterisk', reflect: true })
    public noAsterisk: boolean = false

    @property({ type: Boolean, reflect: true })
    public open: boolean = false

    @property({ type: Boolean, reflect: true })
    public quick: boolean = false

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

    @property({ type: Number, attribute: 'typeahead-delay' })
    public typeaheadDelay: number = 500

    @property({ type: Boolean, attribute: 'auto-validate' })
    public autoValidate: boolean = false

    @state()
    protected focused: boolean = false

    @state()
    protected nativeError: boolean = false

    @state()
    protected displayTextState: string = ''

    @query('.field')
    protected readonly fieldElement!: MDCField | null

    @query('.field-trigger')
    protected readonly triggerElement!: HTMLElement | null

    @query('.menu')
    protected readonly menuElement!: HTMLElement | null

    @queryAssignedElements({ flatten: true })
    private readonly assignedOptions!: HTMLElement[]

    private initialValue: string | null = null

    private readonly menuController = new SelectMenuController(this, {
        getAnchorElement: () => this.fieldElement ?? this.triggerElement,
        getMenuElement: () => this.menuElement,
        getPlacement: () => this.menuPlacement,
        getClampMenuWidth: () => this.clampMenuWidth,
        isOpen: () => this.open,
        onDismiss: () => {
            void this.close()
        },
        createMiddleware: () => this.createPositionMiddleware(),
    })

    private readonly optionsController = new SelectOptionsController(this, {
        getOptions: () => this.options,
        getTriggerElement: () => this.triggerElement,
        getValue: () => this.value,
        setValue: (value) => {
            this.value = value
        },
        getSelectedIndex: () => this.selectedIndex,
        setSelectedIndex: (index) => {
            this.selectedIndex = index
        },
        setDisplayText: (text) => {
            this.displayTextState = text
        },
        getMenuColorStyle: () => this.menuColorStyle,
        getTypeaheadDelay: () => this.typeaheadDelay,
        isOpen: () => this.open,
        isDisabled: () => this.isDisabledOrSoftDisabled,
        onSelectionApplied: (changed, dispatchEvents) => {
            if (this.autoValidate) {
                this.nativeError = !this.checkValidity()
            }
            if (dispatchEvents && changed) {
                this.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
                this.dispatchEvent(new Event('change', { bubbles: true, composed: true }))
            }
        },
        onRequestShow: () => {
            void this.show()
        },
        onRequestClose: () => {
            void this.close()
        },
    })

    protected get activeIndex(): number {
        return this.optionsController.activeIndex
    }

    public override get focusRingControl(): HTMLElement | null {
        return this.triggerElement ?? null
    }

    public get options(): IMDCSelectOption[] {
        const directChildren = Array.from(this.children).filter(
            (el): el is HTMLElement & IMDCSelectOption => el.tagName === 'MDC-SELECT-OPTION',
        )
        if (directChildren.length > 0) {
            return directChildren
        }
        return (this.assignedOptions ?? []).filter(
            (el): el is HTMLElement & IMDCSelectOption => el.tagName === 'MDC-SELECT-OPTION',
        )
    }

    public get selectedOptions(): IMDCSelectOption[] {
        return this.options.filter((option) => option.selected)
    }

    public get displayText(): string {
        return this.displayTextState
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        if (this.initialValue === null) {
            this.initialValue = this.getAttribute('value')
        }
        if (this.hasAttribute('value') && !this.value) {
            this.value = this.getAttribute('value') ?? ''
        }
    }

    public override focus(options?: FocusOptions): void {
        this.triggerElement?.focus(options)
    }

    public override blur(): void {
        this.triggerElement?.blur()
    }

    public async show(): Promise<void> {
        if (this.open || this.isDisabledOrSoftDisabled) {
            return
        }
        const opening = new CustomEvent<IMDCSelectMenuEventDetail>('opening', {
            bubbles: true,
            composed: true,
            cancelable: true,
            detail: { select: this },
        })
        this.dispatchEvent(opening)
        if (opening.defaultPrevented) {
            return
        }

        this.open = true
        if (this.isConnected) {
            await this.updateComplete
        }
        this.optionsController.setInitialActiveOption()
        this.menuController.startPositionTracking()
        this.menuController.attachDismissListeners()
        this.optionsController.scrollActiveOptionIntoView()

        this.dispatchEvent(new CustomEvent<IMDCSelectMenuEventDetail>('opened', {
            bubbles: true,
            composed: true,
            detail: { select: this },
        }))
    }

    public async close(): Promise<void> {
        if (!this.open) {
            return
        }
        const closing = new CustomEvent<IMDCSelectMenuEventDetail>('closing', {
            bubbles: true,
            composed: true,
            cancelable: true,
            detail: { select: this },
        })
        this.dispatchEvent(closing)
        if (closing.defaultPrevented) {
            return
        }

        this.open = false
        this.optionsController.clearActiveOption()
        this.menuController.stopPositionTracking()
        this.menuController.detachDismissListeners()
        if (this.isConnected) {
            await this.updateComplete
        }

        this.dispatchEvent(new CustomEvent<IMDCSelectMenuEventDetail>('closed', {
            bubbles: true,
            composed: true,
            detail: { select: this },
        }))
    }

    public selectIndex(index: number): void {
        this.optionsController.selectIndex(index)
    }

    public select(value: string): void {
        this.optionsController.select(value)
    }

    public reset(): void {
        this.optionsController.reset(this.initialValue)
        this.nativeError = false
    }

    public async updatePosition(): Promise<void> {
        return this.menuController.updatePosition()
    }

    protected createPositionMiddleware(): Middleware[] {
        return this.menuController.createDefaultMiddleware()
    }

    // ── Form Association ────────────────────────────────────────────────────

    public override [GetFormValue](): string | null {
        return this.disabled ? null : this.value
    }

    public override [GetFormState](): string {
        return this.value
    }

    public override formResetCallback(): void {
        this.reset()
    }

    public override formStateRestoreCallback(state: string): void {
        this.value = state
    }

    public override formDisabledCallback(disabled: boolean): void {
        this.disabled = disabled
    }

    // ── Constraint Validation ───────────────────────────────────────────────

    public override [CreateValidator](): SelectValidator {
        return new SelectValidator(() => ({
            value: this.value,
            required: this.required,
        }))
    }

    public override [GetValidityAnchor](): HTMLElement | null {
        return this.triggerElement ?? null
    }

    // ── Lifecycle ───────────────────────────────────────────────────────────

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)

        if (!ValidVariants.includes(this.variant)) {
            throw new Error(`[mdc-select] Unsupported variant "${String(this.variant)}". Supported variants are "filled" | "outlined".`)
        }
        if (!ValidMenuPlacements.includes(this.menuPlacement)) {
            throw new Error(`[mdc-select] Unsupported menuPlacement "${String(this.menuPlacement)}".`)
        }
        if (!ValidMenuColorStyles.includes(this.menuColorStyle)) {
            throw new Error(`[mdc-select] Unsupported menuColorStyle "${String(this.menuColorStyle)}". Supported values are "standard" | "vibrant".`)
        }

        if (this.hasUpdated) {
            if (changedProperties.has('value') && !changedProperties.has('selectedIndex')) {
                this.optionsController.syncOptionsFromValue()
            } else if (changedProperties.has('selectedIndex')) {
                this.optionsController.syncOptionsFromIndex()
            }
        }

        if ((changedProperties.has('disabled') || changedProperties.has('softDisabled')) && this.isDisabledOrSoftDisabled && this.open) {
            void this.close()
        }
    }

    protected override firstUpdated(changedProperties: PropertyValues<this>): void {
        super.firstUpdated(changedProperties)
        this.optionsController.handleSlotChange()
    }

    protected override updated(changedProperties: PropertyValues<this>): void {
        super.updated(changedProperties)

        if (changedProperties.has('menuColorStyle')) {
            this.optionsController.propagateColorStyleToOptions()
        }
        if (changedProperties.has('open')) {
            this.menuController.syncOpenState(this.open)
        }
    }

    // ── Computed Helpers ───────────────────────────────────────────────────

    public isPopulated(): boolean {
        return this.displayTextState.length > 0 || this.value.length > 0 || this.open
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

    // ── Render ──────────────────────────────────────────────────────────────

    protected override render(): TemplateResult {
        const { ariaInvalid, ariaLabel } = this
        const showPlaceholder = !this.displayTextState && Boolean(this.placeholder)
        const textToShow = this.displayTextState || (this.open || this.floatingLabelBehavior === 'always' ? this.placeholder : '')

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
                @click=${this.handleFieldClick}
                @field-label-pointer=${this.handleFieldLabelPointer}
            >
                <slot name="leading-icon" slot="leading-icon"></slot>
                <slot name="prefix" slot="prefix"></slot>

                <div
                    id="trigger"
                    class="field-trigger"
                    part="trigger"
                    role="combobox"
                    tabindex=${this.disabled ? -1 : 0}
                    aria-haspopup="listbox"
                    aria-expanded=${this.open ? 'true' : 'false'}
                    aria-controls="listbox"
                    aria-disabled=${this.isDisabledOrSoftDisabled ? 'true' : 'false'}
                    aria-required=${this.required ? 'true' : 'false'}
                    aria-invalid=${ariaInvalid || (this.isInvalid() ? 'true' : nothing)}
                    aria-label=${ariaLabel || this.label || nothing}
                    @focus=${this.handleTriggerFocus}
                    @blur=${this.handleTriggerBlur}
                    @keydown=${this.optionsController.handleTriggerKeydown}
                >
                    <span class="display-text ${classMap({ placeholder: showPlaceholder })}" part="value">
                        ${textToShow}
                    </span>
                </div>

                <slot name="suffix" slot="suffix"></slot>
                <span class="dropdown-icon-slot" slot="trailing-icon">
                    <slot name="trailing-icon">
                        ${this.renderDropdownArrow()}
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
                aria-label=${ariaLabel || this.label || nothing}
            >
                ${this.renderElevation()}
                <div class="menu-items" part="listbox">
                    <slot @slotchange=${this.optionsController.handleSlotChange}></slot>
                </div>
            </div>
        `
    }

    protected renderDropdownArrow(): TemplateResult {
        return html`
            <svg class="dropdown-arrow" part="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 10l5 5 5-5z" />
            </svg>
        `
    }

    // ── UI Event Handlers ───────────────────────────────────────────────────

    private readonly handleFieldClick = (event: MouseEvent): void => {
        if (this.isDisabledOrSoftDisabled) {
            return
        }
        event.stopPropagation()
        this.triggerElement?.focus()
        if (this.open) {
            void this.close()
        } else {
            void this.show()
        }
    }

    private readonly handleFieldLabelPointer = (): void => {
        if (this.isDisabledOrSoftDisabled) {
            return
        }
        this.triggerElement?.focus()
    }

    private readonly handleTriggerFocus = (): void => {
        this.focused = true
    }

    private readonly handleTriggerBlur = (): void => {
        this.focused = false
        if (this.autoValidate && !this.open) {
            this.nativeError = !this.checkValidity()
        }
    }
}
