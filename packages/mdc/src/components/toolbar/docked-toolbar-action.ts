/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, LitElement, nothing, type TemplateResult } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { mixinDelegatesAria } from '../../utils/aria'
import { DisabledCursorStyles, mixinDisabledCursor, mixinElementInternals, mixinSoftDisabled } from '../../utils/behaviors'
import { composeMixin } from '../../utils/compose-mixin'
import '../focus-ring/focus-ring'
import '../ripple/ripple'
import type { IMDCDockedToolbarAction, ToolbarVariant } from './toolbar.interface'
import { DockedToolbarActionStyles } from './docked-toolbar-action.style'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-docked-toolbar-action': MDCDockedToolbarAction
    }
}

/**
 * `<mdc-docked-toolbar-action>` is a pill-shaped action button designed for use
 * inside `<mdc-docked-toolbar>`, supporting icon, optional label, selected state,
 * and standard/vibrant toolbar theming.
 */
@customElement('mdc-docked-toolbar-action')
export class MDCDockedToolbarAction extends composeMixin(
    mixinDelegatesAria,
    mixinElementInternals,
    mixinSoftDisabled,
    mixinDisabledCursor,
)(LitElement) implements IMDCDockedToolbarAction {

    public static override styles = [DockedToolbarActionStyles, DisabledCursorStyles]

    public static override shadowRootOptions: ShadowRootInit = {
        mode: 'open',
        delegatesFocus: true,
    }

    @property({ type: String, reflect: true })
    public variant: ToolbarVariant = 'standard'

    @property({ type: Boolean, reflect: true })
    public selected: boolean = false

    @property({ type: Boolean, reflect: true })
    public override disabled: boolean = false

    @property({ type: String, reflect: true })
    public label: string = ''

    protected getRenderClasses() {
        return {
            'action': true,
            [this.variant]: true,
            'selected': this.selected,
            'disabled': this.disabled,
            'soft-disabled': this.softDisabled,
        }
    }

    public override render(): TemplateResult {
        const { ariaLabel } = this
        return html`
            <button
                id="action-button"
                part="container"
                type="button"
                class="${classMap(this.getRenderClasses())}"
                ?disabled="${this.disabled}"
                aria-disabled="${this.isDisabledOrSoftDisabled ? 'true' : nothing}"
                aria-pressed="${this.selected ? 'true' : 'false'}"
                aria-label="${ariaLabel || this.label || nothing}"
                @click="${this.handleClick}"
                @keydown="${this.handleKeydown}"
            >
                <mdc-focus-ring part="focus-ring" for="action-button"></mdc-focus-ring>
                <mdc-ripple part="ripple" exportparts="surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer" for="action-button" ?disabled="${this.isDisabledOrSoftDisabled}"></mdc-ripple>
                <span class="icon" part="icon">
                    <slot name="icon"></slot>
                    <slot></slot>
                </span>
                <span class="label" part="label">${this.label}</span>
            </button>
        `
    }

    private handleClick(event: MouseEvent): void {
        if (this.isDisabledOrSoftDisabled) {
            event.preventDefault()
            event.stopImmediatePropagation()
        }
    }

    private handleKeydown(event: KeyboardEvent): void {
        if (this.isDisabledOrSoftDisabled && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault()
            event.stopImmediatePropagation()
        }
    }
}
