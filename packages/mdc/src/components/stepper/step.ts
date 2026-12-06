/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Declarative step definition consumed by `<mdc-stepper>`.
 */
import { LitElement, html, type PropertyValues, type TemplateResult } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import type { IMDCStep } from './stepper.interface'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-step': MDCStep
    }
}

@customElement('mdc-step')
export class MDCStep extends LitElement implements IMDCStep {
    @property({ type: String })
    public label: string = ''

    @property({ type: Boolean, reflect: true })
    public completed: boolean = false

    @property({ type: Boolean, reflect: true })
    public error: boolean = false

    @property({ type: Boolean, reflect: true })
    public optional: boolean = false

    @property({ type: Boolean, reflect: true })
    public disabled: boolean = false

    protected override updated(changedProperties: PropertyValues<this>): void {
        super.updated(changedProperties)
        if (changedProperties.size > 0) {
            this.dispatchEvent(new Event('mdc-step-update', { bubbles: true }))
        }
    }

    protected override render(): TemplateResult {
        return html``
    }
}
