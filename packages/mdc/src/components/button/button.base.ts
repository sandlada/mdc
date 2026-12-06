/**
 * @license
 * Copyright 2025 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, isServer, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { mixinDelegatesAria } from '../../utils/aria'
import { mixinDisabledCursor, mixinElementInternals, mixinSoftDisabled } from '../../utils/behaviors'
import { composeMixin } from '../../utils/compose-mixin'
import { mixinContextDefaults } from '../../utils/context-provider'
import { forwardActivationClick } from '../../utils/event'
import { MeasuredDimensionController, OpacityTransitionController } from '../../utils/motion'
import { mixinElevationOptions } from '../elevation/elevation-options.mixin'
import { mixinFocusRingOptions } from '../focus-ring/focus-ring-options.mixin'
import { mixinRippleOptions } from '../ripple/ripple-options.mixin'

/**
 * Supports inserting icon and label buttons.
 *
 * There are two implementations:
 * - mdc-button
 * - mdc-toggle-button
 *
 * Available in 5 variants:
 * - filled (default)
 * - filled-tonal
 * - elevated
 * - outlined
 * - text
 *
 * ```html
 * <mdc-button variant="filled-tonal"></mdc-button>
 * <mdc-toggle-button variant="filled-tonal"></mdc-toggle-button>
 * ```
 *
 * Available in 5 sizes:
 * - extra-small
 * - small (default)
 * - medium
 * - large
 * - extra-large
 *
 * ```html
 * <mdc-button size="medium"></mdc-button>
 * <mdc-toggle-button size="medium"></mdc-toggle-button>
 * ```
 *
 * Each button is available in 2 shapes:
 * - round (default)
 * - square
 *
 * ```html
 * <mdc-button shape="round"></mdc-button>
 * <mdc-toggle-button shape="square"></mdc-toggle-button>
 * ```
 *
 * @see
 * The default slot accepts text or HTML elements as the button label.
 *
 * ```html
 * <mdc-button>
 *     Delete
 *     <mdc-icon slot="icon">delete</mdc-icon>
 * </mdc-button>
 * ```
 *
 * @version
 * Material Design 3 - Expressive
 *
 * @link
 * https://m3.material.io/components/buttons/overview
 * https://www.figma.com/design/4GM7ohCF2Qtjzs7Fra6jlp/Material-3-Design-Kit--Community-?node-id=57994-696&t=kLfic7eA8vKtkiiO-0
 */
