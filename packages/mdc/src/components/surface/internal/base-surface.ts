/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, LitElement, nothing, type TemplateResult } from 'lit'
import { property, query } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { mixinDelegatesAria } from '../../../utils/aria'
import { DisabledCursorStyles, mixinDisabledCursor, mixinSoftDisabled } from '../../../utils/behaviors'
import { composeMixin } from '../../../utils/compose-mixin'
import { mixinElevationOptions } from '../../elevation/elevation-options.mixin'
import { mixinFocusRingOptions } from '../../focus-ring/focus-ring-options.mixin'
import { mixinRippleOptions } from '../../ripple/ripple-options.mixin'
import {
    SurfaceShape,
    SurfaceTone,
    type IMDCSurface,
    type SurfaceElevationLevel,
} from '../surface.interface'
import { SurfaceStyles } from '../surface.style'

export abstract class BaseSurface
    extends composeMixin(
        mixinDelegatesAria,
        mixinRippleOptions,
        mixinElevationOptions,
        mixinFocusRingOptions,
        mixinSoftDisabled,
        mixinDisabledCursor,
    )(LitElement)
    implements IMDCSurface
{
    static override styles = [...SurfaceStyles, DisabledCursorStyles]

    static override shadowRootOptions: ShadowRootInit = {
        mode: 'open',
        delegatesFocus: true,
    }

    @property({ type: String, reflect: true })
    public tone: SurfaceTone = SurfaceTone.SurfaceContainer

    @property({ type: String, reflect: true })
    public shape: SurfaceShape = SurfaceShape.None

    @property({ type: Number, reflect: true, attribute: 'tonal-elevation' })
    public tonalElevation: SurfaceElevationLevel = 0

    @property({ type: Number, reflect: true, attribute: 'shadow-elevation' })
    public shadowElevation: SurfaceElevationLevel = 0

    @property({ type: Boolean, reflect: true })
    public outlined: boolean = false

    @property({ type: Boolean, reflect: true })
    public clip: boolean = false

    @property({ type: Boolean, reflect: true })
    public interactive: boolean = false

    @property({ type: Boolean, reflect: true })
    public selected: boolean = false

    @property({ type: Boolean, reflect: true })
    public override disabled: boolean = false

    @property({ type: String, reflect: true })
    public href: string = ''

    @property({ type: String, reflect: true })
    public target: string = ''

    @property({ type: Number, attribute: 'surface-tab-index' })
    public surfaceTabIndex: number = 0

    @query('.container')
    protected readonly rootElement!: HTMLElement | null

    public get isInteractive(): boolean {
        return this.interactive || Boolean(this.href)
    }

    public override get rippleControl(): HTMLElement | null {
        return this.isInteractive && !this.isDisabledOrSoftDisabled ? this.rootElement : null
    }

    public override get focusRingControl(): HTMLElement | null {
        return this.isInteractive ? this.rootElement : null
    }

    public override focus(options?: FocusOptions): void {
        this.rootElement?.focus(options)
    }

    public override blur(): void {
        this.rootElement?.blur()
    }

    public override click(): void {
        this.rootElement?.click()
    }

    protected getRenderClasses(): Record<string, boolean> {
        return {
            'container': true,
            [`shape-${this.shape}`]: true,
            'outlined': this.outlined,
            'interactive': this.isInteractive,
            'selected': this.selected,
            'disabled': this.disabled,
            'soft-disabled': this.softDisabled,
        }
    }

    protected renderBackground(): TemplateResult {
        return html`<span class="background" part="background" aria-hidden="true"></span>`
    }

    protected renderOutline(): TemplateResult {
        return html`<span class="outline" part="outline" aria-hidden="true"></span>`
    }

    protected renderContent(): TemplateResult {
        return html`
            <div class=${classMap({ 'content-clip': true, 'clipped': this.clip })}>
                <div class="content" part="body">
                    <slot></slot>
                </div>
            </div>
        `
    }

    protected override render(): TemplateResult {
        const { ariaLabel } = this
        const tabIndex = this.disabled ? -1 : this.surfaceTabIndex
        const inner = html`
            ${this.renderBackground()}
            ${this.outlined ? this.renderOutline() : nothing}
            ${this.renderElevation()}
            ${this.isInteractive && !this.isDisabledOrSoftDisabled ? this.renderRipple() : nothing}
            ${this.isInteractive ? this.renderFocusRing() : nothing}
            ${this.renderContent()}
        `

        if (this.href) {
            return html`
                <a
                    class=${classMap(this.getRenderClasses())}
                    part="container"
                    href=${this.disabled ? nothing : this.href}
                    target=${this.target || nothing}
                    aria-label=${ariaLabel || nothing}
                    aria-disabled=${this.isDisabledOrSoftDisabled ? 'true' : nothing}
                    tabindex=${tabIndex}
                    @click=${this.handleClick}
                    @keydown=${this.handleKeydown}
                >
                    ${inner}
                </a>
            `
        }

        if (this.interactive) {
            return html`
                <button
                    type="button"
                    class=${classMap(this.getRenderClasses())}
                    part="container"
                    ?disabled=${this.disabled}
                    aria-label=${ariaLabel || nothing}
                    aria-pressed=${this.selected ? 'true' : nothing}
                    aria-disabled=${this.isDisabledOrSoftDisabled ? 'true' : nothing}
                    tabindex=${tabIndex}
                    @click=${this.handleClick}
                    @keydown=${this.handleKeydown}
                >
                    ${inner}
                </button>
            `
        }

        return html`
            <div
                class=${classMap(this.getRenderClasses())}
                part="container"
                aria-label=${ariaLabel || nothing}
                aria-disabled=${this.isDisabledOrSoftDisabled ? 'true' : nothing}
            >
                ${inner}
            </div>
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
