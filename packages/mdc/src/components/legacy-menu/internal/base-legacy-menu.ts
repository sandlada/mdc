/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Internal base class for `mdc-legacy-menu` — the MD3 Baseline standard menu.
 */
import { html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, queryAssignedElements, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import {
    computeMenuStaggerDelays,
    deselectSiblingMenuRadios,
    isMenuUpwardPlacement,
    MenuKeyboardController,
    MenuRovingTabIndexController,
    MenuSubmenuGroupController,
    MenuTypeaheadController,
    shouldCloseOnMenuItemSelect,
    type IMenuSubmenuHandle,
} from '../../../utils/menu'
import {
    OverlayCssAnimationController,
    OverlayDismissReasons,
    OverlayEscapeController,
    OverlayFocusOutController,
    OverlayFocusReturnController,
    OverlayOutsideClickController,
    OverlayPositioningController,
    OverlayPresenceController,
    OverlayPresencePhases,
    OverlayTopLayerController,
    OverlayTreeController,
    type OverlayPlacements,
} from '../../../utils/overlay'
import { assertLegacyMenuLayout, assertLegacyMenuVariant } from '../legacy-menu.definition'
import {
    LegacyMenuItemElement,
    LegacyMenuSubmenuElement,
    type IMDCLegacyMenu,
    type IMDCLegacyMenuItem,
    type IMDCLegacyMenuSelectDetail,
    type IMDCLegacyMenuSubmenu,
    type LegacyMenuColorStyle,
    type LegacyMenuLayout,
    type LegacyMenuPlacement,
} from '../legacy-menu.interface'
import { LegacyMenuStyles } from '../legacy-menu.style'

/** Gap in pixels between the anchor and the menu surface. */
const PositionOffset = 6
/** Viewport padding in pixels for the floating-ui shift middleware. */
const PositionShiftPadding = 8
/** Idle time in ms after which the typeahead buffer resets. */
const TypeaheadResetMs = 500
/** Delay in ms before closing an open submenu when hovering a non-submenu sibling. */
const SiblingSubmenuCloseDelayMs = 250
/** Menu enter / exit animation durations matching `legacy-menu.style.ts`. */
const MenuEnterMs = 500
const MenuExitMs = 250

/** Legacy menu child as the container drives it. */
type LegacyMenuChild = (IMDCLegacyMenuItem | IMDCLegacyMenuSubmenu) & {
    readonly isInteractive?: boolean
    readonly isDisabled?: boolean
    readonly disabled?: boolean
    focus(): void
    listTabIndex?: number
}

/** Selector covering the roving set: items plus submenu triggers. */
const LegacyMenuRovingSelector = 'mdc-legacy-menu-item, mdc-legacy-menu-submenu'

const isLegacyMenuSubmenuNode = (node: EventTarget): boolean =>
    typeof (node as Element).tagName === 'string' && (node as Element).tagName === 'MDC-LEGACY-MENU-SUBMENU'

const escapeIdSelector = (id: string): string => {
    if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
        return `#${CSS.escape(id)}`
    }
    return `#${id}`
}

export abstract class BaseLegacyMenu extends LitElement implements IMDCLegacyMenu {

    public static override styles = LegacyMenuStyles

    /** Whether the menu surface is open (reflected for static styling only). */
    @property({ type: Boolean, reflect: true })
    public open = false

    /** Reduces motion for open / close transitions. */
    @property({ type: Boolean, reflect: true })
    public quick = false

    /** Floating-UI placement of the surface relative to the trigger. */
    @property({ type: String, reflect: true })
    public placement: LegacyMenuPlacement = 'bottom-start'

    /** Fixed `standard` color style (MD3 Baseline). */
    @property({ type: String, reflect: true })
    public colorStyle: LegacyMenuColorStyle = 'standard'

    /** Fixed `standard` layout (MD3 Baseline). */
    @property({ type: String, reflect: true })
    public layout: LegacyMenuLayout = 'standard'

