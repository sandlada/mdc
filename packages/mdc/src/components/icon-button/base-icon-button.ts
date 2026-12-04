/**
 * @license
 * Copyright 2025 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, isServer, LitElement, nothing, type TemplateResult } from 'lit'
import { property, query } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { mixinDelegatesAria } from '../../utils/aria'
import { mixinDisabledCursor, mixinElementInternals, mixinSoftDisabled } from '../../utils/behaviors'
import { composeMixin } from '../../utils/compose-mixin'
import { mixinContextDefaults } from '../../utils/context-provider'
import { dispatchActivationClick, isActivationClick } from '../../utils/event'
import { mixinFocusRingOptions } from '../focus-ring/focus-ring-options.mixin'
import { mixinRippleOptions } from '../ripple/ripple-options.mixin'
import { IconButtonStyles } from './icon-button.style'

const KeyboardVisualKeys = new Set(['Tab', ' ', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'])
const KeyboardPressKeys = new Set([' ', 'Enter'])
const PointerModalityEvents = ['pointerdown', 'mousedown', 'touchstart'] as const

let KeyboardInteractionMode = false
let KeyboardModalityTrackingInstalled = false

function installKeyboardModalityTracking() {
    if (isServer || KeyboardModalityTrackingInstalled) return

    KeyboardModalityTrackingInstalled = true

    document.addEventListener('keydown', (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return
        KeyboardInteractionMode = true
    }, true)

    for (const eventName of PointerModalityEvents) {
        document.addEventListener(eventName, () => {
            KeyboardInteractionMode = false
        }, true)
    }
}

/**
 * The icon-button component only supports inserting one icon.
 *
 * @implements
 * - mdc-icon-button
 * - mdc-toggle-icon-button
 *
 * @version
 * Material Design 3 - Expressive
 *
 * @link
 * https://m3.material.io/components/icon-buttons/specs
 */
