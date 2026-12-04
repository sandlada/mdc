/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { styleMap } from 'lit/directives/style-map.js'
import { mixinDelegatesAria } from '../../../utils/aria'
import { composeMixin } from '../../../utils/compose-mixin'
import { isReducedMotion, MotionScheme, resolveElementMotionScheme } from '../../../utils/motion'
import {
    mixinSheetDialog,
    readTranslateAxis,
    runSheetAnimation,
    SheetScrimOpacityPeak,
    waitForSheetTransitions,
} from '../../../utils/sheet'
import { mixinElevationOptions } from '../../elevation/elevation-options.mixin'
import { SideSheetStyles } from '../side-sheet.style'
import {
    SideSheetDragController,
    type ISideSheetDragHost,
} from './side-sheet-drag-controller'
import {
    SideSheetDragCommitCloseAnimation,
    SideSheetDragRelocateAnimation,
    SideSheetDragRevealOpenAnimation,
    SideSheetDragSnapBackAnimation,
    SideSheetDragSnapToPeekAnimation,
    SideSheetCloseAnimation,
    SideSheetOpenAnimation,
    type SideSheetAnimation,
} from '../side-sheet.animation'
import {
    SideSheetActionEvent,
    SideSheetCancelEvent,
    SideSheetClosedEvent,
    SideSheetClosingEvent,
    SideSheetDragEndEvent,
    SideSheetOpenedEvent,
    SideSheetOpeningEvent,
    SideSheetRelocateEvent,
    type ISideSheet,
    type ISideSheetActionEventDetail,
    type ISideSheetClosedEventDetail,
    type ISideSheetDragEndEventDetail,
    type ISideSheetRelocateEventDetail,
    type SideSheetCloseReason,
    type SideSheetHandleMode,
    type SideSheetPosition,
    type SideSheetVariant,
} from '../side-sheet.interface'

const readTranslateX = readTranslateAxis('x')

type SideSheetSlotPresenceKey =
    | 'hasHeadline'
    | 'hasContent'
    | 'hasActions'
    | 'hasCloseIcon'
    | 'hasBackIcon'

/**
 * Abstract base for `mdc-side-sheet`. Owns the lifecycle, focus traps,
 * drag controller, and event dispatch. Subclasses define the public tag and the default
 * variant.
 *
 * Open / close motion is WAAPI-driven for the container (its slide does not
 * paint with CSS transitions in the top layer) and CSS-driven for the scrim
 * (`@starting-style` + `allow-discrete`, mirroring the dialog component).
 * The container's transform only paints when the `.open` class is in place
 * BEFORE the native dialog is first shown — see `show()`; this is why the
 * class flip and the dialog promotion are strictly ordered.
 *
 * @version
 * Material Design 3
 *
 * @link
 * https://m3.material.io/components/side-sheets/guidelines
 */
