/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, isServer, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { styleMap } from 'lit/directives/style-map.js'
import { composeMixin } from '../../../utils/compose-mixin'
import { mixinDelegatesAria } from '../../../utils/aria'
import { isReducedMotion, MotionScheme, resolveElementMotionScheme } from '../../../utils/motion'
import {
    mixinSheetDialog,
    readTranslateAxis,
    runSheetAnimation,
    SheetScrimOpacityPeak,
    type SheetAnimation,
} from '../../../utils/sheet'
import { mixinElevationOptions } from '../../elevation/elevation-options.mixin'
import { BottomSheetStyles } from '../bottom-sheet.style'
import {
    BottomSheetDragController,
    type IBottomSheetDragHost,
} from './bottom-sheet-drag-controller'
import { resolveBottomSheetDetentMetrics } from './bottom-sheet-metrics'
import {
    BottomSheetDefaultCloseAnimation,
    BottomSheetDefaultOpenAnimation,
    BottomSheetDetentChangeAnimation,
    BottomSheetDragCommitCloseAnimation,
    BottomSheetDragSnapBackAnimation,
} from '../bottom-sheet.animation'
import {
    BottomSheetCancelEvent,
    BottomSheetClosedEvent,
    BottomSheetClosingEvent,
    BottomSheetDragEndEvent,
    BottomSheetOpenedEvent,
    BottomSheetOpeningEvent,
    BottomSheetStateChangeEvent,
    BottomSheetStates,
    type BottomSheetCloseReason,
    type BottomSheetDetent,
    type BottomSheetState,
    type BottomSheetStateChangeSource,
    type BottomSheetVariant,
    type IBottomSheet,
    type IBottomSheetClosedEventDetail,
    type IBottomSheetDragEndEventDetail,
    type IBottomSheetStateChangeEventDetail,
} from '../bottom-sheet.interface'

const ReadTranslateY = readTranslateAxis('y')

/**
 * Abstract base for `mdc-bottom-sheet`. Owns the unified 3-state lifecycle,
 * focus traps, drag controller, and event dispatch. Subclasses define the
 * public tag and the default variant.
 *
 * @version
 * Material Design 3
 *
 * @link
 * https://m3.material.io/components/bottom-sheets/overview
 */