export abstract class BaseMDCIconButton extends composeMixin(
    mixinContextDefaults,
    mixinDelegatesAria,
    mixinElementInternals,
    mixinRippleOptions,
    mixinFocusRingOptions,
    mixinSoftDisabled,
    mixinDisabledCursor
)(LitElement) {

    static override styles = IconButtonStyles

    public abstract override disabled: boolean

    @property({ type: String })
    public variant: 'filled' | 'filled-tonal' | 'outlined' | 'standard' = 'standard'

    @property({ type: String })
    public size: 'extra-small' | 'small' | 'medium' | 'large' | 'extra-large' = 'small'

    @property({ type: String })
    public width: 'narrow' | 'default' | 'wide' = 'default'

    @property({ type: String })
    public shape: 'round' | 'square' = 'round'

    /**
     * When a button is clicked,
     * the rounded corners of the button will change in size.
     * Enable this flag to disable the change in rounded corners.
     */
    @property({ type: Boolean, attribute: 'disable-morph' })
    public disableMorph: boolean = false

    @query('#button')
    protected readonly buttonElement!: HTMLElement | null

    public override focus() {
        this.buttonElement?.focus()
    }
    public override blur() {
        this.buttonElement?.blur()
    }

    // Focus ring must listen on the host itself, not on the inner <button>.
    // With delegatesFocus:true the browser treats delegation as programmatic
    // focus, so the inner <button> does not reliably receive :focus-visible.
    // The host element DOES get :focus-visible for keyboard navigation, and
    // focusin from the inner element bubbles through the shadow boundary to
    // the host, so the ring's auto-detection works correctly here.
    public override get focusRingControl(): HTMLElement | null { return this }
    public override get rippleControl(): HTMLElement | null { return this.buttonElement }

    constructor() {
        super()
        if(isServer) {
            return
        }
        this.addEventListener('click', this.handleClick.bind(this))
        installKeyboardModalityTracking()
    }

    protected getRenderClasses() {
        return ({
            'container': true,
            [this.variant]: true,
            [this.size]: true,
            [this.width]: true,
            [this.shape]: true,
            'disabled': this.disabled,
            'soft-disabled': this.softDisabled,
            'disable-morph': this.disableMorph,
        })
    }

    public override get focusRingHtmlFor(): string | null {
        return null
    }
    public override get rippleHtmlFor(): string | null {
        return 'button'
    }

    protected override render(): TemplateResult {
        const ariaLabel = this.ariaLabel || this.getAttribute('aria-label')
        const ariaHasPopup = this.ariaHasPopup || this.getAttribute('aria-haspopup')
        const ariaExpanded = this.ariaExpanded || this.getAttribute('aria-expanded')
        const ariaPressed = this.ariaPressed || this.getAttribute('aria-pressed')
        return html`
            <button
                class="${classMap(this.getRenderClasses())}"
                part="container"
                id="button"
                ?disabled=${this.disabled}
                aria-disabled=${this.isDisabledOrSoftDisabled}
                aria-label=${ariaLabel || nothing}
                aria-haspopup=${ariaHasPopup! || nothing}
                aria-expanded=${ariaExpanded! || nothing}
                aria-pressed=${ariaPressed! || nothing}
                @focusin=${this.handleVisualFocusIn}
                @focusout=${this.handleVisualFocusOut}
                @keydown=${this.handleVisualKeyDown}
            >
                ${this.variant === 'outlined' ? this.renderOutline() : nothing}
                ${this.renderIcon()}
                ${this.renderBackground()}
                ${this.renderTouchTarget()}
                ${this.renderRipple()}
                ${this.renderFocusRing()}
            </button>
        `
    }

    protected renderBackground() {
        return html`<span class="background" part="background" aria-hidden="true" ></span>`
    }
    protected renderOutline() {
        return html`<span class="outline" part="outline" aria-hidden="true"></span>`
    }
    protected renderIcon() {
        return html`
            <slot></slot>
        `
    }
    protected renderTouchTarget() {
        return html`<span class="touch-target" part="touch-target" aria-hidden="true"></span>`
    }

    protected async handleClick(e: MouseEvent) {
        if (this.isDisabledOrSoftDisabled) {
            e.stopImmediatePropagation()
            e.preventDefault()
            return
        }
        if(!isActivationClick(e) || !this.buttonElement) {
            return
        }
        await 0
        this.focus()
        dispatchActivationClick(this.buttonElement)
    }

    protected readonly handleVisualFocusIn = () => {
        if (!this.shouldShowKeyboardVisuals()) return

        this.queueKeyboardVisualSync(false)
    }

    protected readonly handleVisualFocusOut = () => {
        queueMicrotask(() => {
            if (this.matches(':focus-within')) return

            this.clearKeyboardVisuals()
        })
    }

    protected readonly handleVisualKeyDown = (event: KeyboardEvent) => {
        if (this.disabled || !KeyboardVisualKeys.has(event.key)) return

        KeyboardInteractionMode = true
        this.queueKeyboardVisualSync(KeyboardPressKeys.has(event.key))
    }

    private shouldShowKeyboardVisuals() {
        return KeyboardInteractionMode || this.matches(':focus-visible') || (this.buttonElement?.matches(':focus-visible') ?? false)
    }

    private queueKeyboardVisualSync(pressRipple: boolean) {
        queueMicrotask(() => {
            if (!this.isConnected || this.disabled || !this.matches(':focus-within')) return
            if (!this.shouldShowKeyboardVisuals()) return

            if (this.focusRingElement && !this.focusRingElement.focused) {
                this.focusRingElement.focused = true
            }

            if (this.rippleElement && !this.rippleElement.focused) {
                this.rippleElement.focused = true
            }

            if (pressRipple && this.rippleElement && !this.rippleElement.pressed) {
                this.rippleElement.action.handleClick()
            }
        })
    }

    private clearKeyboardVisuals() {
        if (this.focusRingElement?.focused) {
            this.focusRingElement.close()
        }

        if (this.rippleElement?.focused) {
            this.rippleElement.focused = false
        }
    }

}