    /** Accessible label of the menu. */
    @property({ type: String, reflect: true })
    public label: string | null = null

    /**
     * The ID of the element in the same root node in which the menu should align
     * to.
     */
    @property({ type: String })
    public anchor = ''

    /**
     * An HTML element to anchor the menu to. Overrides `anchor` ID if set.
     */
    @property({ attribute: false })
    public anchorElement: HTMLElement | null = null

    /** Keeps the menu open when user clicks outside. */
    @property({ type: Boolean, attribute: 'stay-open-on-outside-click' })
    public stayOpenOnOutsideClick = false

    /** Keeps the menu open when focus leaves the menu subtree. */
    @property({ type: Boolean, attribute: 'stay-open-on-focusout' })
    public stayOpenOnFocusout = false

    /** After closing, does not restore focus to the last focused element. */
    @property({ type: Boolean, attribute: 'skip-restore-focus' })
    public skipRestoreFocus = false

    /** Displays overflow content like a submenu without clipping. */
    @property({ type: Boolean, attribute: 'has-overflow', reflect: true })
    public hasOverflow = false

    /** Offsets inline alignment in pixels. */
    @property({ type: Number, attribute: 'x-offset' })
    public xOffset = 0

    /** Offsets block alignment in pixels. */
    @property({ type: Number, attribute: 'y-offset' })
    public yOffset = 0

    /** Delay in ms before resetting typeahead buffer. */
    @property({ type: Number, attribute: 'typeahead-delay' })
    public typeaheadDelay = TypeaheadResetMs

    /** The element to focus by default when opened. */
    @property({ attribute: 'default-focus' })
    public defaultFocus: 'first-item' | 'last-item' | 'none' | 'root' = 'first-item'

    /** Disables horizontal flipping when outside viewport. */
    @property({ type: Boolean, attribute: 'no-horizontal-flip' })
    public noHorizontalFlip = false

    /** Disables vertical flipping when outside viewport. */
    @property({ type: Boolean, attribute: 'no-vertical-flip' })
    public noVerticalFlip = false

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

    @queryAssignedElements({ selector: LegacyMenuRovingSelector, flatten: true })
    private readonly assignedItems!: LegacyMenuChild[]

    @queryAssignedElements({ slot: 'trigger', flatten: true })
    private readonly triggerElements!: HTMLElement[]

    @query('.layer')
    private readonly layerElement!: HTMLElement | null

    @query('.surface')
    private readonly surfaceElement!: HTMLElement | null

    private cachedItems: LegacyMenuChild[] = []
    private isHiding = false
    private reopenOnClosing = false

    private readonly overlayTreeController = new OverlayTreeController(this, {
        getSurfaceElement: () => this.getSurfaceElement(),
    })

    private readonly topLayerController = new OverlayTopLayerController(this, {
        getElement: () => this.getLayerElement(),
    })

    private readonly positioningController = new OverlayPositioningController(this, {
        getSurfaceElement: () => this.getPositionTargetElement(),
        getAnchorElement: () => this.getAnchorElement(),
        placement: () => this.placement as OverlayPlacements,
        anchorToViewportEdges: true,
        offset: () => {
            const isHorizontal = this.placement.startsWith('left') || this.placement.startsWith('right')
            return {
                mainAxis: isHorizontal ? PositionOffset + this.xOffset : PositionOffset + this.yOffset,
                crossAxis: isHorizontal ? this.yOffset : this.xOffset,
            }
        },
        flip: () => {
            const isHorizontal = this.placement.startsWith('left') || this.placement.startsWith('right')
            return {
                mainAxis: isHorizontal ? !this.noHorizontalFlip : !this.noVerticalFlip,
                crossAxis: isHorizontal ? !this.noVerticalFlip : !this.noHorizontalFlip,
            }
        },
        shift: PositionShiftPadding,
        onResolvedPlacementChange: (resolved) => {
            this.resolvedPlacement = resolved as LegacyMenuPlacement
        },
    })

