/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { Duration, Easing } from '@sandlada/mdk'
import { html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { customElement, property, query, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import type { AriaMixinStrict } from '../../utils/aria/aria'
import { mixinDelegatesAria } from '../../utils/aria/delegate'
import { composeMixin } from '../../utils/compose-mixin/compose-mixin'
import { cancelTrackedAnimations, isReducedMotion } from '../../utils/motion'
import {
    BackdropDismissReasons,
    type IMDCBackdrop,
    type IMDCBackdropCloseDetail,
} from './backdrop.interface'
import { BackdropStyles } from './backdrop.style'

const BooleanTrueDefaultConverter = {
    fromAttribute(value: string | null): boolean {
        return value !== 'false'
    },
    toAttribute(value: boolean): string | null {
        return value ? null : 'false'
    },
}

interface IScrollLockRecord {
    count: number
    previousOverflow: string
}

const ScrollLockRegistry = new WeakMap<Document, IScrollLockRecord>()

const DefaultEnterDuration = Duration.Medium1.Value
const DefaultExitDuration = Duration.Short4.Value
const DefaultEnterEasing = Easing.StandardDecelerate.ToCSSValue()
const DefaultExitEasing = Easing.StandardAccelerate.ToCSSValue()
const DefaultScrimOpacity = 0.32

const parseCssDurationMs = (raw: string, fallback: number): number => {
    const trimmed = raw.trim()
    if (!trimmed) return fallback
    if (trimmed.endsWith('ms')) {
        const value = Number.parseFloat(trimmed)
        return Number.isFinite(value) && value >= 0 ? value : fallback
    }
    if (trimmed.endsWith('s')) {
        const value = Number.parseFloat(trimmed) * 1000
        return Number.isFinite(value) && value >= 0 ? value : fallback
    }
    const value = Number.parseFloat(trimmed)
    return Number.isFinite(value) && value >= 0 ? value : fallback
}

const parseCssOpacity = (raw: string, fallback: number): number => {
    const value = Number.parseFloat(raw.trim())
    return Number.isFinite(value) && value >= 0 && value <= 1 ? value : fallback
}

/**
 * Standalone Material Design 3 Backdrop overlay component.
 *
 * Displays a full-viewport scrim (or invisible click-capture layer) with centered
 * slotted content such as a loading indicator, progress spinner, or custom floating
 * overlay. Supports Top Layer promotion (`popover="manual"`), scroll locking,
 * optional backdrop blur, WAAPI enter/exit animations, and Escape / scrim-click dismissal.
 *
 * @element mdc-backdrop
 * @slot - Centered overlay content (e.g. `<mdc-loading-indicator>` or custom surface).
 *
 * @fires open - Cancelable event dispatched before the backdrop opens.
 * @fires opened - Dispatched after the backdrop finishes opening.
 * @fires close - Cancelable event dispatched before the backdrop closes.
 * @fires closed - Dispatched after the backdrop finishes closing.
 *
 * @csspart overlay - The full-viewport backdrop container.
 * @csspart scrim - The translucent (or invisible) scrim layer behind the content.
 * @csspart content - The centered wrapper around the default slot.
 */
@customElement('mdc-backdrop')
export class MDCBackdrop extends composeMixin(mixinDelegatesAria)(LitElement) implements IMDCBackdrop {
    public static override styles = BackdropStyles

    @property({ type: Boolean, noAccessor: true })
    public get open(): boolean {
        return this.isOpen
    }
    public set open(value: boolean) {
        const next = Boolean(value)
        if (next === this.isOpen) return
        const prev = this.isOpen
        this.isOpen = next
        this.syncOpenAttribute(next)
        this.requestUpdate('open', prev)
        if (next) {
            if (this.isConnected) {
                void this.show()
            }
        } else if (this.mounted && !this.closing) {
            void this.hide(BackdropDismissReasons.Programmatic)
        }
    }

    @property({ type: Boolean, reflect: true })
    public invisible: boolean = false

    @property({ type: Boolean, reflect: true })
    public blurred: boolean = false

    @property({ converter: BooleanTrueDefaultConverter, reflect: true })
    public dismissible: boolean = true

    @property({ converter: BooleanTrueDefaultConverter, reflect: true, attribute: 'dismiss-on-escape' })
    public dismissOnEscape: boolean = true

    @property({ converter: BooleanTrueDefaultConverter, reflect: true, attribute: 'lock-scroll' })
    public lockScroll: boolean = true

    @property({ type: Boolean, reflect: true })
    public quick: boolean = false

    @property({ converter: BooleanTrueDefaultConverter, reflect: true, attribute: 'top-layer' })
    public topLayer: boolean = true

    @state()
    private mounted: boolean = false

    @state()
    private closing: boolean = false

    @query('.overlay')
    private readonly overlayElement!: HTMLElement | null

    @query('.scrim')
    private readonly scrimElement!: HTMLElement | null

    @query('.content')
    private readonly contentElement!: HTMLElement | null

    private readonly activeAnimations = new Set<Animation>()
    private isOpen: boolean = false
    private lifecycleToken: number = 0
    private scrollLocked: boolean = false
    private escapeListening: boolean = false

    public override connectedCallback(): void {
        super.connectedCallback()
        if (this.isOpen && !this.mounted) {
            void this.show()
        }
    }

    public override disconnectedCallback(): void {
        super.disconnectedCallback()
        this.lifecycleToken += 1
        cancelTrackedAnimations(this.activeAnimations)
        this.detachEscapeListener()
        this.releaseScrollLock()
        this.tryHidePopover()
        this.mounted = false
        this.closing = false
    }

    protected override updated(changedProperties: PropertyValues<this>): void {
        super.updated(changedProperties)

        if (changedProperties.has('lockScroll') && this.mounted && !this.closing) {
            if (this.lockScroll) {
                this.acquireScrollLock()
            } else {
                this.releaseScrollLock()
            }
        }

        if (changedProperties.has('topLayer') && this.mounted && !this.closing) {
            if (this.topLayer) {
                this.tryShowPopover()
            } else {
                this.tryHidePopover()
            }
        }
    }

    private syncOpenAttribute(open: boolean): void {
        if (open) {
            if (!this.hasAttribute('open')) {
                this.setAttribute('open', '')
            }
        } else if (this.hasAttribute('open')) {
            this.removeAttribute('open')
        }
    }

    private setOpenState(open: boolean): void {
        if (this.isOpen === open) return
        const prev = this.isOpen
        this.isOpen = open
        this.syncOpenAttribute(open)
        this.requestUpdate('open', prev)
    }

    public async show(): Promise<void> {
        if (this.mounted && !this.closing) return

        const openEvent = new CustomEvent<void>('open', {
            bubbles: true,
            composed: true,
            cancelable: true,
        })
        if (!this.dispatchEvent(openEvent)) {
            this.setOpenState(false)
            return
        }

        const token = ++this.lifecycleToken
        cancelTrackedAnimations(this.activeAnimations)

        this.mounted = true
        this.closing = false
        this.setOpenState(true)

        await this.updateComplete
        if (token !== this.lifecycleToken) return

        if (this.topLayer) {
            this.tryShowPopover()
        }
        this.attachEscapeListener()
        if (this.lockScroll) {
            this.acquireScrollLock()
        }

        await this.runEnterAnimation()
        if (token !== this.lifecycleToken) return

        this.dispatchEvent(new CustomEvent<void>('opened', {
            bubbles: true,
            composed: true,
        }))
    }

    public async hide(reason: BackdropDismissReasons = BackdropDismissReasons.Programmatic): Promise<void> {
        if (!this.mounted && !this.isOpen) return
        if (this.closing) return

        const closeEvent = new CustomEvent<IMDCBackdropCloseDetail>('close', {
            bubbles: true,
            composed: true,
            cancelable: true,
            detail: { reason },
        })
        if (!this.dispatchEvent(closeEvent)) {
            this.setOpenState(true)
            return
        }

        const token = ++this.lifecycleToken
        cancelTrackedAnimations(this.activeAnimations)
        this.detachEscapeListener()

        if (!this.quick && !isReducedMotion()) {
            this.closing = true
            await this.updateComplete
            if (token !== this.lifecycleToken) return

            await this.runExitAnimation()
            if (token !== this.lifecycleToken) return
        }

        this.mounted = false
        this.closing = false
        this.setOpenState(false)

        await this.updateComplete
        if (token !== this.lifecycleToken) return

        cancelTrackedAnimations(this.activeAnimations)
        this.tryHidePopover()
        this.releaseScrollLock()

        this.dispatchEvent(new CustomEvent<IMDCBackdropCloseDetail>('closed', {
            bubbles: true,
            composed: true,
            detail: { reason },
        }))
    }

    public async toggle(): Promise<void> {
        if (this.mounted && !this.closing) {
            await this.hide(BackdropDismissReasons.Programmatic)
        } else {
            await this.show()
        }
    }

    protected getRenderClasses(): Record<string, boolean> {
        return {
            'overlay': true,
            'mounted': this.mounted,
            'closing': this.closing,
        }
    }

    protected override render(): TemplateResult {
        const resolvedAriaLabel = (this as AriaMixinStrict).ariaLabel || this.getAttribute('aria-label') || ''
        const isVisible = this.mounted && !this.closing
        return html`
            <div
                class=${classMap(this.getRenderClasses())}
                part="overlay"
                popover=${this.topLayer ? 'manual' : nothing}
                role=${resolvedAriaLabel ? 'dialog' : 'presentation'}
                aria-modal=${resolvedAriaLabel && isVisible ? 'true' : nothing}
                aria-label=${resolvedAriaLabel || nothing}
                aria-hidden=${isVisible ? 'false' : 'true'}
                ?hidden=${!this.mounted}
                ?inert=${!isVisible}
                @click=${this.handleOverlayClick}
            >
                <div class="scrim" part="scrim" aria-hidden="true"></div>
                <div class="content" part="content">
                    <slot></slot>
                </div>
            </div>
        `
    }

    private handleOverlayClick = (event: MouseEvent): void => {
        if (!this.dismissible || this.closing || !this.mounted) return
        const content = this.contentElement
        if (content) {
            const path = typeof event.composedPath === 'function' ? event.composedPath() : []
            if (path.includes(content)) return
            const target = event.target as Node | null
            if (target && content.contains(target)) return
        }
        void this.hide(BackdropDismissReasons.BackdropClick)
    }

    private handleDocumentKeydown = (event: KeyboardEvent): void => {
        if (event.key !== 'Escape') return
        if (!this.dismissOnEscape || !this.mounted || this.closing) return
        if (event.defaultPrevented) return
        event.preventDefault()
        void this.hide(BackdropDismissReasons.Escape)
    }

    private attachEscapeListener(): void {
        if (this.escapeListening) return
        const doc = this.ownerDocument
        if (!doc) return
        doc.addEventListener('keydown', this.handleDocumentKeydown)
        this.escapeListening = true
    }

    private detachEscapeListener(): void {
        if (!this.escapeListening) return
        const doc = this.ownerDocument
        doc?.removeEventListener('keydown', this.handleDocumentKeydown)
        this.escapeListening = false
    }

    private acquireScrollLock(): void {
        if (this.scrollLocked) return
        const doc = this.ownerDocument
        if (!doc?.documentElement) return
        const existing = ScrollLockRegistry.get(doc)
        if (existing) {
            existing.count += 1
        } else {
            ScrollLockRegistry.set(doc, {
                count: 1,
                previousOverflow: doc.documentElement.style.overflow,
            })
            doc.documentElement.style.overflow = 'hidden'
        }
        this.scrollLocked = true
    }

    private releaseScrollLock(): void {
        if (!this.scrollLocked) return
        this.scrollLocked = false
        const doc = this.ownerDocument
        if (!doc?.documentElement) return
        const existing = ScrollLockRegistry.get(doc)
        if (!existing) return
        existing.count -= 1
        if (existing.count <= 0) {
            doc.documentElement.style.overflow = existing.previousOverflow
            ScrollLockRegistry.delete(doc)
        }
    }

    private tryShowPopover(): void {
        const overlay = this.overlayElement
        if (!overlay || typeof overlay.showPopover !== 'function') return
        try {
            if (!overlay.matches(':popover-open')) {
                overlay.showPopover()
            }
        } catch {
            // Environments without full Top Layer support or already-open popovers.
        }
    }

    private tryHidePopover(): void {
        const overlay = this.overlayElement
        if (!overlay || typeof overlay.hidePopover !== 'function') return
        try {
            if (overlay.matches(':popover-open')) {
                overlay.hidePopover()
            }
        } catch {
            // Environments without full Top Layer support or already-closed popovers.
        }
    }

    private readMotionTiming(mode: 'enter' | 'exit'): { duration: number; easing: string; scrimOpacity: number } {
        const defaultDuration = mode === 'enter' ? DefaultEnterDuration : DefaultExitDuration
        const defaultEasing = mode === 'enter' ? DefaultEnterEasing : DefaultExitEasing
        if (typeof getComputedStyle !== 'function') {
            return {
                duration: defaultDuration,
                easing: defaultEasing,
                scrimOpacity: this.invisible ? 0 : DefaultScrimOpacity,
            }
        }

        const hostStyle = getComputedStyle(this)
        const durationToken = mode === 'enter'
            ? hostStyle.getPropertyValue('--_enabled-enter-duration')
            : hostStyle.getPropertyValue('--_enabled-exit-duration')
        const easingToken = mode === 'enter'
            ? hostStyle.getPropertyValue('--_enabled-enter-easing')
            : hostStyle.getPropertyValue('--_enabled-exit-easing')
        const scrimOpacityToken = this.scrimElement
            ? getComputedStyle(this.scrimElement).opacity
            : hostStyle.getPropertyValue('--_enabled-scrim-opacity')

        return {
            duration: parseCssDurationMs(durationToken, defaultDuration),
            easing: easingToken.trim() || defaultEasing,
            scrimOpacity: this.invisible ? 0 : parseCssOpacity(scrimOpacityToken, DefaultScrimOpacity),
        }
    }

    private async runEnterAnimation(): Promise<void> {
        if (this.quick || isReducedMotion()) return
        const scrim = this.scrimElement
        const content = this.contentElement
        const { duration, easing, scrimOpacity } = this.readMotionTiming('enter')
        if (duration <= 0) return

        const animations: Animation[] = []
        if (scrim && !this.invisible && typeof scrim.animate === 'function') {
            animations.push(scrim.animate(
                [{ opacity: 0 }, { opacity: scrimOpacity }],
                { duration, easing, fill: 'none' },
            ))
        }
        if (content && typeof content.animate === 'function') {
            animations.push(content.animate(
                [{ opacity: 0 }, { opacity: 1 }],
                { duration, easing, fill: 'none' },
            ))
        }

        await this.awaitAnimations(animations, false)
    }

    private async runExitAnimation(): Promise<void> {
        if (this.quick || isReducedMotion()) return
        const scrim = this.scrimElement
        const content = this.contentElement
        const { duration, easing, scrimOpacity } = this.readMotionTiming('exit')
        if (duration <= 0) return

        const animations: Animation[] = []
        if (scrim && !this.invisible && typeof scrim.animate === 'function') {
            animations.push(scrim.animate(
                [{ opacity: scrimOpacity }, { opacity: 0 }],
                { duration, easing, fill: 'forwards' },
            ))
        }
        if (content && typeof content.animate === 'function') {
            animations.push(content.animate(
                [{ opacity: 1 }, { opacity: 0 }],
                { duration, easing, fill: 'forwards' },
            ))
        }

        await this.awaitAnimations(animations, true)
    }

    private async awaitAnimations(animations: Animation[], retainOnFinish: boolean): Promise<void> {
        if (animations.length === 0) return
        for (const anim of animations) {
            this.activeAnimations.add(anim)
            const cleanup = () => this.activeAnimations.delete(anim)
            anim.addEventListener('cancel', cleanup, { once: true })
            if (!retainOnFinish) {
                anim.addEventListener('finish', cleanup, { once: true })
            }
        }
        await Promise.allSettled(animations.map((anim) => anim.finished))
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'mdc-backdrop': MDCBackdrop
    }
}
