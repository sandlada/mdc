/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Internal base class for `mdc-legacy-menu-submenu` — the MD3 Baseline submenu.
 */
import { html, isServer, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, queryAssignedElements, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { mixinDisabledCursor, mixinSoftDisabled } from '../../../utils/behaviors'
import { composeMixin } from '../../../utils/compose-mixin'
import {
    computeMenuStaggerDelays,
    isMenuUpwardPlacement,
    MenuHoverIntentController,
    MenuKeyboardController,
    MenuRovingTabIndexController,
    MenuSubmenuGroupController,
    MenuSubmenuKeyActions,
    MenuTypeaheadController,
    mirrorMenuSubmenuPlacement,
    resolveSubmenuKeyAction,
    type IMenuSubmenuHandle,
} from '../../../utils/menu'
import {
    OverlayCssAnimationController,
    OverlayPositioningController,
    OverlayPresenceController,
    OverlayPresencePhases,
    OverlayTopLayerController,
    type OverlayPlacements,
} from '../../../utils/overlay'
import { mixinFocusRingOptions } from '../../focus-ring/focus-ring-options.mixin'
import { mixinRippleOptions } from '../../ripple/ripple-options.mixin'
import type { IMDCLegacyMenuSubmenu, LegacyMenuPlacement } from '../legacy-menu.interface'
import { LegacyMenuSubmenuStyles } from '../legacy-menu-submenu.style'

/** Tag name of the legacy submenu element (used for descendant lookup). */
export const LegacyMenuSubmenuElement = 'mdc-legacy-menu-submenu'

/** Gap in pixels between the trigger and the nested surface. */
const PositionOffset = 4
/** Viewport padding in pixels for the floating-ui shift middleware. */
const PositionShiftPadding = 8
/** Menu enter / exit durations matching `legacy-menu-submenu.style.ts`. */
const SubmenuEnterMs = 500
const SubmenuExitMs = 250

/** Selector matching the directly usable nested children (items + submenus). */
const NestedChildSelector = 'mdc-legacy-menu-item, mdc-legacy-menu-submenu'

/** Structural contract of a nested submenu descendant (open state + close). */
export interface LegacyMenuSubmenuNested {
    readonly open: boolean
    hide(): Promise<void>
    reposition?(): Promise<void>
}

/** Structural contract of a focusable nested child (menu item or submenu). */
export interface LegacyMenuSubmenuFocusableChild {
    readonly isInteractive?: boolean
    readonly isDisabled?: boolean
    readonly disabled?: boolean
    focus(): void
    listTabIndex?: number
}

/** Keyboard intent resolved from a key press on the submenu trigger. */
export type LegacySubmenuKeyAction = 'open' | 'close'

export interface LegacySubmenuKeyState {
    readonly open: boolean
    readonly disabled: boolean
    readonly isRtl: boolean
}

/**
 * Resolves an APG submenu key press to an open / close intent.
 * Right (Left in RTL), Enter, and Space open; Left (Right in RTL) and Escape close.
 * Returns `null` when the key carries no submenu intent in the given state.
 */
export const resolveLegacySubmenuKeyAction = (
    key: string,
    state: LegacySubmenuKeyState,
): LegacySubmenuKeyAction | null =>
    resolveSubmenuKeyAction(key, {
        ...state,
        allowSpace: true,
    })

/**
 * Mirrors a submenu placement for RTL: `right*` becomes `left*` and vice
 * versa; vertical placements are unchanged.
 */
export const mirrorLegacyMenuSubmenuPlacement = (placement: LegacyMenuPlacement): LegacyMenuPlacement =>
    mirrorMenuSubmenuPlacement(placement)

const isLegacyMenuSubmenuNode = (node: EventTarget): boolean =>
    typeof (node as Element).tagName === 'string' && (node as Element).tagName === 'MDC-LEGACY-MENU-SUBMENU'

export abstract class BaseLegacyMenuSubmenu extends composeMixin(
    mixinRippleOptions,
    mixinFocusRingOptions,
    mixinSoftDisabled,
    mixinDisabledCursor,
)(LitElement) implements IMDCLegacyMenuSubmenu {

    public static override styles = LegacyMenuSubmenuStyles

    /** Accessible label of the submenu trigger. */
    @property({ type: String, reflect: true })
    public label = ''

    /** Disables the submenu trigger. */
    @property({ type: Boolean, reflect: true })
    public override disabled = false

    /** Floating-UI placement of the nested surface. Defaults to `right-start`. */
    @property({ type: String, reflect: true })
    public placement: LegacyMenuPlacement = 'right-start'

    /** Hover-intent delay in ms before opening. Defaults to 200. */
    @property({ type: Number, attribute: 'open-delay' })
    public openDelay = 200

    /** Hover-intent delay in ms before closing. Defaults to 150. */
    @property({ type: Number, attribute: 'close-delay' })
    public closeDelay = 150

    /** Whether the nested submenu surface is open. */
    @property({ type: Boolean, reflect: true })
    public open = false

    /** Skips the open / close animation hooks. */
    @property({ type: Boolean, reflect: true })
    public quick = false

    /** Roving tabindex value assigned by the parent menu or submenu. */
    @property({ type: Number })
    public listTabIndex = -1

    /** Delay in ms before resetting typeahead buffer. */
    @property({ type: Number, attribute: 'typeahead-delay' })
    public typeaheadDelay = 500

    @state()
    private mounted = false

    @state()
    private placed = false

    @state()
    private entering = false

    @state()
    private closing = false

    @state()
    private resolvedPlacement?: LegacyMenuPlacement

    @state()
    protected hasLeading = false

    @query('.trigger')
    protected readonly triggerElement!: HTMLElement | null

    @query('.nested-layer')
    protected readonly layerElement!: HTMLElement | null

    @query('.nested-surface')
    protected readonly surfaceElement!: HTMLElement | null

    @queryAssignedElements({ slot: 'leading', flatten: true })
    private readonly assignedLeading!: HTMLElement[]

    private isHiding = false
    private reopenOnClosing = false

    private readonly topLayerController = new OverlayTopLayerController(this, {
        getElement: () => this.getLayerElement(),
    })

    private readonly positioningController = new OverlayPositioningController(this, {
        getSurfaceElement: () => this.getPositionTargetElement(),
        getAnchorElement: () => this.getAnchorElement(),
        placement: () => this.placement as OverlayPlacements,
        mirrorForRtl: true,
        isRtl: () => this.isRtl(),
        anchorToViewportEdges: true,
        offset: PositionOffset,
        flip: true,
        shift: PositionShiftPadding,
        onResolvedPlacementChange: (resolved) => {
            this.resolvedPlacement = resolved as LegacyMenuPlacement
        },
    })

    private readonly cssAnimationController = new OverlayCssAnimationController(this, {
        getSurfaceElement: () => this.getSurfaceElement(),
        quick: () => this.quick,
        isReducedMotion: () => this.prefersReducedMotion(),
        getTimeoutMs: (mode) => (mode === 'open' ? SubmenuEnterMs : SubmenuExitMs) + 40,
    })

    private readonly submenuGroupController = new MenuSubmenuGroupController(this, {
        getSubmenus: () => this.getNestedSubmenus() as unknown as IMenuSubmenuHandle[],
    })

    private readonly nestedRovingController = new MenuRovingTabIndexController<LegacyMenuSubmenuFocusableChild>(this, {
        getItems: () => this.getNestedFocusableItems(),
    })

    private readonly nestedTypeaheadController = new MenuTypeaheadController<LegacyMenuSubmenuFocusableChild>(this, {
        getItems: () => this.getNestedFocusableItems(),
        getLabel: (item) => this.getNestedItemLabel(item),
        getDelay: () => this.typeaheadDelay,
    })

    private readonly nestedKeyboardController = new MenuKeyboardController<LegacyMenuSubmenuFocusableChild>(this, {
        getItems: () => this.getNestedFocusableItems(),
        allowHorizontal: false,
        stopPropagation: true,
        shouldHandleEvent: (event) => this.canHandleNestedKeyboardEvent(event),
        roving: this.nestedRovingController,
        typeahead: this.nestedTypeaheadController,
    })

    private readonly hoverIntentController = new MenuHoverIntentController(this, {
        isOpen: () => this.open,
        isHiding: () => this.isHiding,
        isDisabled: () => this.isDisabledOrSoftDisabled,
        getOpenDelay: () => this.openDelay,
        getCloseDelay: () => this.closeDelay,
        hasFocusWithin: () => this.hasFocusWithin(),
        toggleOnClick: false,
        onOpen: () => this.show(),
        onClose: () => this.hide(),
    })

    private readonly presenceController: OverlayPresenceController = new OverlayPresenceController(this, {
        topLayer: this.topLayerController,
        positioning: this.positioningController,
        animator: {
            shouldAnimate: () => !this.quick && !this.prefersReducedMotion(),
            animate: (mode, context) => {
                if (mode === 'close' && this.reopenOnClosing) {
                    this.reopenOnClosing = false
                    void this.presenceController.show()
                    return Promise.resolve()
                }
                return this.animateSurface(mode, context?.generation)
            },
            stop: () => this.cssAnimationController.stop(),
        },
        queueWhenDisconnected: false,
        isHostOpen: () => this.open,
        onOpenChange: (nextOpen) => {
            if (!nextOpen && this.reopenOnClosing) {
                return
            }
            this.open = nextOpen
            if (nextOpen) {
                this.resolvedPlacement = this.getEffectivePlacement()
                this.dispatchEvent(new CustomEvent<void>(
                    'submenu-opened',
                    {
                        bubbles: true,
                        composed: true,
                    },
                ))
            }
        },
        onPhaseChange: (phase) => {
            if (phase === OverlayPresencePhases.Closing && this.reopenOnClosing) {
                return
            }
            this.mounted = phase !== OverlayPresencePhases.Closed
            this.placed = (
                phase === OverlayPresencePhases.Placed
                || phase === OverlayPresencePhases.Entering
                || phase === OverlayPresencePhases.Open
                || phase === OverlayPresencePhases.Closing
            )
            this.entering = phase === OverlayPresencePhases.Entering
            this.closing = phase === OverlayPresencePhases.Closing
            if (phase === OverlayPresencePhases.Closed) {
                this.isHiding = false
            }
        },
        onBeforeShow: () => !this.isDisabledOrSoftDisabled,
        onPlaced: () => {
            this.syncNestedItemMotionDelays()
        },
        beforeHideChildren: () => this.submenuGroupController.closeAll(),
        onBeforeHide: () => {
            this.isHiding = true
            this.open = false
            this.entering = false
            this.dispatchEvent(new CustomEvent<void>(
                'submenu-closed',
                {
                    bubbles: true,
                    composed: true,
                },
            ))
            return true
        },
        onHidden: () => {
            this.isHiding = false
            if (this.reopenOnClosing) {
                this.reopenOnClosing = false
                void this.presenceController.show()
            }
        },
    })

    public override get rippleControl(): HTMLElement | null {
        return this.isDisabledOrSoftDisabled ? null : this.triggerElement
    }

    public override get focusRingControl(): HTMLElement | null {
        return this.disabled ? null : this.triggerElement
    }

    public constructor() {
        super()
        if (isServer) {
            return
        }
        this.focusRingInward = true
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        this.addEventListener('pointerenter', this.handleHostPointerEnter)
        this.addEventListener('pointerleave', this.handleHostPointerLeave)
        this.addEventListener('focusin', this.handleHostFocusIn)
        this.addEventListener('keydown', this.handleHostKeydown)
        this.addEventListener('submenu-opened', this.handleNestedSubmenuOpened)
    }

    public override disconnectedCallback(): void {
        this.isHiding = false
        this.reopenOnClosing = false
        void this.submenuGroupController.closeAll()
        this.removeEventListener('pointerenter', this.handleHostPointerEnter)
        this.removeEventListener('pointerleave', this.handleHostPointerLeave)
        this.removeEventListener('focusin', this.handleHostFocusIn)
        this.removeEventListener('keydown', this.handleHostKeydown)
        this.removeEventListener('submenu-opened', this.handleNestedSubmenuOpened)
        super.disconnectedCallback()
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        if (changedProperties.has('placement')) {
            this.resolvedPlacement = this.getEffectivePlacement()
        }
        if (changedProperties.has('open')) {
            if (this.open) {
                if (this.presenceController.phase === OverlayPresencePhases.Closed) {
                    this.mounted = true
                    this.placed = true
                }
            } else if (!this.isHiding) {
                this.mounted = false
                this.placed = false
                this.entering = false
                this.closing = false
            }
        }
    }

    protected override firstUpdated(changedProperties: PropertyValues<this>): void {
        super.firstUpdated(changedProperties)
        this.handleLeadingSlotChange()
        this.syncNestedItemMotionDelays()
    }

    protected override updated(changedProperties: PropertyValues<this>): void {
        super.updated(changedProperties)
        if ((changedProperties.has('disabled') || changedProperties.has('softDisabled')) && this.isDisabledOrSoftDisabled && this.open) {
            void this.hide()
        }
        if (changedProperties.has('open') || changedProperties.has('placement')) {
            if (this.open) {
                this.presenceController.syncOpenSideEffects(changedProperties.has('placement'))
                this.syncNestedItemMotionDelays()
            } else if (!this.isHiding) {
                this.presenceController.syncOpenSideEffects(false)
            }
        }
        const hostClasses = this.getHostClasses()
        for (const [name, active] of Object.entries(hostClasses)) {
            this.classList.toggle(name, active)
        }
    }

    /** Host-level classes mirroring the reflected state attributes. */
    protected getHostClasses(): Record<string, boolean> {
        return {
            'disabled': this.disabled,
            'soft-disabled': this.softDisabled,
            'open': this.open,
            'quick': this.quick,
        }
    }

    /** Render-root classes for the trigger row (non-host, used with classMap). */
    protected getTriggerClasses(): Record<string, boolean> {
        return {
            'trigger': true,
            'disabled': this.disabled,
            'soft-disabled': this.softDisabled,
            'open': this.open,
        }
    }

    /** Render-root classes for the nested layer (non-host, used with classMap). */
    protected getLayerClasses(): Record<string, boolean> {
        return {
            'nested-layer': true,
            'is-mounted': this.mounted || this.open,
            'is-unplaced': !this.placed && (this.mounted || this.open),
        }
    }

    /** Render-root classes for the nested surface (non-host, used with classMap). */
    protected getRenderClasses(): Record<string, boolean> {
        return {
            'nested-surface': true,
            'open': this.open,
            'quick': this.quick,
            'is-entering': this.entering,
            'is-closing': this.closing,
            'is-above': isMenuUpwardPlacement(this.resolvedPlacement),
        }
    }

    /** Value bound to the trigger `aria-expanded` attribute; syncs with `open`. */
    protected getTriggerAriaExpanded(): string {
        return this.open ? 'true' : 'false'
    }

    /**
     * Effective placement of the nested surface, mirrored in RTL
     * (`right-start` becomes `left-start`).
     */
    public getEffectivePlacement(): LegacyMenuPlacement {
        return this.isRtl() ? mirrorMenuSubmenuPlacement(this.placement) : this.placement
    }

    protected override render(): TemplateResult {
        return html`
            <div
                class="${classMap(this.getTriggerClasses())}"
                part="trigger"
                role="menuitem"
                tabindex=${this.disabled ? -1 : this.listTabIndex}
                aria-haspopup="menu"
                aria-expanded=${this.getTriggerAriaExpanded()}
                aria-label=${this.label || nothing}
                aria-disabled=${this.isDisabledOrSoftDisabled ? 'true' : nothing}
                @click=${this.handleTriggerClick}
            >
                ${this.renderFocusRing()}
                ${this.isDisabledOrSoftDisabled ? nothing : this.renderRipple()}
                <slot name="trigger">
                    <span class="trigger-leading" part="leading-icon" ?hidden=${!this.hasLeading}>
                        <slot name="leading" @slotchange=${this.handleLeadingSlotChange}></slot>
                    </span>
                    <span class="trigger-label" part="label">${this.label}</span>
                    <span class="trigger-icon" part="trailing-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" focusable="false">
                            <path d="M10 17l5-5-5-5v10z"></path>
                        </svg>
                    </span>
                </slot>
            </div>
            <div
                class="${classMap(this.getLayerClasses())}"
                popover="manual"
                @pointerover=${this.handleNestedPointerOver}
            >
                <div
                    class="${classMap(this.getRenderClasses())}"
                    part="surface"
                    role="menu"
                    aria-label=${this.label || nothing}
                    aria-hidden=${this.closing ? 'true' : nothing}
                    ?inert=${this.closing}
                    @animationend=${this.handleSurfaceAnimationEnd}
                >
                    <mdc-elevation part="elevation" exportparts="surface: elevation-surface" aria-hidden="true"></mdc-elevation>
                    <div class="nested-clip">
                        <div class="nested-items" part="list">
                            <div class="nested-padding">
                                <slot @slotchange=${this.handleNestedSlotChange}></slot>
                                <slot name="surface"></slot>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `
    }

    /** Opens the nested surface. Blocked while disabled. */
    public async show(): Promise<void> {
        if (this.isDisabledOrSoftDisabled || (this.open && !this.isHiding)) {
            return
        }
        this.hoverIntentController.cancel()
        const wasHidingBeforeClosing =
            this.isHiding && this.presenceController.phase === OverlayPresencePhases.Open
        this.isHiding = false
        if (wasHidingBeforeClosing) {
            this.reopenOnClosing = true
            this.open = true
            return
        }
        this.reopenOnClosing = false
        await this.presenceController.show()
    }

    /**
     * Closes the nested surface and any open nested descendants first
     * (recursive cascade, no depth cap).
     */
    public async hide(): Promise<void> {
        this.hoverIntentController.cancel()
        if (!this.open || this.isHiding) {
            return
        }
        if (this.presenceController.phase === OverlayPresencePhases.Closed) {
            this.presenceController.syncOpenSideEffects(false)
        }
        await this.presenceController.hide()
    }

    /** Closes the nested surface (alias to hide for @material/web parity). */
    public async close(): Promise<void> {
        return this.hide()
    }

    /**
     * Toggles the nested submenu surface between open and closed states.
     */
    public async toggle(): Promise<void> {
        if (this.isDisabledOrSoftDisabled) {
            return
        }
        if (this.open && !this.isHiding) {
            await this.close()
        } else {
            await this.show()
        }
    }

    /** Recomputes the floating-ui position (alias to updatePosition for @material/web parity). */
    public async reposition(): Promise<void> {
        return this.updatePosition()
    }

    /**
     * Recomputes the floating-ui position of the nested surface against the
     * trigger, with overflow flip / shift clamping.
     */
    public async updatePosition(): Promise<void> {
        await this.positioningController.update()
    }

    /**
     * Motion hook: awaits live CSS animations or `animationend` on `.nested-surface`.
     */
    protected async animateSurface(mode: 'open' | 'close', _generation?: number): Promise<void> {
        await this.cssAnimationController.animate(mode)
    }

    /** Logic-level reduced-motion gate (mirrors the CSS media query). */
    protected prefersReducedMotion(): boolean {
        if (typeof matchMedia !== 'function') {
            return false
        }
        return matchMedia('(prefers-reduced-motion: reduce)').matches
    }

    protected getAnchorElement(): HTMLElement | null {
        return this.triggerElement ?? null
    }

    protected getSurfaceElement(): HTMLElement | null {
        return this.surfaceElement ?? null
    }

    protected getLayerElement(): HTMLElement | null {
        return this.layerElement ?? null
    }

    private getPositionTargetElement(): HTMLElement | null {
        return this.getLayerElement() ?? this.getSurfaceElement()
    }

    /**
     * Starts (or re-arms) the hover-intent open timer: cancels a pending
     * close and opens after `openDelay` ms. Blocked while disabled.
     */
    public scheduleOpen(): void {
        this.hoverIntentController.scheduleOpen()
    }

    /**
     * Starts (or re-arms) the hover-intent close timer: cancels a pending
     * open and closes after `closeDelay` ms, unless focus is currently within
     * the submenu (e.g. trigger focused/clicked or child item focused).
     */
    public scheduleClose(): void {
        this.hoverIntentController.scheduleClose()
    }

    /** Cancels any pending hover-intent open / close timers. */
    public cancelHoverTimers(): void {
        this.hoverIntentController.cancel()
    }

    /** Focuses the first interactive nested child (item or submenu). */
    public focusFirstItem(): void {
        this.nestedKeyboardController.applyDefaultFocus()
        this.nestedRovingController.sync()
    }

    public override focus(): void {
        this.triggerElement?.focus()
    }

    public override click(): void {
        this.triggerElement?.click()
    }

    protected getNestedSubmenus(): LegacyMenuSubmenuNested[] {
        if (typeof this.querySelectorAll !== 'function') {
            return []
        }
        return Array.from(this.querySelectorAll(LegacyMenuSubmenuElement)) as unknown as LegacyMenuSubmenuNested[]
    }

    protected getNestedFocusableItems(): LegacyMenuSubmenuFocusableChild[] {
        if (typeof this.querySelectorAll !== 'function') {
            return []
        }
        const items = Array.from(this.querySelectorAll(NestedChildSelector)) as unknown as (HTMLElement & LegacyMenuSubmenuFocusableChild)[]
        return items.filter((el) => el.parentElement?.closest(LegacyMenuSubmenuElement) === (this as unknown))
    }

    protected isRtl(): boolean {
        try {
            if (typeof this.getAttribute === 'function' && this.getAttribute('dir') === 'rtl') {
                return true
            }
            if (typeof getComputedStyle === 'function' && this.isConnected) {
                return getComputedStyle(this).direction === 'rtl'
            }
            if (typeof document !== 'undefined' && document.documentElement) {
                return document.documentElement.dir === 'rtl'
            }
        } catch {
            return false
        }
        return false
    }

    protected isEventFromOpenDescendant(event: KeyboardEvent): boolean {
        if (typeof event.composedPath !== 'function') {
            return false
        }
        for (const node of event.composedPath()) {
            if (node === this) {
                break
            }
            if (isLegacyMenuSubmenuNode(node) && (node as IMDCLegacyMenuSubmenu).open) {
                return true
            }
        }
        return false
    }

    protected hasFocusWithin(): boolean {
        try {
            if (typeof this.matches === 'function' && this.matches(':focus-within')) {
                return true
            }
            return this.shadowRoot?.activeElement != null
        } catch {
            // Ignore environments where :focus-within or shadowRoot.activeElement is unsupported.
            return false
        }
    }

    protected readonly handleHostPointerEnter = (): void => {
        this.hoverIntentController.handlePointerEnter()
    }

    protected readonly handleHostPointerLeave = (): void => {
        this.hoverIntentController.handlePointerLeave()
    }

    protected readonly handleHostFocusIn = (): void => {
        this.hoverIntentController.handleFocusIn()
    }

    private readonly handleNestedPointerOver = (): void => {
        this.hoverIntentController.handleFocusIn()
    }

    private readonly handleNestedSubmenuOpened = (event: Event): void => {
        if (event.target !== this) {
            this.submenuGroupController.handleSubmenuOpened(event)
        }
    }

    private readonly handleLeadingSlotChange = (): void => {
        this.hasLeading = (this.assignedLeading?.length ?? 0) > 0
    }

    private readonly handleNestedSlotChange = (): void => {
        this.syncNestedItemMotionDelays()
    }

    private syncNestedItemMotionDelays(): void {
        const items = this.getNestedFocusableItems()
        if (items.length === 0) {
            return
        }
        const upwards = isMenuUpwardPlacement(this.resolvedPlacement || this.getEffectivePlacement())
        const delays = computeMenuStaggerDelays(upwards)(items.length)
        for (let index = 0; index < items.length; index++) {
            const element = items[index] as unknown as HTMLElement
            element.style?.setProperty('--_menu-item-open-delay', `${delays[index].openDelayMs}ms`)
            element.style?.setProperty('--_menu-item-close-delay', `${delays[index].closeDelayMs}ms`)
        }
    }

    protected readonly handleHostKeydown = (event: KeyboardEvent): void => {
        if (this.isDisabledOrSoftDisabled) {
            return
        }
        if (this.isEventFromOpenDescendant(event)) {
            return
        }
        const action = resolveLegacySubmenuKeyAction(event.key, {
            open: this.open,
            disabled: this.isDisabledOrSoftDisabled,
            isRtl: this.isRtl(),
        })
        if (action === MenuSubmenuKeyActions.Open) {
            event.preventDefault()
            event.stopPropagation()
            void this.show().then(() => {
                this.focusFirstItem()
            })
            return
        }
        if (action === MenuSubmenuKeyActions.Close) {
            event.preventDefault()
            event.stopPropagation()
            void this.hide().then(() => {
                this.focus()
            })
            return
        }
        if (!this.open) {
            return
        }
        this.nestedKeyboardController.handleKeydown(event)
    }

    protected updateNestedTabIndices(): void {
        this.nestedRovingController.sync()
    }

    private canHandleNestedKeyboardEvent(event: KeyboardEvent): boolean {
        const target = event.target as HTMLElement | null
        if (!target || target === this.triggerElement) {
            return false
        }
        const surface = this.getSurfaceElement()
        const path = typeof event.composedPath === 'function' ? event.composedPath() : []
        return (typeof this.contains === 'function' && this.contains(target))
            || (typeof surface?.contains === 'function' && surface.contains(target))
            || path.includes(this)
    }

    private getNestedItemLabel(item: LegacyMenuSubmenuFocusableChild): string {
        const textProp = (item as { typeaheadText?: unknown }).typeaheadText
        if (typeof textProp === 'string' && textProp.length > 0) {
            return textProp.trim().toLowerCase()
        }
        const labelProp = (item as { label?: unknown }).label
        const raw = typeof labelProp === 'string' && labelProp.length > 0
            ? labelProp
            : (typeof (item as unknown as HTMLElement).textContent === 'string' ? (item as unknown as HTMLElement).textContent : '')
        return (raw ?? '').trim().toLowerCase()
    }

    private readonly handleSurfaceAnimationEnd = (event: AnimationEvent): void => {
        if (event.target !== this.getSurfaceElement()) {
            return
        }
        if (event.animationName === 'mdc-legacy-submenu-enter') {
            this.cssAnimationController.notifyAnimationEnd()
            void this.submenuGroupController.repositionAll()
        } else if (event.animationName === 'mdc-legacy-submenu-exit') {
            this.cssAnimationController.notifyAnimationEnd()
        }
    }

    private readonly handleTriggerClick = (event: Event): void => {
        this.hoverIntentController.handleTriggerClick(event)
    }
}