    private readonly outsideClickController = new OverlayOutsideClickController(this, {
        getBoundaries: () => [
            this,
            this.getSurfaceElement(),
            this.getAnchorElement(),
            ...this.overlayTreeController.getOpenDescendantSurfaces(),
        ],
        isEnabled: () => this.open && !this.stayOpenOnOutsideClick,
        onDismiss: (reason) => {
            void this.hideWithReason(reason)
        },
    })

    private readonly escapeController = new OverlayEscapeController(this, {
        canDismiss: (event) =>
            this.open
            && !this.isHiding
            && !this.isEventFromOpenDescendant(event)
            && (!this.overlayTreeController.manager || this.overlayTreeController.isDeepestLeaf()),
        preventDefault: true,
        onDismiss: (reason) => {
            void this.hideWithReason(reason)
        },
    })

    private readonly focusOutController = new OverlayFocusOutController(this, {
        getBoundaries: () => [
            this,
            this.getSurfaceElement(),
            this.getAnchorElement(),
            ...this.overlayTreeController.getOpenDescendantSurfaces(),
        ],
        isEnabled: () => this.open && !this.stayOpenOnFocusout,
        onDismiss: (reason) => {
            void this.hideWithReason(reason)
        },
    })

    private readonly focusReturnController = new OverlayFocusReturnController(this, {
        shouldRestore: (reason) =>
            !this.skipRestoreFocus
            && (reason === OverlayDismissReasons.Escape || reason === OverlayDismissReasons.Programmatic),
        preferAnchor: () => this.getAnchorElement(),
    })

    private readonly cssAnimationController = new OverlayCssAnimationController(this, {
        getSurfaceElement: () => this.getSurfaceElement(),
        quick: () => this.quick,
        isReducedMotion: () => this.prefersReducedMotion(),
        getTimeoutMs: (mode) => (mode === 'open' ? MenuEnterMs : MenuExitMs) + 40,
    })

    private readonly rovingController = new MenuRovingTabIndexController<LegacyMenuChild>(this, {
        getItems: () => this.cachedItems,
        getDefaultFocus: () => this.defaultFocus,
    })

    private readonly typeaheadController = new MenuTypeaheadController<LegacyMenuChild>(this, {
        getItems: () => this.cachedItems,
        getLabel: (item) => this.getItemLabel(item),
        getDelay: () => this.typeaheadDelay,
    })

    private readonly keyboardController = new MenuKeyboardController<LegacyMenuChild>(this, {
        getItems: () => this.cachedItems,
        isRtl: () => this.isRtlContext(),
        allowHorizontal: true,
        getDefaultFocus: () => this.defaultFocus,
        getRootElement: () => this.getSurfaceElement(),
        roving: this.rovingController,
        typeahead: this.typeaheadController,
    })

    private readonly submenuGroupController = new MenuSubmenuGroupController(this, {
        getSubmenus: () => this.getSubmenus() as unknown as IMenuSubmenuHandle[],
        submenuSelector: LegacyMenuSubmenuElement,
        itemSelector: LegacyMenuItemElement,
        isHostOpen: () => this.open,
        isHostHiding: () => this.isHiding,
        isOwnedItem: (item) => this.cachedItems.includes(item as unknown as LegacyMenuChild),
        getSiblingCloseDelay: () => SiblingSubmenuCloseDelayMs,
    })