export abstract class BaseSideSheet extends composeMixin(
    mixinDelegatesAria,
    mixinElevationOptions,
    mixinSheetDialog,
)(LitElement) implements ISideSheet, ISideSheetDragHost {

    public static override styles = SideSheetStyles

    @property({ type: String })
    public override variant: SideSheetVariant = 'standard'

    /**
     * Physical edge the sheet docks to. Breaking change vs the former
     * RTL-aware `sheet-edge`: `position` is always physical — `left`
     * anchors to the viewport's left edge in every `dir` context.
     */
    @property({ type: String })
    public position: SideSheetPosition = 'right'

    /**
     * Drag-handle presentation. `open-only` (default) renders the handle on
     * the open sheet and exposes nothing when closed. `peek` keeps a
     * grabbable sliver docked at the edge when closed. `peek` requires
     * `variant='standard'` and `draggable` — throws otherwise.
     */
    @property({ attribute: 'handle-mode' })
    public handleMode: SideSheetHandleMode = 'open-only'

    @property({ type: Number, attribute: 'max-width' })
    public maxWidth: number = 0

    @property({ type: Boolean, attribute: 'show-back-button' })
    public showBackButton: boolean = false

    @property({ type: String, attribute: 'motion-scheme', reflect: true })
    public motionScheme?: MotionScheme

    @state()
    protected hasHeadline: boolean = false

    @state()
    protected hasContent: boolean = false

    @state()
    protected hasActions: boolean = false

    @state()
    protected hasCloseIcon: boolean = false

    @state()
    protected hasBackIcon: boolean = false

    /**
     * True while a `hide()` close transition is in flight; `updated()` must
     * not close the native dialog early (that would snap `display: none`
     * over the running exit transition).
     */
    private closeTransitioning = false

    /**
     * Set while a driver that owns its own entrance motion (`show()`,
     * `dragRevealOpen()`) is flipping `open`, so `updated()` must not start
     * a second one for the same state change.
     */
    private suppressOpenAnimation = false

    @query('dialog')
    protected readonly dialogEl!: HTMLDialogElement | null

    @query('.container')
    protected readonly containerEl!: HTMLElement | null

    @query('.scrim')
    protected readonly scrimEl!: HTMLElement | null

    @query('.handle')
    protected readonly handleEl!: HTMLElement | null

    @query('.close-icon')
    protected readonly closeIconEl!: HTMLElement | null

    public declare ariaLabel: string | null

    private readonly dragController: SideSheetDragController

    public constructor() {
        super()
        this.dragController = new SideSheetDragController(this)
        this.addEventListener(SideSheetDragEndEvent, this.handleDragEnd as EventListener)
    }

    // ── ISideSheetDragHost implementation ───────────────────────────────────
    public containerRef(): HTMLElement | null { return this.containerEl }
    public scrimRef(): HTMLElement | null { return this.scrimEl }
    public handleRef(): HTMLElement | null { return this.handleEl }
    public dragEnabled(): boolean {
        return this.draggable && !this.quick
    }
    public isOpen(): boolean { return this.open }
    public getVariant(): SideSheetVariant { return this.variant }
    public getPosition(): SideSheetPosition { return this.position }
    public getHandleMode(): SideSheetHandleMode { return this.handleMode }
    public peekWidthPx(): number {
        // The token is declared on the dialog (see side-sheet.style.ts);
        // custom properties inherit downwards only, so reading the host
        // would always miss it.
        const raw = getComputedStyle(this.dialogEl ?? this)
            .getPropertyValue('--_peeked-container-width')
        const parsed = parseFloat(raw)
        return Number.isFinite(parsed) ? parsed : 40
    }
    public onDragCleanup(): void {
        if (this.containerEl) {
            this.containerEl.style.removeProperty('transform')
            this.containerEl.style.removeProperty('cursor')
        }
        if (this.handleEl) this.handleEl.style.removeProperty('cursor')
        if (this.scrimEl) this.scrimEl.style.removeProperty('opacity')
        this.removeAttribute('dragged')
    }

    protected getRenderClasses(): Record<string, boolean | string> {
        return {
            'standard'    : this.variant === 'standard',
            'modal'       : this.variant === 'modal',
            'left'        : this.position === 'left',
            'right'       : this.position === 'right',
            'peek'        : this.handleMode === 'peek',
            'draggable'   : this.draggable,
            'open'        : this.open,
            'has-headline': this.hasHeadline,
            'has-content' : this.hasContent,
            'has-actions' : this.hasActions,
            'has-close-icon': this.hasCloseIcon,
            'has-back-icon' : this.hasBackIcon,
            'no-focus-trap': this.noFocusTrap,
            'show-back-button': this.showBackButton,
            'quick'       : this.quick,
        }
    }

    protected override render(): TemplateResult {
        return html`
            <dialog
                class="host ${classMap(this.getRenderClasses())}"
                part="host"
                style=${styleMap(this.maxWidth > 0
                    ? { '--_container-max-width': `${this.maxWidth}px` }
                    : {})}
                .returnValue=${this.returnValue}
                aria-label=${this.ariaLabel || nothing}
                role="dialog"
                @cancel=${this.handleNativeCancel}
                @click=${this.handleHostClick}
                @keydown=${this.handleKeydown}
            >
                ${!this.noFocusTrap ? this.renderFocusTrap('first') : nothing}

                <span class="scrim" part="scrim" aria-hidden="true"></span>

                <div class="container"
                    part="container">
                    ${this.renderElevation()}
                    <span class="peek-grip"
                        aria-hidden="true"
                        @pointerdown=${this.handleHandlePointerDown}></span>
                    <div class="handle"
                        part="handle"
                        @pointerdown=${this.handleHandlePointerDown}>
                        <span class="handle-grip"></span>
                    </div>
                    <header class="headline"
                        part="headline header">
                        ${this.renderHeadlineBackIcon()}
                        <h2 class="headline-label">
                            <slot name="headline"
                                @slotchange=${(e: Event) => this.updateSlotPresence('hasHeadline', e)}></slot>
                        </h2>
                        <button class="close-icon"
                            part="close-button"
                            type="button"
                            aria-label="Close"
                            @click=${this.handleCloseIconClick}>
                            <slot name="close-icon"
                                @slotchange=${(e: Event) => this.updateSlotPresence('hasCloseIcon', e)}>
                                <svg viewBox="0 0 24 24" width="24" height="24"
                                    fill="currentColor" aria-hidden="true">
                                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41
                                        10.59 12 5 17.59 6.41 19 12 13.41 17.59 19
                                        19 17.59 13.41 12z"/>
                                </svg>
                            </slot>
                        </button>
                    </header>

                    <mdc-divider part="divider"></mdc-divider>

                    <div class="content" part="body">
                        <slot @slotchange=${(e: Event) => this.updateSlotPresence('hasContent', e)}></slot>
                    </div>

                    <footer class="actions"
                        part="actions"
                        ?hidden=${!this.hasActions}>
                        <mdc-divider part="divider"></mdc-divider>
                        <div class="actions-row">
                            <slot name="actions"
                                @slotchange=${(e: Event) => this.updateSlotPresence('hasActions', e)}></slot>
                        </div>
                    </footer>
                </div>

                ${!this.noFocusTrap ? this.renderFocusTrap('last') : nothing}
            </dialog>
        `
    }

    protected renderHeadlineBackIcon(): TemplateResult | typeof nothing {
        if (this.variant !== 'modal' || !this.showBackButton) return nothing
        return html`
            <button class="headline-icon"
                part="back-button"
                type="button"
                aria-label="Back"
                @click=${this.handleBackIconClick}>
                <slot name="headline-icon"
                    @slotchange=${(e: Event) => this.updateSlotPresence('hasBackIcon', e)}></slot>
            </button>
        `
    }

    protected override getCancelEventName(): string {
        return SideSheetCancelEvent
    }

    public async show(): Promise<void> {
        if (this.open) return
        const session = ++this.session
        await this.updateComplete
        const dialog = this.dialogEl
        if (!dialog || session !== this.session) return
        const container = this.containerEl
        // Read the enter start offset BEFORE the open state flips:
        //  - dialog still displayed (an exit is mid-flight) -> the live
        //    offset of the running animation;
        //  - dialog closed -> its subtree renders no transform
        //    (display: none), so the closed resting offset comes from the
        //    width token.
        const fromTx = container
            ? (dialog.open
                ? readTranslateX(container)
                : this.readClosedTranslateX())
            : 0
        // Flip the open state BEFORE the dialog is first shown: updated()
        // promotes the native dialog in the same update, so its first
        // rendered frame already carries the `.open` class. Showing the
        // dialog first and flipping the class afterwards makes Chrome stop
        // painting the container's transform for the whole enter (the
        // slide is skipped on right-docked sheets).
        this.suppressOpenAnimation = true
        this.open = true
        await this.updateComplete
        this.suppressOpenAnimation = false
        if (session !== this.session) return
        // `updated()` normally promotes the dialog; guard for flows that
        // bypass it.
        if (!dialog.open) {
            if (this.variant === 'modal') {
                dialog.showModal()
            } else {
                dialog.show()
            }
        }
        await this.playOpenAnimation(container, fromTx)
        if (session !== this.session) return
        this.dispatchEvent(new Event(
            SideSheetOpenedEvent,
            { bubbles: true, composed: true },
        ))
        // Focus the first focusable element after the entrance animation.
        requestAnimationFrame(() => {
            if (!this.noFocusTrap) this.focusFirstInside(this.closeIconEl)
        })
    }

    public override hide = async (): Promise<void> => {
        if (!this.open) return
        const session = ++this.session
        // Cancel any in-flight drag before tearing down; the cleanup
        // releases the inline transform so the live offset is readable.
        this.dragController.cancel()
        this.closeTransitioning = true
        const container = this.containerEl
        // Live offset before the class flip: 0 at rest, or the mid-flight
        // value of an interrupted entrance. The exit slides out from there
        // via WAAPI (see SideSheetOpenAnimation on why not CSS).
        const fromTx = container ? readTranslateX(container) : 0
        this.open = false
        await this.updateComplete
        if (session !== this.session) return
        if (!this.quick && !isReducedMotion(this) && container) {
            const scheme = resolveElementMotionScheme(this, this.motionScheme)
            await Promise.all([
                this.animateSideSheet(
                    SideSheetCloseAnimation(fromTx, this.closedRestTranslateX(), scheme),
                ),
                waitForSheetTransitions(this.dialogEl, this.scrimEl),
            ])
        } else {
            await waitForSheetTransitions(this.dialogEl, this.scrimEl)
        }
        this.closeTransitioning = false
        if (session !== this.session) return
        if (this.handleMode !== 'peek') this.closeDialog()
        this.dispatchEvent(new CustomEvent<ISideSheetClosedEventDetail>(
            SideSheetClosedEvent,
            {
                bubbles: true,
                composed: true,
                detail: {
                    returnValue: this.returnValue,
                    reason: this.lastCloseReason as SideSheetCloseReason,
                },
            },
        ))
        if (!this.noFocusTrap) this.restoreFocus()
    }

    public async close(returnValue?: string): Promise<void> {
        this.returnValue = returnValue ?? ''
        await this.hide()
    }

    /**
     * Relocate the sheet to the given physical edge with a transition.
     * Called by the drag controller on a midline flip (with a hand-over
     * offset for visual continuity) and exposed publicly for programmatic
     * relocation while the sheet is open. Closed sheets swap instantly.
     */
    public async relocate(position: SideSheetPosition): Promise<void> {
        if (position === this.position) return
        const container = this.containerEl
        if (!container || !this.isConnected || this.quick || isReducedMotion(this)) {
            this.position = position
            this.dispatchRelocate(position)
            return
        }
        if (!this.open && this.handleMode !== 'peek') {
            // Closed, nothing exposed — the swap is invisible; skip motion.
            this.position = position
            this.dispatchRelocate(position)
            return
        }

        // Measure the visual rect under the OLD dock before anything moves.
        const viewportWidth = container.ownerDocument.defaultView?.innerWidth
            ?? container.getBoundingClientRect().width
        const rect = container.getBoundingClientRect()
        // Hand-over translation expressed against the NEW dock anchor so
        // the container paints the identical visual rect across the swap.
        const newDockLeft = position === 'left' ? 0 : viewportWidth - rect.width
        const newDx = rect.left - newDockLeft
        const openNow = this.open

        // Freeze the visual position before the anchor class flips: the
        // inline transform overrides the class transform, so no jump. The
        // settle animation then carries it to the new resting state, while
        // the `dragged` attribute keeps CSS transitions suppressed.
        this.cancelAnimations?.abort()
        this.cancelAnimations = new AbortController()
        container.style.setProperty('transform', `translateX(${newDx}px)`)
        // Drop any scrim opacity the drag interpolated in; the CSS class
        // value takes over (restores the modal scrim after relocation).
        if (this.scrimEl) this.scrimEl.style.removeProperty('opacity')
        this.setAttribute('dragged', '')

        this.position = position
        await this.updateComplete
        const scheme = resolveElementMotionScheme(this, this.motionScheme)
        await this.animateSideSheet(openNow
            ? SideSheetDragRelocateAnimation(newDx, scheme)
            : SideSheetDragSnapToPeekAnimation(newDx, this.peekRestTranslateX(), scheme))
        this.endDragSettle(container)
        this.dispatchRelocate(position)
    }

    private dispatchRelocate(position: SideSheetPosition): void {
        this.dispatchEvent(new CustomEvent<ISideSheetRelocateEventDetail>(
            SideSheetRelocateEvent,
            { bubbles: true, composed: true, detail: { position } },
        ))
    }

    // ── Drag-committed close / snap-back / reveal (invoked by drag end) ─────

    public async dragCommittedClose(fromDx?: number): Promise<void> {
        if (!this.open) return
        const scrimCurrent = this.scrimEl
            ? parseFloat(getComputedStyle(this.scrimEl).opacity)
            : 0
        const currentDx = fromDx ?? (this.containerEl
            ? readTranslateX(this.containerEl)
            : 0)
        const container = this.containerEl
        // The `dragged` attribute stays on through the settle animation so
        // CSS transitions never fight the WAAPI painting.
        if (container) container.style.removeProperty('cursor')
        if (this.handleEl) this.handleEl.style.removeProperty('cursor')
        if (this.scrimEl) this.scrimEl.style.removeProperty('opacity')
        this.lastCloseReason = 'drag'
        // Flip the open state first: the underlying class values already
        // match the animation's end keyframes, so dropping the inline
        // transform afterwards cannot flash.
        this.open = false
        await this.updateComplete
        await this.animateSideSheet(
            SideSheetDragCommitCloseAnimation(
                currentDx,
                this.closedRestTranslateX(),
                scrimCurrent,
                resolveElementMotionScheme(this, this.motionScheme),
            ),
        )
        this.endDragSettle(container)
        if (this.handleMode !== 'peek') this.closeDialog()
        this.dispatchEvent(new CustomEvent<ISideSheetClosedEventDetail>(
            SideSheetClosedEvent, {
                bubbles: true,
                composed: true,
                detail: {
                    returnValue: this.returnValue,
                    reason: 'drag',
                },
            },
        ))
        if (!this.noFocusTrap) this.restoreFocus()
    }

    public async dragSnapBack(fromDx?: number): Promise<void> {
        const scrimCurrent = this.scrimEl
            ? parseFloat(getComputedStyle(this.scrimEl).opacity)
            : SheetScrimOpacityPeak
        const currentDx = fromDx ?? (this.containerEl
            ? readTranslateX(this.containerEl)
            : 0)
        const container = this.containerEl
        if (container) container.style.removeProperty('cursor')
        if (this.handleEl) this.handleEl.style.removeProperty('cursor')
        if (this.scrimEl) this.scrimEl.style.removeProperty('opacity')
        await this.animateSideSheet(
            SideSheetDragSnapBackAnimation(
                currentDx,
                scrimCurrent,
                resolveElementMotionScheme(this, this.motionScheme),
            ),
        )
        this.endDragSettle(container)
    }

    /** Snap back to the peek sliver (peek mode, closed sheet). */
    public async dragSnapToPeek(fromDx?: number): Promise<void> {
        const currentDx = fromDx ?? (this.containerEl
            ? readTranslateX(this.containerEl)
            : 0)
        const container = this.containerEl
        if (container) container.style.removeProperty('cursor')
        if (this.handleEl) this.handleEl.style.removeProperty('cursor')
        await this.animateSideSheet(
            SideSheetDragSnapToPeekAnimation(
                currentDx,
                this.peekRestTranslateX(),
                resolveElementMotionScheme(this, this.motionScheme),
            ),
        )
        this.endDragSettle(container)
    }

    /** Commit opening from the peek sliver (peek mode). */
    public async dragRevealOpen(fromDx?: number): Promise<void> {
        const currentDx = fromDx ?? (this.containerEl
            ? readTranslateX(this.containerEl)
            : 0)
        const container = this.containerEl
        if (container) container.style.removeProperty('cursor')
        if (this.handleEl) this.handleEl.style.removeProperty('cursor')
        this.suppressOpenAnimation = true
        this.open = true
        await this.updateComplete
        this.suppressOpenAnimation = false
        await this.animateSideSheet(
            SideSheetDragRevealOpenAnimation(
                currentDx,
                resolveElementMotionScheme(this, this.motionScheme),
            ),
        )
        this.endDragSettle(container)
        this.dispatchEvent(new Event(
            SideSheetOpenedEvent,
            { bubbles: true, composed: true },
        ))
        requestAnimationFrame(() => {
            if (!this.noFocusTrap) this.focusFirstInside(this.closeIconEl)
        })
    }

    /**
     * Finish a drag settle animation: drop the inline transform while CSS
     * transitions are still suppressed by the `dragged` attribute, commit
     * the jump with a reflow, and only then re-enable transitions.
     *
     * Removing the inline transform after re-enabling transitions would
     * change the computed transform (drag offset → class rest value) and
     * start a CSS transition that REPLAYS the whole settle — the sheet
     * visibly settles twice.
     */
    private endDragSettle(container: HTMLElement | null): void {
        if (container) {
            container.style.removeProperty('transform')
            void container.offsetWidth
        }
        this.removeAttribute('dragged')
    }

    /**
     * The container's rendered width in CSS px — capped at the viewport by
     * its `max-width`/`100%` — or the width token while the dialog is not
     * displayed and the rect measures 0.
     */
    private containerWidthPx(): number {
        const rectWidth = this.containerEl?.getBoundingClientRect().width ?? 0
        if (rectWidth > 0) return rectWidth
        const dialog = this.dialogEl
        const raw = dialog
            ? getComputedStyle(dialog)
                .getPropertyValue('--_enabled-container-width')
            : ''
        const parsed = parseFloat(raw)
        return Number.isFinite(parsed) ? parsed : 0
    }

    /**
     * The container's closed resting offset, derived from the rendered
     * width (mirrors the `translateX(...)` of the CSS closed state). Needed
     * because a container inside a `display: none` dialog computes
     * `transform: none`, hiding the closed offset from `readTranslateX`.
     */
    private readClosedTranslateX(): number {
        const width = this.containerWidthPx()
        return this.position === 'left' ? -width : width
    }

    /**
     * The signed peek resting offset of a closed peeked sheet (the sliver
     * offset), resolved against the rendered width so it matches the CSS
     * rest on viewports narrower than the width token.
     */
    private peekRestTranslateX(): number {
        const offset = Math.max(0, this.containerWidthPx() - this.peekWidthPx())
        return this.position === 'left' ? -offset : offset
    }

    /**
     * Signed resting offset a close animation must end on: the peek sliver
     * for `handle-mode="peek"`, the fully docked-out offset otherwise.
     */
    private closedRestTranslateX(): number {
        return this.handleMode === 'peek'
            ? this.peekRestTranslateX()
            : this.readClosedTranslateX()
    }

    private handleDragEnd(event: Event): void {
        const detail = (event as CustomEvent<ISideSheetDragEndEventDetail>).detail
        switch (detail.target) {
            case 'closed':
                void this.dragCommittedClose(detail.dx)
                break
            case 'reveal': {
                const run = async (): Promise<void> => {
                    await this.dragRevealOpen(detail.dx)
                    if (detail.relocateTo && detail.relocateTo !== this.position) {
                        await this.relocate(detail.relocateTo)
                    }
                }
                void run()
                break
            }
            case 'peek':
                void this.dragSnapToPeek(detail.dx)
                break
            case 'relocate':
                void this.relocate(detail.relocateTo ?? this.position)
                break
            case 'open':
            default:
                void this.dragSnapBack(detail.dx)
                break
        }
    }

    private handleHandlePointerDown(event: PointerEvent): void {
        this.dragController.handlePointerDown(event)
    }

    protected override willUpdate(changed: PropertyValues<this>): void {
        if (changed.has('open')) {
            if (this.open) {
                // Reset here (not in show()) so declaratively-opened sheets
                // get the same fresh state.
                this.lastCloseReason = 'programmatic'
                this.previouslyFocused = this.ownerDocument?.activeElement ?? null
                this.dispatchEvent(new Event(
                    SideSheetOpeningEvent,
                    { bubbles: true, composed: true },
                ))
            } else {
                this.dispatchEvent(new Event(
                    SideSheetClosingEvent,
                    { bubbles: true, composed: true },
                ))
            }
        }
        if (changed.has('handleMode')) {
            this.validateHandleMode()
        }
    }

    protected override updated(changed: PropertyValues<this>): void {
        if (!changed.has('open') && !changed.has('handleMode')) return
        // Keep the native dialog lifecycle aligned. `peek` mode keeps the
        // dialog rendered permanently so the sliver stays grabbable;
        // otherwise the dialog follows the open state, and declarative
        // attribute-driven changes that bypass show()/hide() are synced
        // here too. The dialog is shown only AFTER the render that applied
        // the `.open` class: Chrome paints the container's entrance
        // transform only when the first displayed frame is already
        // open-classed (see show()).
        const dialog = this.dialogEl
        if (!dialog) return
        if (this.handleMode === 'peek') {
            const wasDisplayed = dialog.open
            if (!dialog.open) {
                dialog.show()
            }
            if (changed.has('open') && this.open && !this.suppressOpenAnimation) {
                void this.autoOpen(wasDisplayed)
            }
            return
        }
        if (this.open) {
            const wasDisplayed = dialog.open
            if (!dialog.open) {
                if (this.variant === 'modal') {
                    dialog.showModal()
                } else {
                    dialog.show()
                }
            }
            if (changed.has('open') && !this.suppressOpenAnimation) {
                void this.autoOpen(wasDisplayed)
            }
        } else if (dialog.open && !this.closeTransitioning) {
            dialog.close(this.returnValue)
        }
    }

    /**
     * Entrance motion for open-state changes that bypass `show()`
     * (declarative `open` attribute / property assignment). Runs from
     * `updated()`, i.e. AFTER the render that applied the `.open` class,
     * so the dialog's first displayed frame already carries the open
     * state.
     */
    private async autoOpen(wasDisplayed: boolean): Promise<void> {
        const container = this.containerEl
        // Mid-flight exit (dialog still displayed) -> live offset; fresh
        // enter -> token-derived closed resting offset.
        const fromTx = wasDisplayed && container
            ? readTranslateX(container)
            : this.readClosedTranslateX()
        await this.playOpenAnimation(container, fromTx)
        // A declarative close may have interrupted the entrance.
        if (!this.open) return
        this.dispatchEvent(new Event(
            SideSheetOpenedEvent,
            { bubbles: true, composed: true },
        ))
        requestAnimationFrame(() => {
            if (!this.noFocusTrap) this.focusFirstInside(this.closeIconEl)
        })
    }

    /**
     * Run the entrance motion: the container is WAAPI-driven (see
     * SideSheetOpenAnimation) while the scrim's CSS transition is awaited
     * through `waitForSheetTransitions`.
     */
    private async playOpenAnimation(
        container: HTMLElement | null,
        fromTx: number,
    ): Promise<void> {
        if (!this.quick && !isReducedMotion(this) && container) {
            const scheme = resolveElementMotionScheme(this, this.motionScheme)
            await Promise.all([
                this.animateSideSheet(SideSheetOpenAnimation(fromTx, scheme)),
                waitForSheetTransitions(this.dialogEl, this.scrimEl),
            ])
        } else {
            await waitForSheetTransitions(this.dialogEl, this.scrimEl)
        }
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        this.validateHandleMode()
    }

    private validateHandleMode(): void {
        if (this.handleMode !== 'peek') return
        if (this.variant !== 'standard') {
            throw new Error(
                'mdc-side-sheet: handle-mode="peek" requires variant="standard" — a peeked sliver cannot co-exist with a blocking scrim.'
            )
        }
        if (!this.draggable) {
            throw new Error(
                'mdc-side-sheet: handle-mode="peek" requires draggable — the sliver exists only to be dragged.'
            )
        }
    }

    public override disconnectedCallback(): void {
        super.disconnectedCallback()
        this.dragController.cancel()
        this.closeDialog()
    }

    private async animateSideSheet(animation: SideSheetAnimation): Promise<void> {
        this.cancelAnimations?.abort()
        this.cancelAnimations = new AbortController()
        await runSheetAnimation({
            container: this.containerEl,
            scrim: this.scrimEl,
            isModal: this.variant === 'modal',
            quick: this.quick || isReducedMotion(this),
            animation,
            signal: this.cancelAnimations.signal,
        })
    }

    private updateSlotPresence(key: SideSheetSlotPresenceKey, event: Event): void {
        const slot = event.target as HTMLSlotElement
        this[key] = slot.assignedElements({ flatten: true }).length > 0
    }

    private handleKeydown(_event: KeyboardEvent): void {
        // The native `cancel` event on `<dialog>` already handles Esc.
        // This handler is reserved for future hotkeys (e.g., Ctrl+W) and is
        // intentionally a no-op in v1.
    }

    private handleCloseIconClick(_event: MouseEvent): void {
        this.dispatchEvent(new CustomEvent<ISideSheetActionEventDetail>(
            SideSheetActionEvent,
            { bubbles: true, composed: true, detail: { source: 'close' } },
        ))
        this.lastCloseReason = 'close-button'
        void this.hide()
    }

    private handleBackIconClick(_event: MouseEvent): void {
        this.dispatchEvent(new CustomEvent<ISideSheetActionEventDetail>(
            SideSheetActionEvent,
            { bubbles: true, composed: true, detail: { source: 'back' } },
        ))
        this.lastCloseReason = 'back-button'
        void this.hide()
    }
}
