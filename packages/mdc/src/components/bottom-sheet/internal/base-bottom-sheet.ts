/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { styleMap } from 'lit/directives/style-map.js'
import { composeMixin } from '../../../utils/compose-mixin/compose-mixin'
import { mixinDelegatesAria } from '../../../utils/aria/delegate'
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
    type BottomSheetCloseReason,
    type BottomSheetDetent,
    type BottomSheetVariant,
    type IBottomSheet,
    type IBottomSheetClosedEventDetail,
    type IBottomSheetDragEndEventDetail,
} from '../bottom-sheet.interface'

const ReadTranslateY = readTranslateAxis('y')

/**
 * Abstract base for `mdc-bottom-sheet`. Owns the lifecycle, focus traps,
 * drag controller, and event dispatch. Subclasses define the public tag and
 * the default variant.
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
    public variant: BottomSheetVariant = 'modal'

    @property({ type: String })
    public detent: BottomSheetDetent = 'peek'

    /**
     * Hide the visual drag-handle bar. The handle element stays in the
     * shadow DOM so swipe-to-dismiss continues to work from its position.
     */
    @property({ type: Boolean, attribute: 'hide-drag-handle' })
    public hideDragHandle: boolean = false

    @property({ type: Number, attribute: 'max-height' })
    public maxHeight: number = 0

    @state()
    protected hasHeader: boolean = false

    @state()
    protected hasContent: boolean = false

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
    private detentTransitionOffset: number | null = null
    private isProgrammaticHide = false

    public constructor() {
        super()
        this.dragController = new BottomSheetDragController(this)
        this.addEventListener(BottomSheetDragEndEvent, this.handleDragEnd as EventListener)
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

    protected override getCancelEventName(): string {
        return BottomSheetCancelEvent
    }

    protected override getFocusableElements(): HTMLElement[] {
        const selector = 'a[href], button, textarea, input, select, [tabindex]:not([tabindex="-1"])'
        const shadowFocusable = super.getFocusableElements()
        const lightCandidates = this.querySelectorAll<HTMLElement>(selector)
        const lightFocusable = Array.from(lightCandidates).filter(
            (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true',
        )
        return [...shadowFocusable, ...lightFocusable]
    }

    protected getRenderClasses(): Record<string, boolean | string> {
        return {
            'standard'          : this.variant === 'standard',
            'modal'             : this.variant === 'modal',
            [`detent-${this.detent}`]: true,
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
                style=${styleMap(this.maxHeight > 0
                    ? { '--_container-max-height': `${this.maxHeight}px` }
                    : {})}
                .returnValue=${this.returnValue}
                aria-label=${this.ariaLabel || nothing}
                role="dialog"
                @cancel=${this.handleNativeCancel}
                @click=${this.handleHostClick}
                @keydown=${this.handleKeydown}
            >
                ${isModal && !this.noFocusTrap ? this.renderFocusTrap('first') : nothing}

                <span class="scrim" aria-hidden="true"></span>

                <div class="container" part="container">
                    ${this.renderElevation()}
                    <div
                        class="drag-handle"
                        part="drag-handle"
                        aria-hidden="true"
                        @pointerdown=${this.handleDragHandlePointerDown}
                    >
                        <div class="drag-handle-bar"></div>
                    </div>
                    <header class="header" part="header">
                        <slot name="header" @slotchange=${this.handleHeaderSlotChange}></slot>
                    </header>
                    <div class="content" part="content">
                        <slot @slotchange=${this.handleContentSlotChange}></slot>
                    </div>
                </div>

                ${isModal && !this.noFocusTrap ? this.renderFocusTrap('last') : nothing}
            </dialog>
        `
    }

    // ── Lifecycle: open / close ─────────────────────────────────────────────

    public async show(detent?: BottomSheetDetent): Promise<void> {
        if (detent) {
            this.detent = detent
        }
        if (this.open) return
        const currentSession = ++this.session
        this.open = true
        await this.updateComplete
        if (this.session !== currentSession || !this.open) return

        this.openDialog()
        await this.animateSheet(BottomSheetDefaultOpenAnimation())
        if (this.session !== currentSession || !this.open) return

        this.dispatchEvent(new Event(BottomSheetOpenedEvent, {
            bubbles: true, composed: true,
        }))
        requestAnimationFrame(() => {
            if (this.session === currentSession && this.open && this.variant === 'modal' && !this.noFocusTrap) {
                this.focusFirstInside()
            }
        })
    }

    public async hide(): Promise<void> {
        if (!this.open) return
        const currentSession = ++this.session
        this.dragController.cancel()
        this.isProgrammaticHide = true
        this.open = false
        await this.updateComplete
        this.isProgrammaticHide = false
        if (this.session !== currentSession || this.open) return

        await this.animateSheet(BottomSheetDefaultCloseAnimation())
        if (this.session !== currentSession || this.open) return

        this.closeDialog()
        this.dispatchClosedEvent(this.lastCloseReason as BottomSheetCloseReason)
        if (!this.noFocusTrap && this.variant === 'modal') this.restoreFocus()
    }

    public async close(returnValue?: string): Promise<void> {
        this.returnValue = returnValue ?? ''
        await this.hide()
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

    // ── Drag-committed close / snap-back (invoked by drag controller) ───────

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

    public async dragCommittedClose(fromDy?: number): Promise<void> {
        if (!this.open) return
        const currentSession = ++this.session
        const scrimCurrent = this.scrimEl
            ? parseFloat(getComputedStyle(this.scrimEl).opacity)
            : 0
        const currentDy = fromDy ?? (this.containerEl
            ? ReadTranslateY(this.containerEl)
            : 0)
        this.onDragCleanup()

        await this.animateSheet(
            BottomSheetDragCommitCloseAnimation(currentDy, scrimCurrent),
        )
        if (this.session !== currentSession || !this.open) return

        this.lastCloseReason = 'drag'
        this.isProgrammaticHide = true
        this.open = false
        await this.updateComplete
        this.isProgrammaticHide = false
        if (this.session !== currentSession || this.open) return

        this.closeDialog()
        this.dispatchClosedEvent('drag')
        if (!this.noFocusTrap && this.variant === 'modal') this.restoreFocus()
    }

    public async dragSnapToFull(fromDy?: number): Promise<void> {
        if (!this.open) return
        const currentDy = fromDy ?? (this.containerEl ? ReadTranslateY(this.containerEl) : 0)
        this.onDragCleanup()

        if (this.detent === 'full') {
            await this.animateSheet(
                BottomSheetDragSnapBackAnimation(currentDy, SheetScrimOpacityPeak),
            )
            return
        }

        const metrics = resolveBottomSheetDetentMetrics({
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
            containerHeight: this.containerEl
                ? this.containerEl.getBoundingClientRect().height
                : 0.4 * window.innerHeight,
            multiDetent: true,
            detent: 'peek',
        })
        this.detentTransitionOffset = metrics.deltaH + currentDy
        this.detent = 'full'
        await this.updateComplete
    }

    public async dragSnapToPeek(fromDy?: number): Promise<void> {
        if (!this.open) return
        const currentDy = fromDy ?? (this.containerEl ? ReadTranslateY(this.containerEl) : 0)
        this.onDragCleanup()

        if (this.detent === 'peek') {
            await this.animateSheet(
                BottomSheetDragSnapBackAnimation(currentDy, SheetScrimOpacityPeak),
            )
            return
        }

        const headerAndHandleHeight = this.headerEl && this.dragHandleEl
            ? this.dragHandleEl.offsetHeight + this.headerEl.offsetHeight
            : undefined
        const metrics = resolveBottomSheetDetentMetrics({
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
            containerHeight: this.containerEl
                ? this.containerEl.getBoundingClientRect().height
                : window.innerHeight,
            multiDetent: true,
            detent: 'full',
            headerAndHandleHeight,
        })
        this.detentTransitionOffset = currentDy - metrics.deltaH
        this.detent = 'peek'
        await this.updateComplete
    }

    public async dragSnapBack(fromDy?: number): Promise<void> {
        const scrimCurrent = this.scrimEl
            ? parseFloat(getComputedStyle(this.scrimEl).opacity)
            : SheetScrimOpacityPeak
        const currentDy = fromDy ?? (this.containerEl
            ? ReadTranslateY(this.containerEl)
            : 0)
        this.onDragCleanup()
        await this.animateSheet(
            BottomSheetDragSnapBackAnimation(currentDy, scrimCurrent),
        )
    }

    // ── willUpdate / updated: open / detent / slot sync ────────────────────

    protected override willUpdate(changed: PropertyValues<this>): void {
        this.syncSlotPresenceFromChildren()
        if (changed.has('open')) {
            if (this.open) {
                this.lastCloseReason = 'programmatic'
                this.previouslyFocused = this.ownerDocument?.activeElement ?? null
                this.dispatchEvent(new Event(
                    BottomSheetOpeningEvent, { bubbles: true, composed: true },
                ))
            } else {
                this.dispatchEvent(new Event(
                    BottomSheetClosingEvent, { bubbles: true, composed: true },
                ))
            }
        }
        if (changed.has('detent') && this.open) {
            const currentOffset = this.detentTransitionOffset !== null
                ? this.detentTransitionOffset
                : (this.containerEl ? ReadTranslateY(this.containerEl) : 0)
            this.detentTransitionOffset = null
            const direction: 'expand' | 'collapse' =
                this.detent === 'full' ? 'expand' : 'collapse'
            void this.animateSheet(BottomSheetDetentChangeAnimation(direction, currentOffset))
        }
    }

    protected override updated(changed: PropertyValues<this>): void {
        if (changed.has('open')) {
            if (this.open) {
                this.openDialog()
            } else if (!this.isProgrammaticHide) {
                this.closeDialog()
            }
        }
    }

    private syncSlotPresenceFromChildren(): void {
        if (this.children.length === 0) return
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
            quick: this.quick,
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
        if (detail.target === 'closed' || (detail.committed && !detail.target)) {
            void this.dragCommittedClose(detail.dy)
        } else if (detail.target === 'full') {
            void this.dragSnapToFull(detail.dy)
        } else if (detail.target === 'peek') {
            void this.dragSnapToPeek(detail.dy)
        } else if (detail.reason !== 'cancel') {
            void this.dragSnapBack(detail.dy)
        }
    }
}