    private readonly presenceController: OverlayPresenceController = new OverlayPresenceController(this, {
        tree: this.overlayTreeController,
        topLayer: this.topLayerController,
        positioning: this.positioningController,
        dismissals: [this.outsideClickController, this.escapeController, this.focusOutController],
        focusReturn: this.focusReturnController,
        animator: {
            shouldAnimate: () => !this.quick && !this.prefersReducedMotion(),
            animate: (mode, context) => {
                if (mode === 'close' && this.reopenOnClosing) {
                    this.reopenOnClosing = false
                    void this.presenceController.show()
                    return Promise.resolve()
                }
                return this.animateSurface(mode, context?.generation ?? 0)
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
                this.resolvedPlacement = this.placement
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
                this.reopenOnClosing = false
            }
        },
        onBeforeShow: () => {
            const showing = new CustomEvent('showing', {
                bubbles: true,
                composed: true,
                cancelable: true,
            })
            this.dispatchEvent(showing)
            return !showing.defaultPrevented
        },
        onPlaced: () => {
            this.syncItemMotionDelays()
            this.applyDefaultFocus()
            this.rovingController.sync()
        },
        onShown: () => {
            this.dispatchEvent(new CustomEvent('opened', { bubbles: true, composed: true }))
        },
        beforeHideChildren: () => this.submenuGroupController.closeAll(),
        onBeforeHide: () => {
            const hiding = new CustomEvent('hiding', {
                bubbles: true,
                composed: true,
                cancelable: true,
            })
            this.dispatchEvent(hiding)
            if (hiding.defaultPrevented) {
                return false
            }
            this.isHiding = true
            this.submenuGroupController.cancelSiblingClose()
            if (!this.getSubmenus().some((submenu) => submenu.open)) {
                this.open = false
                this.entering = false
            }
            return true
        },
        onHidden: () => {
            this.isHiding = false
            if (this.reopenOnClosing) {
                this.reopenOnClosing = false
                void this.presenceController.show()
                return
            }
            this.dispatchEvent(new CustomEvent('closed', { bubbles: true, composed: true }))
        },
    })

    /** The slotted `mdc-legacy-menu-item` / `mdc-legacy-menu-submenu` children, flattened. */
    public get items(): IMDCLegacyMenuItem[] {
        return this.cachedItems as unknown as IMDCLegacyMenuItem[]
    }

    public constructor() {
        super()
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        if (typeof window !== 'undefined') {
            this.addEventListener('keydown', this.handleKeydown)
            this.addEventListener('request-activation', this.handleRequestActivation)
            this.addEventListener('item-activated', this.handleItemActivated)
            this.addEventListener('focusin', this.handleFocusIn)
            this.addEventListener('submenu-opened', this.submenuGroupController.handleSubmenuOpened)
            this.addEventListener('pointerover', this.submenuGroupController.handlePointerOver)
        }
        if (!this.open) {
            void this.submenuGroupController.closeAll()
        }
    }

