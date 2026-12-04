/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { mixinDelegatesAria } from '../../../utils/aria'
import { composeMixin } from '../../../utils/compose-mixin'
import { mixinConnectedPromiseResolve, type IConnectedPromiseResolve } from '../../../utils/behaviors'
import {
    resolveDockSideOfEdge,
    type DockSide,
    type TextDirection,
} from '../../../utils/docking'
import { mixinElevationOptions } from '../../elevation/elevation-options.mixin'
import { BaseNavigationContainer } from '../../../utils/navigation'
import { NavigationTabVariant } from '../../navigation-tab/navigation-tab.interface'
import '../../typography/typography'
import {
    NavigationDrawerDragCommitCloseAnimation,
    NavigationDrawerDragRelocateAnimation,
    NavigationDrawerDragSnapBackAnimation,
    type NavigationDrawerAnimation,
    type NavigationDrawerAnimationArgs,
} from '../navigation-drawer.animation'
import {
    NavigationDrawerDragController,
    type INavigationDrawerDragHost,
} from './navigation-drawer-drag-controller'
import {
    NavigationDrawerCancelEvent,
    NavigationDrawerClosedEvent,
    NavigationDrawerClosingEvent,
    NavigationDrawerDragEndEvent,
    NavigationDrawerOpenedEvent,
    NavigationDrawerOpeningEvent,
    NavigationDrawerRelocateEvent,
    NavigationDrawerEdge,
    NavigationDrawerVariant,
    type INavigationDrawer,
    type INavigationDrawerCancelEventDetail,
    type INavigationDrawerClosedEventDetail,
    type INavigationDrawerDragEndEventDetail,
    type INavigationDrawerRelocateEventDetail,
    type NavigationDrawerCloseReason,
} from '../navigation-drawer.interface'

const ScrimOpacityPeak = 0.38

const ValidDrawerVariants: readonly NavigationDrawerVariant[] = [
    NavigationDrawerVariant.Modal,
    NavigationDrawerVariant.Standard,
    NavigationDrawerVariant.Permanent,
]

const ValidDrawerEdges: readonly NavigationDrawerEdge[] = [
    NavigationDrawerEdge.Start,
    NavigationDrawerEdge.End,
]

/**
 * Abstract base for `mdc-navigation-drawer`.
 *
 * Provides scope propagation, tab variant auto-syncing, CSS open/close
 * motion (`@starting-style` + `transition`), WAAPI drag settle animations,
 * handle-drag gesture handling (dismiss / edge relocate), focus traps, and
 * modal/standard/permanent modes.
 *
 * @version
 * Material Design 3
 *
 * @link
 * https://m3.material.io/components/navigation-drawer/overview
 * https://m3.material.io/components/navigation-drawer/specs
 */
