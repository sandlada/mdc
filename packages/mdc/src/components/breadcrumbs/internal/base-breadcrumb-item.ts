/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, LitElement, nothing, type TemplateResult } from 'lit'
import { property, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { ifDefined } from 'lit/directives/if-defined.js'
import { mixinDelegatesAria } from '../../../utils/aria'
import { mixinDisabledCursor, mixinSoftDisabled } from '../../../utils/behaviors'
import { composeMixin } from '../../../utils/compose-mixin'
import '../../focus-ring/focus-ring'
import '../../icon/icon'
import '../../ripple/ripple'
import {
    BreadcrumbsShape,
    BreadcrumbsSize,
    BreadcrumbsVariant,
    type IMDCBreadcrumbItem,
} from '../breadcrumbs.interface'
import { BreadcrumbItemStyles } from '../breadcrumbs.style'

export abstract class BaseBreadcrumbItem extends composeMixin(
    mixinDelegatesAria,
    mixinSoftDisabled,
    mixinDisabledCursor,
)(LitElement) implements IMDCBreadcrumbItem {
    static override styles = BreadcrumbItemStyles

    @property({ type: String })
    public href: string | null = null

    @property({ type: String })
    public target: string | null = null

    @property({ type: String })
    public rel: string | null = null

    @property({ type: String })
    public icon: string | null = null

    @property({ type: String })
    public value: string | null = null

    @property({ type: Boolean, reflect: true })
    public current = false

    @property({ type: Boolean, reflect: true })
    public override disabled = false

    @property({ type: String, reflect: true })
    public variant: BreadcrumbsVariant = BreadcrumbsVariant.Standard

    @property({ type: String, reflect: true })
    public size: BreadcrumbsSize = BreadcrumbsSize.Medium

    @property({ type: String, reflect: true })
    public shape: BreadcrumbsShape = BreadcrumbsShape.Round

    @state()
    private hasSlottedIcon = false

    protected override render(): TemplateResult {
        const isInteractive = !this.current && !this.isDisabledOrSoftDisabled
        const isFocusable = !this.current && !this.disabled
        const classes = {
            item: true,
            current: this.current,
            disabled: this.disabled && !this.current,
            'soft-disabled': this.softDisabled && !this.current,
        }

        const content = html`
            ${isInteractive ? html`<mdc-ripple part="ripple" exportparts="surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer"></mdc-ripple>` : nothing}
            ${isFocusable ? html`<mdc-focus-ring part="focus-ring"></mdc-focus-ring>` : nothing}
            ${this.renderLeadingIcon()}
            <span class="label" part="label"><slot></slot></span>
        `

        if (this.current) {
            return html`
                <span class=${classMap(classes)} part="container" aria-current="page">
                    ${content}
                </span>
            `
        }

        const ariaDisabled = this.isDisabledOrSoftDisabled ? 'true' : nothing

        if (this.href !== null && this.href !== '' && !this.disabled) {
            return html`
                <a
                    class=${classMap(classes)}
                    part="container"
                    href=${this.href}
                    target=${ifDefined(this.target ?? undefined)}
                    rel=${ifDefined(this.rel ?? undefined)}
                    aria-disabled=${ariaDisabled}
                    @click=${this.handleActivationClick}
                >
                    ${content}
                </a>
            `
        }

        return html`
            <button
                type="button"
                class=${classMap(classes)}
                part="container"
                ?disabled=${this.disabled}
                aria-disabled=${ariaDisabled}
                @click=${this.handleActivationClick}
            >
                ${content}
            </button>
        `
    }

    private readonly handleActivationClick = (event: Event): void => {
        if (this.isDisabledOrSoftDisabled) {
            event.preventDefault()
            event.stopPropagation()
        }
    }

    private renderLeadingIcon(): TemplateResult {
        const hasIcon = Boolean(this.icon) || this.hasSlottedIcon
        return html`
            <span class="icon" part="icon" ?hidden=${!hasIcon} aria-hidden="true">
                <slot name="icon" @slotchange=${this.handleIconSlotChange}>
                    ${this.icon ? html`<mdc-icon part="icon-graphic" exportparts="container: icon-container" name=${this.icon}></mdc-icon>` : nothing}
                </slot>
            </span>
        `
    }

    private handleIconSlotChange(e: Event): void {
        const slot = e.target as HTMLSlotElement
        this.hasSlottedIcon = slot.assignedElements({ flatten: true }).length > 0
    }
}