    public override disconnectedCallback(): void {
        if (typeof window !== 'undefined') {
            this.removeEventListener('keydown', this.handleKeydown)
            this.removeEventListener('request-activation', this.handleRequestActivation)
            this.removeEventListener('item-activated', this.handleItemActivated)
            this.removeEventListener('focusin', this.handleFocusIn)
            this.removeEventListener('submenu-opened', this.submenuGroupController.handleSubmenuOpened)
            this.removeEventListener('pointerover', this.submenuGroupController.handlePointerOver)
        }
        this.isHiding = false
        this.reopenOnClosing = false
        void this.submenuGroupController.closeAll()
        super.disconnectedCallback()
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        assertLegacyMenuVariant(this.colorStyle)
        assertLegacyMenuLayout(this.layout)
        this.collectAssignedItems()
        if (changedProperties.has('placement')) {
            this.resolvedPlacement = this.placement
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
        this.handleSlotChange()
    }

    protected override updated(changedProperties: PropertyValues<this>): void {
        super.updated(changedProperties)
        const hostClasses = this.getHostClasses()
        if (this.classList) {
            for (const [name, active] of Object.entries(hostClasses)) {
                this.classList.toggle(name, active)
            }
        }

        const positionPropsChanged =
            changedProperties.has('placement')
            || changedProperties.has('anchor')
            || changedProperties.has('anchorElement')
            || changedProperties.has('xOffset')
            || changedProperties.has('yOffset')
            || changedProperties.has('noHorizontalFlip')
            || changedProperties.has('noVerticalFlip')

        if (changedProperties.has('open')) {
            if (this.open || !this.isHiding) {
                this.syncOpenSideEffects(false)
                if (this.open && this.presenceController.phase === OverlayPresencePhases.Open) {
                    this.applyDefaultFocus()
                    this.rovingController.sync()
                }
            }
        } else if (positionPropsChanged && this.open) {
            this.syncOpenSideEffects(true)
        }
        if (changedProperties.has('open') || changedProperties.has('placement')) {
            this.syncItemMotionDelays()
        }
    }

    /** Host-level classes mirroring the reflected state attributes. */
    protected getHostClasses(): Record<string, boolean> {
        return {
            'open': this.open,
            'quick': this.quick,
            'has-overflow': this.hasOverflow,
        }
    }

    /** Render-root classes for the menu layer (non-host, used with classMap). */
    protected getLayerClasses(): Record<string, boolean> {
        return {
            'layer': true,
            'is-mounted': this.mounted || this.open,
            'is-unplaced': !this.placed && (this.mounted || this.open),
        }
    }

    /** Render-root classes for the menu surface (non-host, used with classMap). */
    protected getRenderClasses(): Record<string, boolean> {
        return {
            'surface': true,
            'open': this.open,
            'quick': this.quick,
            'has-overflow': this.hasOverflow,
            'is-entering': this.entering,
            'is-closing': this.closing,
            'is-above': isMenuUpwardPlacement(this.resolvedPlacement),
        }
    }

    protected override render(): TemplateResult {
        return html`
            <div class="anchor" part="anchor">
                <slot name="trigger"></slot>
            </div>
            <div
                class="${classMap(this.getLayerClasses())}"
                popover="manual"
            >
                <div
                    class="${classMap(this.getRenderClasses())}"
                    part="surface"
                    role="menu"
                    tabindex="-1"
                    aria-label=${this.label ?? nothing}
                    aria-hidden=${this.closing ? 'true' : nothing}
                    ?inert=${this.closing}
                    @animationend=${this.handleSurfaceAnimationEnd}
                >
                    <mdc-elevation part="elevation" exportparts="surface: elevation-surface" aria-hidden="true"></mdc-elevation>
                    <div class="clip">
                        <div class="items" part="list">
                            <div class="item-padding">
                                <slot name="section-label"></slot>
                                <slot @slotchange=${this.handleSlotChange}></slot>
                                <slot name="surface"></slot>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `
    }

    /**
     * Opens the menu surface: cancelable `showing`, mounts top-layer popover,
     * positions against anchor, calculates directional stagger delays, runs
     * enter animation unless `quick` or reduced motion, finally emits `opened`.
     */
    public async show(): Promise<void> {
        if (this.open && !this.isHiding) {
            return
        }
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
     * Closes the menu surface: cancelable `hiding`, cascades open submenus
     * outward-in, clears `open`, runs exit animation unless `quick` or reduced
     * motion, unmounts top-layer popover, restores focus, emits `closed`.
     */
    public async hide(): Promise<void> {
        await this.hideWithReason(OverlayDismissReasons.Programmatic)
    }

    /** Closes the menu surface (alias to hide for @material/web parity). */
    public async close(): Promise<void> {
        return this.hide()
    }

    /**
     * Toggles the menu surface between open and closed states.
     * If the menu is open and not currently hiding, closes it. Otherwise opens it.
     */
    public async toggle(): Promise<void> {
        if (this.open && !this.isHiding) {
            await this.close()
        } else {
            await this.show()
        }
    }

    /** Focuses the next focusable item (wrap-around). */
    public activateNextItem(): void {
        this.keyboardController.activateNext()
    }

    /** Focuses the previous focusable item (wrap-around). */
    public activatePreviousItem(): void {
        this.keyboardController.activatePrevious()
    }

    /** Recomputes the floating-ui position of the surface against the anchor. */
    public async updatePosition(): Promise<void> {
        await this.positioningController.update()
    }

    /** Recomputes the floating-ui position (alias to updatePosition for @material/web parity). */
    public async reposition(): Promise<void> {
        return this.updatePosition()
    }

    /**
     * Motion hook: awaits live CSS animations or `animationend` on `.surface`.
     * `quick` and `prefers-reduced-motion` skip this hook at the logic level.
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
        if (this.anchorElement) {
            return this.anchorElement
        }
        if (this.anchor) {
            const root = typeof this.getRootNode === 'function'
                ? (this.getRootNode() as Document | ShadowRoot)
                : null
            if (root && typeof root.getElementById === 'function') {
                const el = root.getElementById(this.anchor)
                if (el) {
                    return el
                }
            }
            if (root && typeof (root as unknown as ParentNode).querySelector === 'function') {
                const el = (root as unknown as ParentNode).querySelector<HTMLElement>(escapeIdSelector(this.anchor))
                if (el) {
                    return el
                }
            }
            if (typeof document !== 'undefined' && root !== (document as unknown)) {
                if (typeof document.getElementById === 'function') {
                    const docEl = document.getElementById(this.anchor)
                    if (docEl) {
                        return docEl
                    }
                }
                if (typeof document.querySelector === 'function') {
                    const docEl = document.querySelector<HTMLElement>(escapeIdSelector(this.anchor))
                    if (docEl) {
                        return docEl
                    }
                }
            }
        }

        const elements = this.triggerElements ?? []
        return elements[0] ?? null
    }

    /** The rendered surface element. Overridable for tests. */
    protected getSurfaceElement(): HTMLElement | null {
        return this.surfaceElement ?? null
    }

    /** The layer element hosting the top-layer popover. Overridable for tests. */
    protected getLayerElement(): HTMLElement | null {
        return this.layerElement ?? null
    }

    private getPositionTargetElement(): HTMLElement | null {
        return this.getLayerElement() ?? this.getSurfaceElement()
    }

    /** RTL context for ArrowLeft / ArrowRight mirroring. */
    protected isRtlContext(): boolean {
        const dir = this.getAttribute?.('dir')
        if (dir === 'rtl') {
            return true
        }
        if (dir === 'ltr') {
            return false
        }
        if (typeof getComputedStyle === 'function') {
            try {
                return getComputedStyle(this).direction === 'rtl'
            } catch {
                return false
            }
        }
        return false
    }

    protected applyDefaultFocus(): void {
        this.keyboardController.applyDefaultFocus()
    }

    private async hideWithReason(reason: OverlayDismissReasons): Promise<void> {
        if (!this.open || this.isHiding) {
            return
        }
        if (this.presenceController.phase === OverlayPresencePhases.Closed) {
            this.presenceController.syncOpenSideEffects(false)
        }
        await this.presenceController.hide(reason)
    }

    private syncOpenSideEffects(restart: boolean): void {
        this.presenceController.syncOpenSideEffects(restart)
    }

    private collectAssignedItems(): void {
        try {
            const items = this.assignedItems
            if (Array.isArray(items) && items.length > 0) {
                this.cachedItems = [...items] as LegacyMenuChild[]
                return
            }
        } catch {
            // Fall through to light-DOM fallback in non-rendered unit tests.
        }
        if (typeof this.querySelectorAll === 'function') {
            const direct = Array.from(this.querySelectorAll(LegacyMenuRovingSelector))
                .filter((el) => el.parentElement === this) as unknown as LegacyMenuChild[]
            if (direct.length > 0) {
                this.cachedItems = direct
            }
        }
    }

    private getSubmenus(): (HTMLElement & IMDCLegacyMenuSubmenu)[] {
        if (typeof this.querySelectorAll !== 'function') {
            return []
        }
        return Array.from(this.querySelectorAll(LegacyMenuSubmenuElement)) as unknown as (HTMLElement & IMDCLegacyMenuSubmenu)[]
    }

    private readonly handleSurfaceAnimationEnd = (event: AnimationEvent): void => {
        if (event.target !== this.getSurfaceElement()) {
            return
        }
        if (event.animationName === 'mdc-legacy-menu-enter') {
            this.cssAnimationController.notifyAnimationEnd()
            void this.submenuGroupController.repositionAll()
        } else if (event.animationName === 'mdc-legacy-menu-exit') {
            this.cssAnimationController.notifyAnimationEnd()
        }
    }

    private readonly handleSlotChange = (): void => {
        this.cachedItems = [...(this.assignedItems ?? [])] as LegacyMenuChild[]
        this.syncItemMotionDelays()
        this.rovingController.sync()
    }

    /**
     * Staggers item fades across the enter / exit window.
     * Uses the resolved placement (after flip) so upward-opening menus
     * stagger bottom-to-top on enter and top-to-bottom on exit.
     */
    private syncItemMotionDelays(): void {
        const items = this.cachedItems
        if (items.length === 0) {
            return
        }
        const upwards = isMenuUpwardPlacement(this.resolvedPlacement ?? this.placement)
        const delays = computeMenuStaggerDelays(upwards)(items.length)
        for (let index = 0; index < items.length; index++) {
            const element = items[index] as unknown as HTMLElement
            element.style?.setProperty('--_menu-item-open-delay', `${delays[index].openDelayMs}ms`)
            element.style?.setProperty('--_menu-item-close-delay', `${delays[index].closeDelayMs}ms`)
        }
    }

    private readonly handleFocusIn = (event: Event): void => {
        this.rovingController.handleFocusIn(event)
    }

    private readonly handleRequestActivation = (event: Event): void => {
        const item = (event as CustomEvent<{ item: LegacyMenuChild }>).detail?.item
        if (!item || !this.cachedItems.includes(item)) {
            return
        }
        item.focus()
        this.rovingController.promote(item)
    }

    private readonly handleItemActivated = (event: Event): void => {
        const item = (event as CustomEvent<IMDCLegacyMenuSelectDetail>).detail?.item
        if (!item) {
            return
        }
        if (item.radio) {
            deselectSiblingMenuRadios(item, {
                scopeSelector: LegacyMenuSubmenuElement,
                itemSelector: LegacyMenuItemElement,
                fallbackScope: this,
                matchGroupName: true,
            })
        }
        this.dispatchEvent(new CustomEvent<IMDCLegacyMenuSelectDetail>(
            'select',
            {
                detail: { item },
                bubbles: true,
                composed: true,
            },
        ))
        if (shouldCloseOnMenuItemSelect({
            keepOpen: item.keepOpen,
            checkable: item.checkable === true,
            radio: item.radio === true,
        })) {
            void this.hide()
        }
    }

    private readonly handleKeydown = (event: KeyboardEvent): void => {
        if (event.key === 'Escape') {
            if (this.open && !this.isHiding && !this.isEventFromOpenDescendant(event)) {
                event.preventDefault()
                void this.hideWithReason(OverlayDismissReasons.Escape)
            }
            return
        }
        this.keyboardController.handleKeydown(event)
    }

    private getItemLabel(item: LegacyMenuChild): string {
        const textProp = (item as { typeaheadText?: unknown }).typeaheadText
        if (typeof textProp === 'string' && textProp.length > 0) {
            return textProp.trim().toLowerCase()
        }
        const labelProp = (item as { label?: unknown }).label
        const raw = typeof labelProp === 'string' && labelProp.length > 0
            ? labelProp
            : (typeof item.textContent === 'string' ? item.textContent : '')
        return raw.trim().toLowerCase()
    }

    private isEventFromOpenDescendant(event: KeyboardEvent): boolean {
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
}