export abstract class BaseBottomSheet extends composeMixin(
    mixinSheetDialog,
    mixinDelegatesAria,
    mixinElevationOptions,
)(LitElement) implements IBottomSheet, IBottomSheetDragHost {

    public static override styles = BottomSheetStyles

    @property({ type: String })
    public override variant: BottomSheetVariant = 'modal'

    @property({ type: String })
    public detent: BottomSheetDetent = 'peek'

    @property({ type: String, reflect: true })
    public state: BottomSheetState = BottomSheetStates.Closed

    /**
     * Hide the visual drag-handle bar. The handle element stays in the
     * shadow DOM so swipe-to-dismiss continues to work from its position.
     */
    @property({ type: Boolean, attribute: 'hide-drag-handle' })
    public hideDragHandle: boolean = false

    @property({ type: Number, attribute: 'max-height' })
    public maxHeight: number = 0

    @property({ type: String, attribute: 'motion-scheme', reflect: true })
    public motionScheme?: MotionScheme

    @state()
    protected hasHeader: boolean = false

    @state()
    protected hasContent: boolean = false

    @state()
    private sheetOffsetY: number = 0

    @query('dialog')
    protected readonly dialogEl!: HTMLDialogElement | null

    @query('.container')
    protected readonly containerEl!: HTMLElement | null

    @query('.header')
    protected readonly headerEl!: HTMLElement | null

    @query('.drag-handle')
    protected readonly dragHandleEl!: HTMLElement | null

    @query('.scrim')
    protected readonly scrimEl!: HTMLElement | null

    public declare ariaLabel: string | null

    private readonly dragController: BottomSheetDragController
    private isProgrammaticHide = false
    private lastCommittedState: BottomSheetState = BottomSheetStates.Closed
    private activeTransitionTarget: BottomSheetState | null = null
    private resizeObserver?: ResizeObserver

    public constructor() {
        super()
        this.dragController = new BottomSheetDragController(this)
        this.addEventListener(BottomSheetDragEndEvent, this.handleDragEnd as EventListener)
    }

    public override disconnectedCallback(): void {
        super.disconnectedCallback()
        this.disconnectResizeObserver()
    }

    // ── IBottomSheetDragHost implementation ─────────────────────────────────
    public dragHandleRef(): HTMLElement | null { return this.dragHandleEl }
    public containerRef(): HTMLElement | null { return this.containerEl }
    public headerRef(): HTMLElement | null { return this.headerEl }
    public scrimRef(): HTMLElement | null { return this.scrimEl }
    public enabled(): boolean {
        return this.open
            && this.draggable
            && !this.quick
    }
    public getVariant(): BottomSheetVariant { return this.variant }
    public getRestingDetent(): BottomSheetDetent { return this.detent }
    public hasHeaderContent(): boolean { return this.hasHeader }
    public hasBodyContent(): boolean { return this.hasContent }
    public getMaxHeight(): number { return this.maxHeight }

    public interruptTransition(): number {
        const computedY = this.containerEl ? ReadTranslateY(this.containerEl) : 0
        const currentY = Math.abs(computedY) > 0.5 ? computedY : this.sheetOffsetY
        this.cancelAnimations?.abort()
        ++this.session
        this.activeTransitionTarget = null
        return currentY
    }

    protected override getCancelEventName(): string {
        return BottomSheetCancelEvent
    }

    protected override getFocusableElements(): HTMLElement[] {
        const selector = 'a[href], button, textarea, input, select, [tabindex]:not([tabindex="-1"])'
        const shadowFocusable = super.getFocusableElements()
        const lightCandidates = this.querySelectorAll<HTMLElement>(selector)
        const isClippedPeek = this.state === BottomSheetStates.Peek && this.sheetOffsetY > 0
        const lightFocusable = Array.from(lightCandidates).filter(
            (el) => !el.hasAttribute('disabled')
                && el.getAttribute('aria-hidden') !== 'true'
                && (!isClippedPeek || el.closest('[slot="header"]') !== null),
        )
        return [...shadowFocusable, ...lightFocusable]
    }

    protected getRenderClasses(): Record<string, boolean | string> {
        return {
            'standard'          : this.variant === 'standard',
            'modal'             : this.variant === 'modal',
            [`detent-${this.detent}`]: true,
            'has-peek-offset'   : this.detent === 'peek' && this.sheetOffsetY > 0,
            'has-header'        : this.hasHeader,
            'has-content'       : this.hasContent,
            'no-focus-trap'     : this.noFocusTrap,
            'quick'             : this.quick,
            'drag-handle-hidden': this.hideDragHandle,
        }
    }

    protected override render(): TemplateResult {
        const isModal = this.variant === 'modal'
        return html`
            <dialog
                class="host ${classMap(this.getRenderClasses())}"
                part="host"
                style=${styleMap({ '--_sheet-offset-y': `${this.sheetOffsetY}px` })}
                .returnValue=${this.returnValue}
                aria-label=${this.ariaLabel || nothing}
                role="dialog"
                @cancel=${this.handleNativeCancel}
                @click=${this.handleHostClick}
                @keydown=${this.handleKeydown}
            >
                ${isModal && !this.noFocusTrap ? this.renderFocusTrap('first') : nothing}

                <span class="scrim" part="scrim" aria-hidden="true"></span>

                <div
                    class="container"
                    part="container"
                    style=${styleMap(this.maxHeight > 0
                        ? { 'max-height': `${this.maxHeight}px` }
                        : {})}
                >
                    ${this.renderElevation()}
                    <div
                        class="drag-handle"
                        part="drag-handle handle"
                        aria-hidden="true"
                        @pointerdown=${this.handleDragHandlePointerDown}
                    >
                        <div class="drag-handle-bar"></div>
                    </div>
                    <header class="header" part="header">
                        <slot name="header" @slotchange=${this.handleHeaderSlotChange}></slot>
                    </header>
                    <div class="content" part="content body">
                        <slot @slotchange=${this.handleContentSlotChange}></slot>
                    </div>
                </div>

                ${isModal && !this.noFocusTrap ? this.renderFocusTrap('last') : nothing}
            </dialog>
        `
    }

    // ── Lifecycle: open / close / transitionTo ──────────────────────────────

    public async show(detent?: BottomSheetDetent): Promise<void> {
        const targetState = detent ?? this.detent
        await this.transitionTo(targetState, 'programmatic')
    }

    public override hide = async (): Promise<void> => {
        if (!this.open && this.state === BottomSheetStates.Closed) return
        const reason = this.lastCloseReason === 'escape' || this.lastCloseReason === 'scrim' || this.lastCloseReason === 'drag'
            ? this.lastCloseReason
            : 'programmatic'
        await this.transitionTo(BottomSheetStates.Closed, reason)
    }

    public async close(returnValue?: string): Promise<void> {
        this.returnValue = returnValue ?? ''
        this.lastCloseReason = 'programmatic'
        await this.hide()
    }

    public async transitionTo(
        target: BottomSheetState,
        source: BottomSheetStateChangeSource = 'programmatic',
        fromY?: number,
        fromScrim?: number,
    ): Promise<void> {
        if (
            target === this.lastCommittedState
            && this.activeTransitionTarget === null
            && this.open === (target !== BottomSheetStates.Closed)
        ) {
            return
        }

        const currentSession = ++this.session
        const previousState = this.lastCommittedState
        const wasClosed = previousState === BottomSheetStates.Closed
            || this.activeTransitionTarget === BottomSheetStates.Closed

        const computedY = this.containerEl ? ReadTranslateY(this.containerEl) : 0
        const liveY = Math.abs(computedY) > 0.5 ? computedY : this.sheetOffsetY
        const startY = fromY ?? (wasClosed
            ? (this.containerEl?.getBoundingClientRect().height || 0)
            : liveY)
        const startScrim = fromScrim ?? (wasClosed
            ? 0
            : (this.scrimEl
                ? (parseFloat(getComputedStyle(this.scrimEl).opacity) || SheetScrimOpacityPeak)
                : SheetScrimOpacityPeak))

        this.activeTransitionTarget = target
        this.cancelAnimations?.abort()

        if (target === BottomSheetStates.Closed) {
            this.dragController.cancel()
            this.isProgrammaticHide = true
            this.state = BottomSheetStates.Closed
            this.open = false
            await this.updateComplete
            this.isProgrammaticHide = false
            if (this.session !== currentSession || this.state !== BottomSheetStates.Closed) return

            const scheme = resolveElementMotionScheme(this, this.motionScheme)
            const closeAnim = fromY !== undefined
                ? BottomSheetDragCommitCloseAnimation(startY, startScrim, scheme)
                : BottomSheetDefaultCloseAnimation(startY, startScrim, scheme)
            await this.animateSheet(closeAnim)
            if (this.session !== currentSession || this.state !== BottomSheetStates.Closed) return

            this.closeDialog()
            this.disconnectResizeObserver()
            this.sheetOffsetY = 0
            this.lastCommittedState = BottomSheetStates.Closed
            this.activeTransitionTarget = null
            this.dispatchClosedEvent(this.lastCloseReason as BottomSheetCloseReason)
            this.dispatchStateChangeEvent(previousState, BottomSheetStates.Closed, source)
            if (!this.noFocusTrap && this.variant === 'modal') this.restoreFocus()
            return
        }

        this.state = target
        this.detent = target
        this.open = true
        await this.updateComplete
        if (this.session !== currentSession || this.state !== target) return

        if (wasClosed) {
            this.openDialog()
        }

        const targetY = target === BottomSheetStates.Peek ? this.measureDeltaH() : 0
        this.sheetOffsetY = targetY
        this.dialogEl?.style.setProperty('--_sheet-offset-y', `${targetY}px`)

        if (target === BottomSheetStates.Peek) {
            this.observeContainerResize()
        } else {
            this.disconnectResizeObserver()
        }

        const scheme = resolveElementMotionScheme(this, this.motionScheme)
        const animation = wasClosed
            ? BottomSheetDefaultOpenAnimation(targetY, '100%', startScrim, scheme)
            : (fromY !== undefined
                ? BottomSheetDragSnapBackAnimation(startY, targetY, startScrim, scheme)
                : BottomSheetDetentChangeAnimation(startY, targetY, startScrim, scheme))

        await this.animateSheet(animation)
        if (this.session !== currentSession || this.state !== target) return

        this.lastCommittedState = target
        this.activeTransitionTarget = null

        if (wasClosed) {
            this.dispatchEvent(new Event(BottomSheetOpenedEvent, {
                bubbles: true,
                composed: true,
            }))
            requestAnimationFrame(() => {
                if (this.session === currentSession && this.open && this.variant === 'modal' && !this.noFocusTrap) {
                    this.focusFirstInside()
                }
            })
        }

        this.dispatchStateChangeEvent(previousState, target, source)
    }

    private measureDeltaH(): number {
        const containerHeight = this.containerEl
            ? this.containerEl.getBoundingClientRect().height
            : 0
        const measuredHeaderAndHandle = this.headerEl && this.dragHandleEl
            ? this.dragHandleEl.getBoundingClientRect().height + this.headerEl.getBoundingClientRect().height
            : 0
        const headerAndHandleHeight = measuredHeaderAndHandle > 0
            ? measuredHeaderAndHandle
            : undefined
        const metrics = resolveBottomSheetDetentMetrics({
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
            containerHeight,
            multiDetent: this.hasHeader && this.hasContent,
            detent: this.detent,
            headerAndHandleHeight,
            maxHeight: this.maxHeight,
        })
        return metrics.deltaH
    }

    private openDialog(): void {
        const dialog = this.dialogEl
        if (!dialog || dialog.open) return
        if (this.variant === 'modal') {
            dialog.showModal()
        } else {
            dialog.show()
        }
    }

    private dispatchClosedEvent(reason: BottomSheetCloseReason): void {
        this.dispatchEvent(new CustomEvent<IBottomSheetClosedEventDetail>(
            BottomSheetClosedEvent, {
                bubbles: true,
                composed: true,
                detail: {
                    returnValue: this.returnValue,
                    reason,
                },
            },
        ))
    }

    private dispatchStateChangeEvent(
        previousState: BottomSheetState,
        state: BottomSheetState,
        source: BottomSheetStateChangeSource,
    ): void {
        if (previousState === state) return
        this.dispatchEvent(new CustomEvent<IBottomSheetStateChangeEventDetail>(
            BottomSheetStateChangeEvent, {
                bubbles: true,
                composed: true,
                detail: {
                    previousState,
                    state,
                    source,
                },
            },
        ))
    }

    // ── Drag cleanup ────────────────────────────────────────────────────────

    private onDragCleanup(): void {
        if (this.containerEl) {
            this.containerEl.style.removeProperty('transform')
            this.containerEl.style.removeProperty('cursor')
        }
        if (this.scrimEl) {
            this.scrimEl.style.removeProperty('opacity')
        }
        this.removeAttribute('touch-action')
        this.removeAttribute('dragged-upward')
    }

    // ── ResizeObserver for peek offset ──────────────────────────────────────

    private observeContainerResize(): void {
        if (this.resizeObserver || typeof ResizeObserver === 'undefined' || !this.containerEl) return
        this.resizeObserver = new ResizeObserver(() => {
            if (this.state === BottomSheetStates.Peek && this.activeTransitionTarget === null) {
                this.sheetOffsetY = this.measureDeltaH()
            }
        })
        this.resizeObserver.observe(this.containerEl)
    }

    private disconnectResizeObserver(): void {
        this.resizeObserver?.disconnect()
        this.resizeObserver = undefined
    }

    // ── willUpdate / updated: bidirectional sync ────────────────────────────

    protected override willUpdate(changed: PropertyValues<this>): void {
        this.syncSlotPresenceFromChildren()

        if (!this.hasUpdated) {
            if (this.state !== BottomSheetStates.Closed) {
                this.open = true
                this.detent = this.state
            } else if (this.open) {
                this.state = this.detent
            }
        } else if (changed.has('state')) {
            if (this.state === BottomSheetStates.Closed) {
                this.open = false
            } else {
                this.open = true
                this.detent = this.state
            }
        } else if (changed.has('open') || changed.has('detent')) {
            this.state = this.open ? this.detent : BottomSheetStates.Closed
        }

        const isOpening = this.open && (changed.has('open')
            ? !changed.get('open')
            : (!this.hasUpdated && this.state !== BottomSheetStates.Closed))
        const isClosing = !this.open && changed.has('open') && Boolean(changed.get('open'))

        if (isOpening) {
            this.lastCloseReason = 'programmatic'
            this.previouslyFocused = this.ownerDocument?.activeElement ?? null
            this.dispatchEvent(new Event(
                BottomSheetOpeningEvent, { bubbles: true, composed: true },
            ))
        } else if (isClosing) {
            this.dispatchEvent(new Event(
                BottomSheetClosingEvent, { bubbles: true, composed: true },
            ))
        }
    }

    protected override updated(changed: PropertyValues<this>): void {
        if (changed.has('open') || changed.has('state') || changed.has('detent')) {
            if (this.activeTransitionTarget === null) {
                if (this.open) {
                    this.openDialog()
                    if (!this.hasUpdated || this.lastCommittedState === BottomSheetStates.Closed) {
                        this.sheetOffsetY = this.state === BottomSheetStates.Peek ? this.measureDeltaH() : 0
                        this.lastCommittedState = this.state
                        if (this.state === BottomSheetStates.Peek) {
                            this.observeContainerResize()
                        }
                    } else if (this.state !== this.lastCommittedState) {
                        void this.transitionTo(this.state, 'programmatic')
                    }
                } else if (!this.isProgrammaticHide) {
                    this.closeDialog()
                    this.disconnectResizeObserver()
                    this.sheetOffsetY = 0
                    this.lastCommittedState = BottomSheetStates.Closed
                }
            }
        }
    }

    private syncSlotPresenceFromChildren(): void {
        if (isServer || this.children.length === 0) return
        const hasHeaderChild = this.querySelector('[slot="header"]') !== null
        const hasBodyChild = Array.from(this.children).some((el) => !el.hasAttribute('slot'))
        if (hasHeaderChild && !this.hasHeader) this.hasHeader = true
        if (hasBodyChild && !this.hasContent) this.hasContent = true
    }

    // ── Animation helper ───────────────────────────────────────────────────

    private async animateSheet(animation: SheetAnimation): Promise<void> {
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

    // ── Slot change handlers ───────────────────────────────────────────────

    private handleHeaderSlotChange(event: Event): void {
        const slot = event.target as HTMLSlotElement
        this.hasHeader = slot.assignedElements({ flatten: true }).length > 0
    }

    private handleContentSlotChange(event: Event): void {
        const slot = event.target as HTMLSlotElement
        this.hasContent = slot.assignedElements({ flatten: true }).length > 0
    }

    // ── Host-level event handlers ──────────────────────────────────────────

    private handleKeydown(_event: KeyboardEvent): void {
        // Reserved for future hotkeys; intentionally a no-op in v1.
    }

    private handleDragHandlePointerDown(event: PointerEvent): void {
        this.dragController.handlePointerDown(event)
    }

    private handleDragEnd(event: Event): void {
        const detail = (event as CustomEvent<IBottomSheetDragEndEventDetail>).detail
        if (detail.reason === 'cancel') return

        const scrimCurrent = this.scrimEl
            ? parseFloat(getComputedStyle(this.scrimEl).opacity)
            : SheetScrimOpacityPeak
        this.onDragCleanup()

        if (detail.target === BottomSheetStates.Closed || (detail.committed && !detail.target)) {
            this.lastCloseReason = 'drag'
            void this.transitionTo(BottomSheetStates.Closed, 'drag', detail.dy, scrimCurrent)
        } else if (detail.target === BottomSheetStates.Full || detail.target === BottomSheetStates.Peek) {
            void this.transitionTo(detail.target, 'drag', detail.dy, scrimCurrent)
        } else {
            void this.transitionTo(this.detent, 'drag', detail.dy, scrimCurrent)
        }
    }
}
