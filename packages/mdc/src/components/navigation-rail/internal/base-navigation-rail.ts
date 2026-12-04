/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { property, query, state } from 'lit/decorators.js'
import {
    BaseNavigationContainer,
    type INavigationTabTarget,
} from '../../../utils/navigation'
import { composeMixin } from '../../../utils/compose-mixin'
import { mixinDelegatesAria } from '../../../utils/aria'
import { mixinElevationOptions } from '../../elevation/elevation-options.mixin'
import { mixinConnectedPromiseResolve, type IConnectedPromiseResolve } from '../../../utils/behaviors'
import {
    NavigationRailAlignment,
    NavigationRailScrollBehavior,
    NavigationRailVariant,
    NavigationRailVisibilityChangeEvent,
    type INavigationRail,
    type INavigationRailVisibilityChangeDetail,
} from '../navigation-rail.interface'
import type { NavigationTabVariant } from '../../navigation-tab/navigation-tab.interface'
import { html, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { resolveRailTabVariant } from './resolve-rail-tab-variant'
import { RailScrollController } from './rail-scroll-controller'
import { RailLabelRevealController } from './rail-label-reveal-controller'
import { RailFloatingController } from './rail-floating-controller'
import '../../divider/divider'
import '../../elevation/elevation'

const ValidVariants: readonly NavigationRailVariant[] = [
    NavigationRailVariant.Collapsed,
    NavigationRailVariant.ExpandedDocked,
    NavigationRailVariant.ExpandedFloating,
    NavigationRailVariant.XR,
]

const ValidAlignments: readonly NavigationRailAlignment[] = [
    NavigationRailAlignment.Top,
    NavigationRailAlignment.Center,
    NavigationRailAlignment.Bottom,
]

/**
 * Base class for Material Design 3 Navigation Rail.
 *
 * @emits expand — Cancelable. Fires before the rail expands.
 * @emits expanded — Expansion complete.
 * @emits collapse — Cancelable. Fires before the rail collapses.
 * @emits collapsed — Collapse complete.
 * @emits open — Cancelable. Fires before the floating rail opens.
 * @emits opened — Floating rail opened.
 * @emits close — Cancelable. Fires before the floating rail closes.
 * @emits closed — Floating rail closed.
 * @emits cancel — Cancelable. Fires on backdrop click or Escape key (floating variant).
 */
export class BaseNavigationRail extends composeMixin(
    mixinDelegatesAria,
    mixinElevationOptions,
    mixinConnectedPromiseResolve,
)(BaseNavigationContainer) implements INavigationRail, IConnectedPromiseResolve {

    /**
     * When `true`, skips all animations:
     * - Docked variants: CSS width `transition` is suppressed.
     * - Floating variant: the CSS entry/exit transitions are suppressed.
     */
    @property({ type: Boolean, reflect: true })
    public quick: boolean = false

    /**
     * The visual state of the rail.
     *
     * - `'collapsed'`: docked, narrow rail with icon-above-label destinations.
     * - `'expanded-docked'`: docked, wide rail with icon-next-to-label destinations.
     * - `'expanded-floating'`: floating overlay with scrim, always wide.
     * - `'xr'`: docked XR rail with XR destinations.
     */
    @property({ type: String, reflect: true })
    public variant: NavigationRailVariant = NavigationRailVariant.Collapsed

    /**
     * In the `expanded-floating` variant, controls whether the floating rail is
     * shown or hidden. Ignored by every other variant.
     */
    @property({ type: Boolean, reflect: true })
    public open: boolean = false

    /**
     * Vertical alignment of destination items within the rail.
     * - `'top'`: items aligned to the top (default).
     * - `'center'`: items centered vertically.
     * - `'bottom'`: items aligned to the bottom.
     */
    @property({ type: String, reflect: true })
    public alignment: NavigationRailAlignment = NavigationRailAlignment.Top

    /**
     * Dialog return value of the floating rail.
     */
    @property({ type: String, attribute: 'return-value' })
    public returnValue: string = ''

    /**
     * When `true`, the floating rail is shown non-modally (`dialog.show()`),
     * so focus can leave the overlay. When `false` (default), the rail is
     * shown with `dialog.showModal()`, which keeps it in the top layer, makes
     * the rest of the page inert and traps focus inside.
     */
    @property({ type: Boolean, attribute: 'no-focus-trap' })
    public noFocusTrap: boolean = false

    /**
     * Horizontal visibility switch for docked rails (slides out inline-start).
     * Distinct from `variant="collapsed"` / `"expanded-docked"`.
     */
    @property({ type: Boolean, reflect: true, attribute: 'rail-hidden' })
    public railHidden: boolean = false

    /**
     * Scroll response behavior (`pinned` by default, or `exit-always`).
     */
    @property({ type: String, reflect: true, attribute: 'scroll-behavior' })
    public scrollBehavior: NavigationRailScrollBehavior = NavigationRailScrollBehavior.Pinned

    /**
     * Element, `'window'`, or CSS selector whose scroll position drives `exit-always`.
     */
    @property({ attribute: 'scroll-target' })
    public scrollTarget: HTMLElement | Window | string | null = null

    @state()
    protected isAtScrollTop: boolean = false

    @state()
    protected isAtScrollBottom: boolean = false

    @state()
    protected hasMenuSlot: boolean = false

    @state()
    protected hasFabSlot: boolean = false

    @state()
    protected hasHeaderSlot: boolean = false

    @state()
    protected hasEndSlot: boolean = false

    @state()
    protected hasFooterSlot: boolean = false

    @query('.top.anchor')
    protected readonly topAnchor!: HTMLElement | null

    @query('.bottom.anchor')
    protected readonly bottomAnchor!: HTMLElement | null

    @query('.scroller')
    protected readonly scroller!: HTMLElement | null

    @query('.destination')
    protected readonly destination!: HTMLElement | null

    @query('dialog')
    protected readonly dialog!: HTMLDialogElement | null

    @query('.container')
    protected readonly container!: HTMLElement | null

    private readonly scrollController = new RailScrollController(this, {
        getScroller        : () => this.scroller,
        getTopAnchor       : () => this.topAnchor,
        getBottomAnchor    : () => this.bottomAnchor,
        getScrollBehavior  : () => this.scrollBehavior,
        getScrollTarget    : () => this.scrollTarget,
        onScrollEdgeChange : (edge, isAtEdge) => {
            if (edge === 'top') {
                this.isAtScrollTop = isAtEdge
            } else {
                this.isAtScrollBottom = isAtEdge
            }
        },
        onRailHiddenChange : (hidden) => {
            this.railHidden = hidden
        },
    })

    private readonly labelRevealController = new RailLabelRevealController(this, {
        getVariant  : () => this.variant,
        isQuick     : () => this.quick,
        getContainer: () => this.container,
    })

    private readonly floatingController = new RailFloatingController(this, {
        getIsConnectedPromise: () => this.isConnectedPromise,
        isFloating           : () => this.isFloating,
        isOpen               : () => this.open,
        isQuick              : () => this.quick,
        isNoFocusTrap        : () => this.noFocusTrap,
        getReturnValue       : () => this.returnValue,
        getDialog            : () => this.dialog,
        getContainer         : () => this.container,
        getScroller          : () => this.scroller,
        setOpenWithoutSync   : (open) => { this.open = open },
        setReturnValue       : (returnValue) => { this.returnValue = returnValue },
        expand               : () => this.expand(),
        collapse             : (returnValue) => this.collapse(returnValue),
    })

    protected get isAnimating(): boolean {
        return this.floatingController.isAnimating
    }

    /**
     * Whether the rail currently renders as the floating overlay variant.
     */
    protected get isFloating(): boolean {
        return this.variant === NavigationRailVariant.ExpandedFloating
    }

    protected override resolveTabVariant(tab: INavigationTabTarget): NavigationTabVariant {
        // A tab that has not upgraded yet (definition still loading, HMR, or
        // early parsing) has no `label` property, so read it defensively.
        const label = tab.label ?? ''
        return resolveRailTabVariant(this.variant, label.trim().length > 0)
    }

    protected override shouldSyncTabVariants(changedProperties: PropertyValues<this>): boolean {
        return changedProperties.has('variant')
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        if (!ValidVariants.includes(this.variant)) {
            throw new Error(`[mdc-navigation-rail] Unsupported variant "${String(this.variant)}". Navigation rails support only "collapsed" | "expanded-docked" | "expanded-floating" | "xr".`)
        }
        if (!ValidAlignments.includes(this.alignment)) {
            throw new Error(`[mdc-navigation-rail] Unsupported alignment "${String(this.alignment)}". Navigation rails support only "top" | "center" | "bottom".`)
        }

        if (changedProperties.has('variant') && !this.isFloating) {
            this.floatingController.demoteModalOnDocked()
        }
    }

    protected override updated(changedProperties: PropertyValues<this>): void {
        super.updated(changedProperties)

        if (changedProperties.has('variant') && this.isFloating && this.open && !this.floatingController.isFloatingShown) {
            void this.show()
        }

        if (changedProperties.has('noFocusTrap') && this.isFloating && this.open && this.floatingController.isFloatingShown) {
            this.floatingController.syncDialogModality()
        }

        if (changedProperties.has('open') && this.floatingController.handleStateChange && this.isFloating) {
            if (this.open) {
                void this.show()
            } else {
                void this.hide()
            }
        }

        if (changedProperties.has('railHidden')) {
            this.dispatchEvent(new CustomEvent<INavigationRailVisibilityChangeDetail>(NavigationRailVisibilityChangeEvent, {
                bubbles : true,
                composed: true,
                detail  : { railHidden: this.railHidden },
            }))
        }
    }

    public getRenderClasses(): Record<string, boolean> {
        const isScrollable = !(this.isAtScrollTop && this.isAtScrollBottom)
        const isEffectiveOpen = this.isFloating ? this.open : true
        return ({
            'dialog': true,
            'open': isEffectiveOpen,
            'closed': !isEffectiveOpen,
            'collapsed': this.variant === NavigationRailVariant.Collapsed,
            'expanded-docked': this.variant === NavigationRailVariant.ExpandedDocked,
            'expanded-floating': this.variant === NavigationRailVariant.ExpandedFloating,
            'xr': this.variant === NavigationRailVariant.XR,
            'align-top': this.alignment === NavigationRailAlignment.Top,
            'align-center': this.alignment === NavigationRailAlignment.Center,
            'align-bottom': this.alignment === NavigationRailAlignment.Bottom,
            'scrollable': isScrollable,
            'show-top-divider': isScrollable && !this.isAtScrollTop,
            'show-bottom-divider': isScrollable && !this.isAtScrollBottom,
            'has-menu': this.hasMenuSlot,
            'has-fab': this.hasFabSlot,
            'has-header': this.hasHeaderSlot,
            'has-end': this.hasEndSlot,
            'has-footer': this.hasFooterSlot,
        })
    }

    protected override render(): TemplateResult {
        return html`
            <span
                aria-hidden="true"
                class="scrim"
                part="scrim"
                @click=${this.floatingController.handleScrimClick}
            ></span>
            <dialog
                ?open=${this.isFloating ? nothing : true}
                ?inert=${this.isFloating && !this.open}
                aria-label=${this.getAttribute('aria-label') || nothing}
                aria-modal=${this.isFloating && this.open && !this.noFocusTrap ? 'true' : nothing}
                class=${classMap(this.getRenderClasses())}
                part="dialog"
                .returnValue=${this.returnValue}
                @cancel=${this.floatingController.handleDialogCancel}
                @click=${this.floatingController.handleDialogClick}
                @keydown=${this.floatingController.handleKeydown}
            >
                <div class="container" part="container" @click=${this.floatingController.handleContentClick}>
                    <div class="header-section">
                        <div class="menu" part="menu">${this.renderMenuSlot()}</div>
                        <div class="fab" part="fab">${this.renderFabSlot()}</div>
                        <div class="header" part="header">${this.renderHeaderSlot()}</div>
                    </div>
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
                    <div class="end-section">
                        <div class="end">${this.renderEndSlot()}</div>
                        <div class="footer" part="footer">${this.renderFooterSlot()}</div>
                    </div>
                    ${this.renderBackground()}
                </div>
            </dialog>
        `
    }

    protected renderBackground(): TemplateResult {
        return html`
            <div aria-hidden="true" class="background" part="background">
                ${this.renderElevation()}
            </div>
        `
    }

    protected renderMenuSlot(): TemplateResult {
        return html`
            <slot name="menu" @slotchange=${this.handleMenuSlotChange}></slot>
        `
    }

    protected renderFabSlot(): TemplateResult {
        return html`
            <slot name="fab" @slotchange=${this.handleFabSlotChange}></slot>
        `
    }

    protected renderHeaderSlot(): TemplateResult {
        return html`
            <slot name="header" @slotchange=${this.handleHeaderSlotChange}></slot>
        `
    }

    protected renderEndSlot(): TemplateResult {
        return html`
            <slot name="end" @slotchange=${this.handleEndSlotChange}></slot>
        `
    }

    protected renderFooterSlot(): TemplateResult {
        return html`
            <slot name="footer" @slotchange=${this.handleFooterSlotChange}></slot>
        `
    }

    private handleMenuSlotChange = (event: Event): void => {
        const slot = event.target as HTMLSlotElement
        this.hasMenuSlot = slot.assignedElements({ flatten: true }).length > 0
    }

    private handleFabSlotChange = (event: Event): void => {
        const slot = event.target as HTMLSlotElement
        this.hasFabSlot = slot.assignedElements({ flatten: true }).length > 0
    }

    private handleHeaderSlotChange = (event: Event): void => {
        const slot = event.target as HTMLSlotElement
        this.hasHeaderSlot = slot.assignedNodes({ flatten: true }).some(
            (node) => node.nodeType === Node.ELEMENT_NODE || (node.textContent?.trim().length ?? 0) > 0,
        )
    }

    private handleEndSlotChange = (event: Event): void => {
        const slot = event.target as HTMLSlotElement
        this.hasEndSlot = slot.assignedElements({ flatten: true }).length > 0
    }

    private handleFooterSlotChange = (event: Event): void => {
        const slot = event.target as HTMLSlotElement
        this.hasFooterSlot = slot.assignedNodes({ flatten: true }).some(
            (node) => node.nodeType === Node.ELEMENT_NODE || (node.textContent?.trim().length ?? 0) > 0,
        )
    }

    /**
     * Expands the navigation rail.
     *
     * A floating rail stays floating, every other variant switches to
     * `expanded-docked`. Fires the cancelable `expand` event before and the
     * `expanded` event after the transition.
     */
    public async expand(): Promise<void> {
        await this.isConnectedPromise

        const preventExpand = !this.dispatchEvent(
            new Event('expand', { cancelable: true }),
        )
        if (preventExpand) {
            return
        }

        if (this.isFloating) {
            if (!this.open) {
                await this.show()
            }
        } else {
            this.variant = NavigationRailVariant.ExpandedDocked
            await this.updateComplete
        }

        this.dispatchEvent(new Event('expanded'))
    }

    /**
     * Collapses the navigation rail back to the `collapsed` variant.
     *
     * A floating rail is closed and turns into a docked, narrow rail. Fires
     * the cancelable `collapse` event before and the `collapsed` event after
     * the transition.
     */
    public async collapse(returnValue = this.returnValue): Promise<void> {
        await this.isConnectedPromise

        const preventCollapse = !this.dispatchEvent(
            new Event('collapse', { cancelable: true }),
        )
        if (preventCollapse) {
            return
        }

        this.returnValue = returnValue

        if (this.isFloating) {
            await this.hide(returnValue)
        }

        this.variant = NavigationRailVariant.Collapsed
        await this.updateComplete
        this.dispatchEvent(new Event('collapsed'))
    }

    /**
     * Opens the floating navigation rail.
     *
     * Only meaningful for the `expanded-floating` variant — on every other
     * variant the call is forwarded to {@link expand}.
     */
    public async show(): Promise<void> {
        await this.floatingController.show()
    }

    /**
     * Closes the floating navigation rail.
     *
     * Only meaningful for the `expanded-floating` variant — on every other
     * variant the call is forwarded to {@link collapse}.
     */
    public async hide(returnValue = this.returnValue): Promise<void> {
        await this.floatingController.hide(returnValue)
    }

    /**
     * Convenience method to close the floating rail.
     */
    public async close(returnValue = this.returnValue): Promise<void> {
        await this.hide(returnValue)
    }

    /**
     * Toggles the rail.
     *
     * The floating variant toggles between shown and hidden, every other
     * variant toggles between `collapsed` and `expanded-docked`.
     */
    public async toggle(): Promise<void> {
        if (this.isFloating) {
            if (this.open) {
                await this.hide()
            } else {
                await this.show()
            }
            return
        }

        if (this.variant === NavigationRailVariant.ExpandedDocked) {
            await this.collapse()
        } else {
            await this.expand()
        }
    }

    /**
     * Reveal the docked rail horizontally.
     */
    public showRail(): void {
        this.railHidden = false
    }

    /**
     * Slide the docked rail out horizontally.
     */
    public hideRail(): void {
        this.railHidden = true
    }

    /**
     * Toggle the docked rail horizontal visibility.
     */
    public toggleRail(): void {
        this.railHidden = !this.railHidden
    }
}
