/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Internal base for a WAI-ARIA tree item with nested child projection.
 */
import { html, isServer, LitElement, nothing, type TemplateResult } from 'lit'
import { property, query, queryAssignedNodes, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { composeMixin } from '../../../utils/compose-mixin'
import { mixinContextDefaults } from '../../../utils/context-provider'
import { LocaleController } from '../../../utils/i18n'
import '../../icon/icon'
import type { IMDCTreeItem } from '../tree-view.interface'

export abstract class BaseTreeItem extends composeMixin(
    mixinContextDefaults,
)(LitElement) implements IMDCTreeItem {

    @property({ type: String })
    public value: string = ''

    @property({ type: String })
    public label: string = ''

    @property({ type: Boolean, reflect: true })
    public expanded: boolean = false

    @property({ type: Boolean, reflect: true })
    public selectable: boolean = false

    @property({ type: Boolean, reflect: true })
    public selected: boolean = false

    @property({ type: Boolean, reflect: true })
    public disabled: boolean = false

    @property({ type: Boolean, reflect: true })
    public loading: boolean = false

    @property({ type: Boolean, reflect: true })
    public active: boolean = false

    @property({ type: Number })
    public level: number = 1

    @property({ type: Number, attribute: 'pos-in-set' })
    public posInSet: number = 1

    @property({ type: Number, attribute: 'set-size' })
    public setSize: number = 1

    protected readonly localeController = new LocaleController(this)

    @state()
    private hasLeadingSlot: boolean = false

    @state()
    private hasTrailingSlot: boolean = false

    @queryAssignedNodes({ slot: 'leading', flatten: true })
    private readonly leadingNodes!: Node[]

    @queryAssignedNodes({ slot: 'trailing', flatten: true })
    private readonly trailingNodes!: Node[]

    @query('[role="treeitem"]')
    protected readonly rowElement!: HTMLDivElement | null

    public get hasChildren(): boolean {
        if (isServer) return false
        return this.querySelector('mdc-tree-item') !== null
    }

    public override focus(options?: FocusOptions): void {
        this.rowElement?.focus(options)
    }

    public toggleExpansion(): void {
        if (this.disabled || this.loading || !this.hasChildren) return
        const nextExpanded = !this.expanded
        const event = new CustomEvent<{ key: string; expanded: boolean }>('tree-item-expand', {
            bubbles: true,
            composed: true,
            cancelable: true,
            detail: { key: this.value, expanded: nextExpanded },
        })
        if (!this.dispatchEvent(event)) return
        this.expanded = nextExpanded
        this.dispatchEvent(new CustomEvent<{ key: string; expanded: boolean }>('tree-item-expanded', {
            bubbles: true,
            composed: true,
            detail: { key: this.value, expanded: nextExpanded },
        }))
    }

    protected override render(): TemplateResult {
        const expandLabel = this.localeController.format(
            'treeView',
            this.expanded ? 'collapseItem' : 'expandItem',
            { label: this.label },
        )

        return html`
            <div
                class=${classMap({
                    'row': true,
                    'active': this.active,
                    'selected': this.selected,
                    'disabled': this.disabled,
                    'loading': this.loading,
                    'has-children': this.hasChildren,
                    'expanded': this.expanded,
                })}
                part="row"
                role="treeitem"
                tabindex=${this.active ? '0' : '-1'}
                aria-label=${this.label || this.value || nothing}
                aria-level=${this.level}
                aria-posinset=${this.posInSet}
                aria-setsize=${this.setSize}
                aria-selected=${this.selectable ? (this.selected ? 'true' : 'false') : nothing}
                aria-expanded=${this.hasChildren ? String(this.expanded) : nothing}
                aria-disabled=${this.disabled ? 'true' : nothing}
                aria-busy=${this.loading ? 'true' : nothing}
                @click=${this.handleRowClick}
                @focus=${this.handleRowFocus}
            >
                <span
                    class=${this.hasChildren ? 'expand-icon' : 'spacer'}
                    part=${this.hasChildren ? 'expand-icon' : 'spacer'}
                    aria-hidden="true"
                >
                    ${this.loading
                        ? html`<mdc-icon name="progress_activity"></mdc-icon>`
                        : this.hasChildren
                            ? html`<mdc-icon name="expand_more"></mdc-icon>`
                            : nothing}
                </span>
                <span class="slot-wrapper" ?hidden=${!this.hasLeadingSlot}>
                    <slot name="leading" @slotchange=${this.handleLeadingSlotChange}></slot>
                </span>
                <span class="label" part="label">${this.label || this.value}</span>
                <span class="slot-wrapper" ?hidden=${!this.hasTrailingSlot}>
                    <slot name="trailing" @slotchange=${this.handleTrailingSlotChange}></slot>
                </span>
                ${this.hasChildren ? html`<span class="visually-hidden">${expandLabel}</span>` : nothing}
            </div>
            ${this.renderChildren()}
        `
    }

    protected renderChildren(): TemplateResult {
        if (!this.hasChildren) {
            return html`<slot @slotchange=${this.handleChildrenSlotChange}></slot>`
        }
        return html`
            <div class="children" part="children" role="group" ?hidden=${!this.expanded}>
                <slot @slotchange=${this.handleChildrenSlotChange}></slot>
            </div>
        `
    }

    private readonly handleLeadingSlotChange = (): void => {
        this.hasLeadingSlot = this.leadingNodes.some((node) =>
            node.nodeType === Node.ELEMENT_NODE ||
            (node.nodeType === Node.TEXT_NODE && (node.textContent?.trim().length ?? 0) > 0),
        )
    }

    private readonly handleTrailingSlotChange = (): void => {
        this.hasTrailingSlot = this.trailingNodes.some((node) =>
            node.nodeType === Node.ELEMENT_NODE ||
            (node.nodeType === Node.TEXT_NODE && (node.textContent?.trim().length ?? 0) > 0),
        )
    }

    private readonly handleChildrenSlotChange = (): void => {
        this.requestUpdate()
        this.dispatchEvent(new Event('tree-item-slotchange', { bubbles: true }))
    }

    private handleRowClick(event: MouseEvent): void {
        if (this.disabled) return
        const target = event.target as HTMLElement
        if (this.hasChildren && target.closest('.expand-icon')) {
            this.toggleExpansion()
            return
        }
        this.dispatchEvent(new CustomEvent<{ key: string }>('tree-item-select', {
            bubbles: true,
            composed: true,
            detail: { key: this.value },
        }))
    }

    private handleRowFocus(): void {
        this.dispatchEvent(new CustomEvent<{ key: string }>('tree-item-focus', {
            bubbles: true,
            composed: true,
            detail: { key: this.value },
        }))
    }
}