export abstract class BaseNavigationDrawer extends composeMixin(
    mixinDelegatesAria,
    mixinElevationOptions,
    mixinConnectedPromiseResolve,
)(BaseNavigationContainer) implements INavigationDrawer, INavigationDrawerDragHost, IConnectedPromiseResolve {

    @property({ type: String, reflect: true })
    public variant: NavigationDrawerVariant = NavigationDrawerVariant.Modal

    public get isModal(): boolean {
        return this.variant === NavigationDrawerVariant.Modal
    }

    /**
     * Whether the drawer paints its open state. A permanent drawer is always
     * open regardless of `open`.
     */
    protected get isEffectiveOpen(): boolean {
        return this.variant === NavigationDrawerVariant.Permanent || this.open
    }

    protected override resolveTabVariant(): NavigationTabVariant {
        return NavigationTabVariant.Drawer
    }

    @property({ type: Boolean, reflect: true })
    public open: boolean = false

    @property({ type: String, reflect: true, attribute: 'drawer-edge' })
    public drawerEdge: NavigationDrawerEdge = NavigationDrawerEdge.Start

    @property({ type: String, reflect: true })
    public headline: string = ''

    @property({ type: Boolean, reflect: true })
    public quick: boolean = false

    @property({
        attribute: 'cancelable',
        converter: {
            fromAttribute: (value: string | null) =>
                value !== null && value !== 'false',
            toAttribute: (value: boolean) => (value ? '' : 'false'),
        },
    })
    public cancelable: boolean = true

    @property({
        attribute: 'draggable',
        converter: {
            fromAttribute: (value: string | null) =>
                value !== null && value !== 'false',
            toAttribute: (value: boolean) => (value ? '' : 'false'),
        },
    })
    public override draggable: boolean = true

    @property({ type: Boolean, attribute: 'no-focus-trap' })
    public noFocusTrap: boolean = false

    @property({ type: String, attribute: 'return-value' })
    public returnValue: string = ''

    @state()
    protected isAtScrollTop: boolean = false

    @state()
    protected isAtScrollBottom: boolean = false

    @state()
    protected hasHeaderSlot: boolean = false

    @state()
    protected hasHeadlineSlot: boolean = false

    @state()
    protected hasFooterSlot: boolean = false

    @query('dialog')
    protected readonly dialogEl!: HTMLDialogElement | null

    @query('div.container')
    protected readonly containerEl!: HTMLElement | null

    @query('.scrim')
    protected readonly scrimEl!: HTMLElement | null

    @query('.top.anchor')
    protected readonly topAnchor!: HTMLElement | null

    @query('.bottom.anchor')
    protected readonly bottomAnchor!: HTMLElement | null

    @query('.scroller')
    protected readonly scroller!: HTMLElement | null

    private lastCloseReason: NavigationDrawerCloseReason = 'programmatic'
    private previouslyFocused: Element | null = null
    private isOpening: boolean = false
    private isClosing: boolean = false
    private intersectionObserver?: IntersectionObserver
    protected cancelAnimations?: AbortController

    private readonly dragController: NavigationDrawerDragController =
        new NavigationDrawerDragController(this)

    public containerRef = (): HTMLElement | null => this.containerEl
    public scrimRef = (): HTMLElement | null => this.scrimEl
    public enabled = (): boolean => this.draggable && !this.quick
    public isOpen = (): boolean => this.open
    public isDragging = (): boolean => this.dragController.isDragging()
    public getVariant = (): NavigationDrawerVariant => this.variant
    public getDrawerEdge = (): NavigationDrawerEdge => this.drawerEdge
    public getDirection = (): TextDirection =>
        getComputedStyle(this).direction === 'rtl' ? 'rtl' : 'ltr'
    /**
     * A fresh pointer grab supersedes any in-flight settle animation: the
     * WAAPI would keep overriding the drag's inline transform until it
     * finished. Drop its scrim fade too — the drag repaints it from the
     * rest value.
     */
    public onDragStart = (): void => {
        this.cancelAnimations?.abort()
        if (this.scrimEl) this.scrimEl.style.removeProperty('opacity')
    }
    public onDragCleanup = (): void => this.cleanUpDragStyles()

    /**
     * Physical side of the docked edge under the ambient text direction.
     * All move/animation math is physical; the public `drawerEdge` contract
     * stays logical.
     */
    private getDockSide(): DockSide {
        return resolveDockSideOfEdge(this.getDirection())(this.drawerEdge)
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        this.addEventListener(
            NavigationDrawerDragEndEvent,
            this.handleDragEnd,
        )
        // Rebuilt on every connection: the scroll observer is torn down in
        // `disconnectedCallback()`. An open modal drawer also loses its
        // top-layer state while detached; the reattach path restores it below.
        void this.updateComplete.then(() => {
            if (!this.isConnected) return
            this.setUpScrollObserver()

            const dialog = this.dialogEl
            if (!this.open || !dialog) return

            if (this.isModal && dialog.open && !dialog.matches(':modal')) {
                // A modal dialog that left the document keeps its open
                // attribute but loses the top layer. Re-enter modal state
                // without replaying the public show lifecycle/events.
                dialog.close()
                dialog.showModal()
            } else if (!dialog.open) {
                void this.show()
            }
        })
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)

        if (!ValidDrawerVariants.includes(this.variant)) {
            throw new Error(`[mdc-navigation-drawer] Unsupported variant "${String(this.variant)}". Drawers support only "modal" | "standard" | "permanent".`)
        }
        if (!ValidDrawerEdges.includes(this.drawerEdge)) {
            throw new Error(`[mdc-navigation-drawer] Unsupported drawer edge "${String(this.drawerEdge)}". Drawers support only "start" | "end".`)
        }

        if (changedProperties.has('open')) {
            if (this.open) {
                this.lastCloseReason = 'programmatic'
                this.previouslyFocused = this.ownerDocument?.activeElement ?? document.activeElement
                this.dispatchEvent(
                    new CustomEvent(NavigationDrawerOpeningEvent, {
                        bubbles: true,
                        composed: true,
                    }),
                )
            } else {
                this.dispatchEvent(
                    new CustomEvent(NavigationDrawerClosingEvent, {
                        bubbles: true,
                        composed: true,
                    }),
                )
            }
        }
    }

    public override updated(changedProperties: PropertyValues<this>): void {
        super.updated(changedProperties)

        if (changedProperties.has('variant')) {
            if (this.variant === 'permanent') {
                this.open = true
            }
        }

        if (changedProperties.has('open')) {
            if (this.variant === 'permanent') {
                this.open = true
                return
            }
            if (this.open) {
                if (!this.isOpening) {
                    void this.show()
                }
            } else {
                if (!this.isClosing) {
                    void this.hide()
                }
            }
        }
    }

    public override disconnectedCallback(): void {
        this.cancelAnimations?.abort()
        this.intersectionObserver?.disconnect()
        this.intersectionObserver = undefined
        this.isOpening = false
        this.isClosing = false
        this.removeEventListener(
            NavigationDrawerDragEndEvent,
            this.handleDragEnd,
        )
        super.disconnectedCallback()
    }

    /**
     * Imperatively opens the drawer.
     */
    public async show(): Promise<void> {
        if (this.variant === 'permanent') {
            this.open = true
            return
        }
        if (this.isOpening || (this.open && this.dialogEl?.open && !this.isClosing)) {
            return
        }
        this.isOpening = true
        this.isClosing = false

        this.cleanUpDragStyles()
        this.open = true
        await this.isConnectedPromise
        await this.updateComplete

        const targetDialog = this.dialogEl
        const isModal = this.isModal

        if (targetDialog && !targetDialog.open) {
            if (!this.previouslyFocused) {
                this.previouslyFocused = this.ownerDocument?.activeElement ?? document.activeElement
            }
            if (isModal) {
                targetDialog.showModal()
            } else {
                targetDialog.show()
            }
        }

        if (this.scroller) {
            this.scroller.scrollTop = 0
        }

        // The container / scrim slide + fade are CSS transitions started by
        // the `.open` class that was applied BEFORE the dialog was first
        // shown (see render(): the class lands in the same update as
        // `open = true`, `showModal()` runs afterwards). Showing the dialog
        // first and flipping the class after makes Chrome stop painting the
        // container transform — the entrance is skipped.
        if (isModal && !this.quick) {
            await this.waitForTransitions()
        }
        if (!this.open) {
            this.isOpening = false
            return
        }

        // A pointer grab during the entrance cancels the CSS transition
        // (which resolves the wait above early) and takes over the
        // container. While a drag is in flight it owns the inline
        // transform / `dragged` attribute — cleaning up here would break
        // the gesture — and focus must not be stolen mid-drag either.
        if (!this.dragController.isDragging()) {
            this.cleanUpDragStyles()

            if (isModal && !this.noFocusTrap) {
                const autofocusTarget = this.querySelector<HTMLElement>('[autofocus]')
                if (autofocusTarget) {
                    autofocusTarget.focus()
                } else {
                    const firstTab = this.querySelector<HTMLElement>('mdc-navigation-tab, button, [tabindex]:not([tabindex="-1"])')
                    firstTab?.focus()
                }
            }
        }

        this.dispatchEvent(
            new CustomEvent(NavigationDrawerOpenedEvent, {
                bubbles: true,
                composed: true,
            }),
        )
        this.isOpening = false
    }

    /**
     * Imperatively closes the drawer.
     */
    public async hide(
        reason: NavigationDrawerCloseReason = 'programmatic',
        returnValue: string = this.returnValue,
    ): Promise<void> {
        if (this.variant === 'permanent') {
            return
        }
        if (this.isClosing || (!this.open && !this.dialogEl?.open && !this.isOpening)) {
            return
        }
        this.isClosing = true
        this.isOpening = false

        this.lastCloseReason = reason
        this.returnValue = returnValue
        this.dragController.cancel()

        this.open = false
        await this.isConnectedPromise
        await this.updateComplete

        const targetDialog = this.dialogEl
        const isModal = this.isModal

        // The container / scrim transition towards their closed CSS values
        // (the `.open` class was just removed by the render above); the
        // dialog must stay displayed until the motion finishes.
        if (isModal && !this.quick && targetDialog && targetDialog.open && reason !== 'drag') {
            await this.waitForTransitions()
        }
        // A fresh show() interrupted the exit; it owns the lifecycle now.
        if (this.open) return

        if (targetDialog && targetDialog.open) {
            // Force a style/layout pass with the closed class applied while
            // the dialog is still displayed. Closing immediately — the drag
            // path does not await a CSS transition — otherwise leaves
            // Chrome's starting-style snapshot stale, and the NEXT open
            // skips its entrance transition entirely (the slide is lost).
            if (this.containerEl) void this.containerEl.offsetWidth
            targetDialog.close(returnValue)
        }

        this.cleanUpDragStyles()

        if (this.previouslyFocused instanceof HTMLElement && document.contains(this.previouslyFocused)) {
            this.previouslyFocused.focus()
            this.previouslyFocused = null
        }

        this.dispatchEvent(
            new CustomEvent<INavigationDrawerClosedEventDetail>(
                NavigationDrawerClosedEvent,
                {
                    bubbles: true,
                    composed: true,
                    detail: {
                        reason: this.lastCloseReason,
                        returnValue: this.returnValue,
                    },
                },
            ),
        )
        this.isClosing = false
    }

    /**
     * Convenience close method.
     */
    public async close(returnValue: string = this.returnValue): Promise<void> {
        await this.hide('programmatic', returnValue)
    }

    /**
     * Toggles the drawer open state.
     */
    public async toggle(): Promise<void> {
        if (this.open) {
            await this.hide('programmatic')
        } else {
            await this.show()
        }
    }

    /**
     * Re-dock the drawer to the given logical edge with a transition.
     * Called by the drag handle on a midline crossing (with a hand-over
     * offset for visual continuity) and exposed publicly for programmatic
     * relocation while the drawer is open. Closed drawers swap instantly.
     */
    public async relocate(edge: NavigationDrawerEdge): Promise<void> {
        if (edge === this.drawerEdge) return

        const container = this.containerEl
        if (!container || !this.isConnected || this.quick || !this.isModal) {
            this.drawerEdge = edge
            this.dispatchRelocate(edge)
            return
        }
        if (!this.open) {
            // Closed: nothing exposed — the swap is invisible; skip motion.
            this.drawerEdge = edge
            this.dispatchRelocate(edge)
            return
        }

        // Measure the visual rect under the OLD dock before anything moves.
        const viewportWidth = container.ownerDocument.defaultView?.innerWidth
            ?? container.getBoundingClientRect().width
        const rect = container.getBoundingClientRect()
        // Hand-over translation expressed against the NEW dock anchor so
        // the container paints the identical visual rect across the swap.
        const newSide = resolveDockSideOfEdge(this.getDirection())(edge)
        const newDockLeft = newSide === 'left' ? 0 : viewportWidth - rect.width
        const newDx = rect.left - newDockLeft

        // Freeze the visual position before the anchor class flips: the
        // inline transform overrides the class transform, so no jump. The
        // settle animation then carries it to the new resting state. The
        // `dragged` attribute goes on FIRST so the CSS open/close transition
        // is suppressed before the inline write (otherwise it would smooth
        // the hand-over).
        this.cancelAnimations?.abort()
        this.cancelAnimations = new AbortController()
        this.setAttribute('dragged', '')
        container.style.setProperty('transform', `translateX(${newDx}px)`)
        // Drop any scrim opacity the drag interpolated in; the CSS value
        // takes over.
        if (this.scrimEl) this.scrimEl.style.removeProperty('opacity')

        this.drawerEdge = edge
        await this.updateComplete
        await this.animateDrawer(NavigationDrawerDragRelocateAnimation(newDx))
        // A fresh grab during the settle aborts the animation and owns the
        // container now; leave its live artifacts to the drag controller.
        if (!this.dragController.isDragging()) {
            this.cleanUpDragStyles()
        }
        this.dispatchRelocate(edge)
    }

    private dispatchRelocate(edge: NavigationDrawerEdge): void {
        this.dispatchEvent(new CustomEvent<INavigationDrawerRelocateEventDetail>(
            NavigationDrawerRelocateEvent,
            { bubbles: true, composed: true, detail: { edge } },
        ))
    }

    protected getRenderClasses() {
        const isScrollable = !(this.isAtScrollTop && this.isAtScrollBottom)
        const isEffectiveOpen = this.isEffectiveOpen
        const isModal = this.isModal
        return {
            'dialog': true,
            'modal': isModal,
            'standard': !isModal && this.variant !== 'permanent',
            'permanent': this.variant === 'permanent',
            'open': isEffectiveOpen,
            'closed': !isEffectiveOpen,
            'edge-start': this.drawerEdge === 'start',
            'edge-end': this.drawerEdge === 'end',
            'scrollable': isScrollable,
            'show-top-divider': isScrollable && !this.isAtScrollTop,
            'show-bottom-divider': isScrollable && !this.isAtScrollBottom,
            'has-headline': this.hasHeadlineSlot || Boolean(this.headline),
            'has-header': this.hasHeaderSlot,
            'has-footer': this.hasFooterSlot,
            'draggable': this.draggable,
        }
    }

    protected override render(): TemplateResult {
        return html`
            <dialog
                class=${classMap(this.getRenderClasses())}
                part="dialog"
                ?inert=${!this.isEffectiveOpen}
                aria-label=${this.getAttribute('aria-label') || this.headline || nothing}
                aria-modal=${this.isModal && this.isEffectiveOpen ? 'true' : nothing}
                .returnValue=${this.returnValue}
                @cancel=${this.handleCancel}
                @click=${this.handleDialogClick}
                @keydown=${this.handleKeydown}
            >
                <span
                    aria-hidden="true"
                    class="scrim"
                    part="scrim"
                    @click=${this.handleScrimClick}
                ></span>
                <div
                    class="container"
                    part="container"
                    @click=${this.handleContentClick}
                >
                    <div
                        class="handle"
                        part="handle"
                        aria-hidden="true"
                        @pointerdown=${this.handlePointerDown}
                    >
                        <span class="handle-grip"></span>
                    </div>
                    <div class="header" part="header">${this.renderHeaderSlot()}</div>
                    <div class="headline-section" part="headline">${this.renderHeadlineSection()}</div>
                    <div class="scroller-section">
                        <mdc-divider class="top" part="divider"></mdc-divider>
                        <div class="scroller" part="body">
                            <div class="destination">
                                <div class="top anchor"></div>
                                ${this.renderSlot()}
                                <div class="bottom anchor"></div>
                            </div>
                        </div>
                        <mdc-divider class="bottom" part="divider"></mdc-divider>
                    </div>
                    <div class="footer" part="footer">${this.renderFooterSlot()}</div>
                    ${this.renderBackground()}
                </div>
            </dialog>
        `
    }

    protected renderHeaderSlot(): TemplateResult {
        return html`
            <slot
                name="header"
                @slotchange=${this.handleHeaderSlotChange}
            ></slot>
        `
    }

    protected renderHeadlineSection(): TemplateResult {
        return html`
            <slot
                name="headline"
                @slotchange=${this.handleHeadlineSlotChange}
            >
                ${this.headline ? html`<mdc-typography variant="title-small" class="headline-text" part="headline-text">${this.headline}</mdc-typography>` : nothing}
            </slot>
        `
    }

    protected renderFooterSlot(): TemplateResult {
        return html`
            <slot
                name="footer"
                @slotchange=${this.handleFooterSlotChange}
            ></slot>
        `
    }

    protected renderBackground(): TemplateResult {
        return html`
            <div aria-hidden="true" class="background" part="background">
                ${this.renderElevation()}
            </div>
        `
    }

    private handleHeaderSlotChange = (event: Event): void => {
        const slot = event.target as HTMLSlotElement
        this.hasHeaderSlot = slot.assignedNodes({ flatten: true }).length > 0
    }

    private handleHeadlineSlotChange = (event: Event): void => {
        const slot = event.target as HTMLSlotElement
        this.hasHeadlineSlot = slot.assignedNodes({ flatten: true }).length > 0
    }

    private handleFooterSlotChange = (event: Event): void => {
        const slot = event.target as HTMLSlotElement
        this.hasFooterSlot = slot.assignedNodes({ flatten: true }).length > 0
    }

    private handleAnchorIntersection(entry: IntersectionObserverEntry): void {
        const { target, isIntersecting } = entry
        if (target === this.topAnchor) {
            this.isAtScrollTop = isIntersecting
        }
        if (target === this.bottomAnchor) {
            this.isAtScrollBottom = isIntersecting
        }
    }

    private setUpScrollObserver(): void {
        this.intersectionObserver?.disconnect()
        this.intersectionObserver = undefined
        if (this.scroller && this.topAnchor && this.bottomAnchor) {
            this.intersectionObserver = new IntersectionObserver(
                (entries) => {
                    for (const entry of entries) {
                        this.handleAnchorIntersection(entry)
                    }
                },
                { root: this.scroller },
            )
            this.intersectionObserver.observe(this.topAnchor)
            this.intersectionObserver.observe(this.bottomAnchor)
        }
    }

    private readonly handlePointerDown = (event: PointerEvent): void => {
        this.dragController.handlePointerDown(event)
    }

    private readonly handleScrimClick = (): void => {
        if (!this.isModal || !this.cancelable || !this.open) return

        this.lastCloseReason = 'scrim'
        const preventDefault = !this.dispatchEvent(
            new CustomEvent<INavigationDrawerCancelEventDetail>(
                NavigationDrawerCancelEvent,
                {
                    bubbles: true,
                    cancelable: true,
                    composed: true,
                    detail: { reason: 'scrim' },
                },
            ),
        )

        if (preventDefault) return
        void this.hide('scrim')
    }

    private readonly handleDialogClick = (event: MouseEvent): void => {
        if (!this.isModal) return
        if (event.target === this.dialogEl) {
            this.handleScrimClick()
        }
    }

    private readonly handleContentClick = (event: MouseEvent): void => {
        event.stopPropagation()
    }

    private readonly handleCancel = (event: Event): void => {
        if (!this.isModal) return

        event.preventDefault()
        if (!this.cancelable || !this.open) return

        this.lastCloseReason = 'escape'
        const preventDefault = !this.dispatchEvent(
            new CustomEvent<INavigationDrawerCancelEventDetail>(
                NavigationDrawerCancelEvent,
                {
                    bubbles: true,
                    cancelable: true,
                    composed: true,
                    detail: { reason: 'escape' },
                },
            ),
        )

        if (preventDefault) return
        void this.hide('escape')
    }

    private readonly handleKeydown = (_event: KeyboardEvent): void => {
        // Native `<dialog>` cancel event handles Esc. Reserved for future hotkeys.
    }

    private cleanUpDragStyles(): void {
        const container = this.containerEl
        if (container) {
            container.style.removeProperty('transform')
            container.style.removeProperty('cursor')
        }
        if (this.scrimEl) {
            this.scrimEl.style.removeProperty('opacity')
        }
        // Flush the class rest values while `dragged` still suppresses the
        // CSS transitions. Removing the inline styles changes the computed
        // values from the settle end to the class rest; re-enabling the
        // transitions first would let the browser animate that difference
        // and REPLAY the whole settle — the drawer visibly animates twice.
        // Mirrors the side-sheet's endDragSettle.
        if (container) void container.offsetWidth
        this.removeAttribute('dragged')
        this.removeAttribute('touch-action')
    }

    private readonly handleDragEnd = async (
        event: Event,
    ): Promise<void> => {
        const customEvent = event as CustomEvent<INavigationDrawerDragEndEventDetail>
        const { target, dx, relocateTo } = customEvent.detail
        const scrimCurrent = this.scrimEl
            ? parseFloat(getComputedStyle(this.scrimEl).opacity) || 0
            : 0

        if (target === 'relocate') {
            await this.relocate(relocateTo ?? this.drawerEdge)
            return
        }

        if (target === 'closed') {
            // Flip to the closed rest BEFORE the settle: the WAAPI then ends
            // exactly on the closed class value, so the post-settle cleanup
            // cannot start a replaying CSS transition. Leaving the class on
            // `.open` (transform 0) while the WAAPI ends off-dock guarantees
            // a second transition once the class flips. `isClosing` keeps
            // updated() from starting its own close flow for this change.
            this.isClosing = true
            this.open = false
            await this.updateComplete
            await this.animateDrawer(
                NavigationDrawerDragCommitCloseAnimation(
                    this.getDockSide(),
                    dx,
                    scrimCurrent,
                ),
            )
            this.isClosing = false
            // A fresh grab during the settle aborts the animation above and
            // owns the container now; it must not be cleaned up or closed.
            // A programmatic show() during the settle re-opens the drawer —
            // let it own the lifecycle instead of closing it underneath.
            if (this.open || this.dragController.isDragging()) return
            this.cleanUpDragStyles()
            void this.hide('drag')
        } else {
            await this.animateDrawer(
                NavigationDrawerDragSnapBackAnimation(
                    dx,
                    scrimCurrent,
                ),
            )
            if (this.dragController.isDragging()) return
            this.cleanUpDragStyles()
        }
    }

    private async animateDrawer(animation: NavigationDrawerAnimation): Promise<void> {
        this.cancelAnimations?.abort()
        this.cancelAnimations = new AbortController()
        if (this.quick) return

        const { scrimEl, containerEl } = this
        const elementAndAnimations: Array<[Element | null, NavigationDrawerAnimationArgs[] | undefined]> = [
            [scrimEl, animation.scrim],
            [containerEl, animation.container],
        ]

        const animations: Animation[] = []
        for (const [element, animList] of elementAndAnimations) {
            if (!element || !animList) continue
            for (const args of animList) {
                const anim = element.animate(...args)
                this.cancelAnimations.signal.addEventListener('abort', () => {
                    anim.cancel()
                })
                animations.push(anim)
            }
        }

        await Promise.all(
            animations.map((anim) => anim.finished.catch(() => {})),
        )
    }

    /**
     * Wait until every CSS transition started by the last open-state change
     * is done. CSS transitions carry no awaitable handle of their own, so
     * the live ones are gathered from the rendered dialog subtree and
     * awaited through the Web Animations `finished` promises.
     *
     * A replaced or canceled transition (e.g. the state flipped again
     * mid-way) rejects `finished`, which counts as "no longer animating".
     * When nothing animates (`quick`, reduced motion, zero durations), this
     * resolves immediately.
     */
    private async waitForTransitions(): Promise<void> {
        const animations = [
            ...(this.dialogEl?.getAnimations({ subtree: true }) ?? []),
            ...(this.scrimEl?.getAnimations() ?? []),
        ]
        if (animations.length === 0) return
        await Promise.all(
            animations.map((animation) =>
                animation.finished.catch(() => {
                    // Ignore intentional interruptions (replace or cancel).
                }),
            ),
        )
    }
}
