/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, isServer, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, queryAssignedElements, state } from 'lit/decorators.js'
import {
    SelectMenuColorStyle,
    type IMDCSelectOption,
    type IMDCSelectOptionGroup,
} from '../select.interface'
import { SelectOptionGroupStyles } from '../select-option-group.style'

const ValidColorStyles: readonly string[] = [
    SelectMenuColorStyle.Standard,
    SelectMenuColorStyle.Vibrant,
]

export const SelectOptionGroupSlotChangeEvent = 'select-option-group-slotchange'

/**
 * Abstract base for `mdc-select-option-group` — groups related
 * `mdc-select-option` items with an accessible group label and optional
 * disabled state propagation.
 */
export abstract class BaseSelectOptionGroup extends LitElement implements IMDCSelectOptionGroup {

    public static override styles = SelectOptionGroupStyles

    @property({ type: String })
    public label: string = ''

    @property({ type: Boolean, reflect: true })
    public disabled: boolean = false

    @property({ type: String, reflect: true })
    public variant: SelectMenuColorStyle = SelectMenuColorStyle.Standard

    @state()
    private hasLabelSlot = false

    @queryAssignedElements({ flatten: true })
    private readonly assignedChildren!: HTMLElement[]

    private getChildOptions(): (HTMLElement & IMDCSelectOption)[] {
        if (isServer || !this.children) {
            return []
        }
        const direct = Array.from(this.children).filter(
            (el): el is HTMLElement & IMDCSelectOption => el.tagName === 'MDC-SELECT-OPTION',
        )
        if (direct.length > 0) {
            return direct
        }
        return (this.assignedChildren ?? []).filter(
            (el): el is HTMLElement & IMDCSelectOption => el.tagName === 'MDC-SELECT-OPTION',
        )
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        if (!ValidColorStyles.includes(this.variant)) {
            throw new Error(`[mdc-select-option-group] Unsupported variant "${String(this.variant)}". Supported variants are "standard" | "vibrant".`)
        }
        if (!isServer && this.children) {
            this.hasLabelSlot = Array.from(this.children).some((el) => el.getAttribute('slot') === 'label')
        }
        this.syncChildrenState()
    }

    protected override firstUpdated(changedProperties: PropertyValues<this>): void {
        super.firstUpdated(changedProperties)
        this.syncChildrenState()
    }

    protected override updated(changedProperties: PropertyValues<this>): void {
        super.updated(changedProperties)
        if (changedProperties.has('variant') || changedProperties.has('disabled')) {
            this.syncChildrenState()
        }
    }

    protected override render(): TemplateResult {
        const showLabel = Boolean(this.label) || this.hasLabelSlot
        return html`
            <div
                class="group"
                part="container"
                role="group"
                aria-labelledby=${showLabel ? 'group-label' : nothing}
                aria-disabled=${this.disabled ? 'true' : nothing}
            >
                ${showLabel
                    ? html`
                        <div id="group-label" class="group-label" part="label">
                            <slot name="label" @slotchange=${this.handleLabelSlotChange}>${this.label || nothing}</slot>
                        </div>
                    `
                    : html`<slot name="label" hidden @slotchange=${this.handleLabelSlotChange}></slot>`}
                <div class="group-options" part="listbox">
                    <slot @slotchange=${this.handleSlotChange}></slot>
                </div>
            </div>
        `
    }

    private readonly handleLabelSlotChange = (event: Event): void => {
        const slot = event.target as HTMLSlotElement
        this.hasLabelSlot = slot.assignedElements().length > 0
    }

    private readonly handleSlotChange = (): void => {
        this.syncChildrenState()
        this.dispatchEvent(new CustomEvent(SelectOptionGroupSlotChangeEvent, {
            bubbles: true,
            composed: true,
        }))
    }

    private syncChildrenState(): void {
        for (const option of this.getChildOptions()) {
            option.variant = this.variant
            option.groupDisabled = this.disabled
        }
    }
}