export abstract class BaseButton extends composeMixin(
    mixinContextDefaults,
    mixinDelegatesAria,
    mixinElementInternals,
    mixinRippleOptions,
    mixinElevationOptions,
    mixinFocusRingOptions,
    mixinSoftDisabled,
    mixinDisabledCursor
)(LitElement) {

    /**
     * 'filled' | 'filled-tonal' | 'elevated' | 'outlined' | 'text'
     */
    public abstract variant: string
    public abstract override disabled: boolean

    @property({ type: String, reflect: false })
    public size: 'extra-small' | 'small' | 'medium' | 'large' | 'extra-large' = 'small'

    @property({ type: Boolean, attribute: 'trailing-icon' })
    public trailingIcon = false

    @property({ type: String })
    public shape: 'round' | 'square' = 'round'

    @property({ type: Boolean, attribute: 'disable-morph' })
    public disableMorph: boolean = false

    @state()
    protected hasIcon: boolean = false
    @state()
    protected hasLabel: boolean = false

    @query('.container')
    protected readonly buttonElement!: HTMLElement | null
    @query('.icon')
    protected readonly iconElement!: HTMLElement | null
    @query('.label')
    protected readonly labelElement!: HTMLElement | null
    @query('.label > slot')
    private readonly labelSlot!: HTMLSlotElement | null
    private labelTextObserver: MutationObserver | null = null

    protected readonly sizeController = new MeasuredDimensionController(this, { target: () => this.labelElement })
    protected readonly opacityController = new OpacityTransitionController(this, {
        target: () => this.labelElement,
        watch: () => this.hasLabel,
        observeContent: true,
    })
    protected readonly iconOpacityController = new OpacityTransitionController(this, {
        target: () => this.iconElement,
        watch: () => this.hasIcon,
        observeContent: true,
    })

    // With delegatesFocus:true, the host receives :focus-visible on keyboard
    // navigation while focusin from the inner <button> bubbles to the host.
    public override get focusRingControl(): HTMLElement | null { return this }
    public override get rippleControl(): HTMLElement | null { return this.buttonElement }

    constructor() {
        super()
        if (isServer) {
            return
        }
        this.addEventListener('click', this.handleClick.bind(this))
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        if (!isServer) {
            this.syncLabelSlot()
        }
    }

    public override disconnectedCallback(): void {
        this.labelTextObserver?.disconnect()
        super.disconnectedCallback()
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        if (!isServer && !this.hasUpdated) {
            // The default slot does not exist until the first render.
            this.updateLabelPresence(Array.from(this.childNodes).filter((node) =>
                node.nodeType !== Node.ELEMENT_NODE || !(node as Element).getAttribute('slot'),
            ))
        }
    }

    protected override firstUpdated(changedProperties: PropertyValues<this>): void {
        super.firstUpdated(changedProperties)
        this.syncLabelSlot()
    }

    protected getRenderClasses() {
        return ({
            'container': true,
            [this.variant]: true,
            [this.shape]: true,
            [this.size]: true,
            'has-icon': this.hasIcon,
            'has-label': this.hasLabel,
            'disable-morph': this.disableMorph,
            'disabled': this.disabled,
            'soft-disabled': this.softDisabled,
        })
    }

    protected override render(): TemplateResult {
        const ariaLabel = this.ariaLabel || this.getAttribute('aria-label')
        const ariaHasPopup = this.ariaHasPopup || this.getAttribute('aria-haspopup')
        const ariaExpanded = this.ariaExpanded || this.getAttribute('aria-expanded')
        return html`
            <button
                class="${classMap(this.getRenderClasses())}"
                part="container"
                role=${this.renderButtonRole()}
                aria-checked=${this.renderButtonChecked()}
                aria-required=${this.renderButtonRequired()}
                ?disabled=${this.disabled}
                aria-disabled=${this.isDisabledOrSoftDisabled}
                aria-label=${ariaLabel || nothing}
                aria-haspopup=${ariaHasPopup! || nothing}
                aria-expanded=${ariaExpanded! || nothing}
            >
                ${this.variant === 'outlined' ? this.renderOutline() : nothing}
                ${['elevated', 'filled', 'filled-tonal'].includes(this.variant) ? this.renderElevation() : nothing}
                ${this.renderContent()}
                ${this.renderTouchTarget()}
                ${this.renderBackground()}
                ${this.renderRipple()}
                ${this.renderFocusRing()}
            </button>
        `
    }

    protected renderButtonRole(): string | typeof nothing { return nothing }
    protected renderButtonChecked(): string | typeof nothing { return nothing }
    protected renderButtonRequired(): string | typeof nothing { return nothing }

    protected renderBackground() {
        return html`
            <span class="background" part="background" aria-hidden="true"></span>
        `
    }

    protected renderOutline(): unknown {
        return html`
            <span class="outline" part="outline" aria-hidden="true"></span>
        `
    }

    protected renderContent() {
        return html`
            ${this.trailingIcon ? nothing : this.renderIcon()}
            ${this.renderLabel()}
            ${this.trailingIcon ? this.renderIcon() : nothing}
        `
    }

    protected renderIcon() {
        return html`
            <span class="icon" part="icon" aria-hidden="true">
                <slot name="icon" @slotchange=${this.handleIconSlotChange}></slot>
            </span>
        `
    }

    protected renderLabel() {
        return html`
            <span class="label" part="label">
                <slot @slotchange=${this.syncLabelSlot}></slot>
            </span>
        `
    }

    protected renderTouchTarget() {
        return html`
            <span class="touch-target" part="touch-target" aria-hidden="true"></span>
        `
    }

    public override focus() {
        this.buttonElement?.focus()
    }
    public override blur() {
        this.buttonElement?.blur()
    }

    protected handleClick(e: MouseEvent) {
        if (this.isDisabledOrSoftDisabled) {
            e.stopImmediatePropagation()
            e.preventDefault()
            return
        }
        forwardActivationClick(this.buttonElement, e, { focusTarget: this })
    }

    private handleIconSlotChange(e: Event) {
        this.hasIcon = (e.target as HTMLSlotElement).assignedElements().length > 0
    }

    private syncLabelSlot(): void {
        if (isServer) return
        const slot = this.labelSlot
        if (!slot || !this.isConnected) {
            return
        }

        const nodes = slot.assignedNodes()
        this.updateLabelPresence(nodes)

        this.labelTextObserver?.disconnect()
        for (const node of nodes) {
            if (node.nodeType === Node.TEXT_NODE) {
                // Editing a text node in place does not dispatch slotchange.
                this.labelTextObserver ??= new MutationObserver(() =>
                    this.updateLabelPresence(this.labelSlot?.assignedNodes() ?? []),
                )
                this.labelTextObserver.observe(node, { characterData: true })
            }
        }
    }

    private updateLabelPresence(nodes: Node[]): void {
        this.hasLabel = nodes.some((node) =>
            node.nodeType === Node.ELEMENT_NODE ||
            (node.nodeType === Node.TEXT_NODE && !!node.textContent?.trim()),
        )
    }

}
