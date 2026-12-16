/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Internal base class for `mdc-menu` — the Material Design 3 Expressive menu
 * container.
 *
 * The `variant` attribute reflects the expressive color-style axis
 * (`standard` → surface-container-low, `vibrant` → tertiary-container, both
 * at Level2). The `layout` attribute reflects the grouped axis: grouped on
 * web is a single surface with divider / `section-label` slots — there are no
 * gap surfaces (inset 4dp gaps with 12dp first / last corners are
 * Android-only; see the grouped branch in `menu.style.ts`).
 *
 * Container lifecycle, positioning, dismissal, focus return, animation,
 * keyboard navigation, roving tabindex, typeahead, and submenu grouping are
 * composed via atomic controllers from `utils/overlay` and `utils/menu`.
 */
import { html, isServer, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, queryAssignedElements, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { mixinDelegatesAria } from '../../../utils/aria'
import { composeMixin } from '../../../utils/compose-mixin'
import {
    deselectSiblingMenuRadios,
    MenuKeyboardController,
    MenuRovingTabIndexController,
    MenuSubmenuGroupController,
    MenuTypeaheadController,
    shouldCloseOnMenuItemSelect,
    type IMenuRovingItem,
    type IMenuSubmenuHandle,
} from '../../../utils/menu'
import {
    OverlayCssAnimationController,
    OverlayEscapeController,
    OverlayFocusReturnController,
    OverlayOutsideClickController,
    OverlayPositioningController,
    OverlayPresenceController,
    OverlayTreeController,
} from '../../../utils/overlay'
import { mixinElevationOptions } from '../../elevation/elevation-options.mixin'
import type {
    IMDCMenu,
    IMDCMenuClosedDetail,
    IMDCMenuItem,
    IMDCMenuItemActivatedDetail,
    IMDCMenuItemRequestActivationDetail,
    IMDCMenuOpenedDetail,
    IMDCMenuSelectDetail,
    IMDCMenuSubmenu,
    MenuColorStyle,
    MenuLayout,
    MenuPlacement,
} from '../menu.interface'
import { MenuStyles } from '../menu.style'

const PositionOffset = 6
const PositionShiftPadding = 8
const ValidColorStyles: readonly string[] = ['standard', 'vibrant']
const ValidLayouts: readonly string[] = ['standard', 'grouped']

export type MenuRovingChild = (IMDCMenuItem | IMDCMenuSubmenu) & IMenuRovingItem & {
    focus(): void
}

const isMenuSubmenuNode = (node: EventTarget): boolean =>
    typeof (node as Element).tagName === 'string' && (node as Element).tagName === 'MDC-MENU-SUBMENU'

const getMenuItemLabel = (item: MenuRovingChild): string => {
    const labelProp = (item as { label?: unknown }).label
    const raw = typeof labelProp === 'string' && labelProp.length > 0
        ? labelProp
        : (typeof (item as unknown as HTMLElement).textContent === 'string'
            ? (item as unknown as HTMLElement).textContent ?? ''
            : '')
    return raw.trim().toLowerCase()
}

const isEventFromOpenSubmenuDescendant = (host: EventTarget, event: KeyboardEvent): boolean => {
    if (typeof event.composedPath !== 'function') {
        return false
    }
    const path = event.composedPath()
    const selfIndex = path.indexOf(host)
    const descendantPath = selfIndex >= 0 ? path.slice(0, selfIndex) : path
    return descendantPath.some((node) =>
        node !== host && isMenuSubmenuNode(node) && (node as IMDCMenuSubmenu).open)
}

export abstract class BaseMenu extends composeMixin(
    mixinDelegatesAria,
    mixinElevationOptions
)(LitElement) implements IMDCMenu {

    static override styles = MenuStyles

    /** Whether the menu surface is open. */
    @property({ type: Boolean, reflect: true })
    public open = false

    /** Skips opening and closing animations. */
    @property({ type: Boolean, reflect: true })
    public quick = false

    /** Preferred placement of the surface relative to the anchor. */
    @property({ type: String, reflect: true })
    public placement: MenuPlacement = 'bottom-start'

    /**
     * Expressive color-style axis, reflected by the `variant` attribute.
     * `standard` (default) or `vibrant`. Kept in sync with `colorStyle`.
     */
    @property({ type: String, reflect: true })
    public variant: MenuColorStyle = 'standard'

    /**
     * Alias of `variant` under the interface name. Mapped to the
     * `color-style` attribute; kept in sync with `variant`.
     */
    @property({ type: String, attribute: 'color-style', reflect: true })
    public colorStyle: MenuColorStyle = 'standard'

    /** Expressive layout axis. `standard` (default) or `grouped`. */
    @property({ type: String, reflect: true })
    public layout: MenuLayout = 'standard'

    /** Accessible name of the menu (aria-label). */
    @property({ type: String })
    public label: string | null = null

    @queryAssignedElements({ flatten: true })
    private readonly defaultSlotElements!: HTMLElement[]

    @queryAssignedElements({ slot: 'trigger', flatten: true })
    private readonly triggerElements!: HTMLElement[]

    @query('.container')
    private readonly surfaceElement!: HTMLElement | null

    private cachedItems: MenuRovingChild[] = []
    private readonly handledEscapeEvents = new WeakSet<KeyboardEvent>()
    private childObserver: MutationObserver | null = null

    private readonly overlayTree = new OverlayTreeController(this, {
        getSurfaceElement: () => this.getSurfaceElement(),
    })

    private readonly positioning = new OverlayPositioningController(this, {
        getSurfaceElement: () => this.getSurfaceElement(),
        getAnchorElement: () => this.getAnchorElement(),
        placement: () => this.placement,
        offset: PositionOffset,
        flip: true,
        shift: PositionShiftPadding,
        preserveStylesOnStop: true,
    })

    private readonly outsideClick = new OverlayOutsideClickController(this, {
        getBoundaries: () => [
            this,
            this.getSurfaceElement(),
            this.getAnchorElement(),
            ...this.overlayTree.getOpenDescendantSurfaces(),
        ],
        isEnabled: () => this.open,
        onDismiss: (reason) => {
            void this.presence.hide(reason)
        },
    })

    private readonly escapeDismiss = new OverlayEscapeController(this, {
        canDismiss: (event) => this.canDismissOnEscape(event),
        preventDefault: true,
        onDismiss: (reason) => {
            void this.presence.hide(reason)
        },
    })

    private readonly focusReturn = new OverlayFocusReturnController(this, {
        preferAnchor: () => this.getAnchorElement(),
    })

    private readonly cssAnimation = new OverlayCssAnimationController(this, {
        getSurfaceElement: () => this.getSurfaceElement(),
        quick: () => this.quick,
        isReducedMotion: () => this.prefersReducedMotion(),
    })

    private readonly rovingController = new MenuRovingTabIndexController<MenuRovingChild>(this, {
        getItems: () => this.cachedItems,
    })

    private readonly typeaheadController = new MenuTypeaheadController<MenuRovingChild>(this, {
        getItems: () => this.cachedItems,
        getLabel: (item) => getMenuItemLabel(item),
    })

    private readonly keyboardController = new MenuKeyboardController<MenuRovingChild>(this, {
        getItems: () => this.cachedItems,
        isRtl: () => this.isRtlContext(),
        allowHorizontal: true,
        getAnchorElement: () => this.getAnchorElement(),
        isOpen: () => this.open,
        roving: this.rovingController,
        typeahead: this.typeaheadController,
    })

    private readonly submenuGroup = new MenuSubmenuGroupController(this, {
        getSubmenus: () => this.getChildSubmenus(),
        submenuSelector: 'mdc-menu-submenu',
        itemSelector: 'mdc-menu-item',
        isHostOpen: () => this.open,
        isOwnedItem: (item) => this.cachedItems.includes(item as unknown as MenuRovingChild),
    })

    private readonly presence = new OverlayPresenceController(this, {
        tree: this.overlayTree,
        positioning: this.positioning,
        dismissals: [this.outsideClick, this.escapeDismiss],
        focusReturn: this.focusReturn,
        animator: {
            shouldAnimate: () => this.cssAnimation.shouldAnimate(),
            animate: (mode, context) => this.animateSurface(mode, context?.generation ?? 0),
            stop: () => this.cssAnimation.stop(),
        },
        queueWhenDisconnected: false,
        isHostOpen: () => this.open,
        onOpenChange: (open) => {
            this.open = open
        },
        onBeforeShow: () => this.dispatchCancelableLifecycleEvent('showing'),
        onPlaced: () => {
            this.updateTabIndices()
        },
        onShown: () => {
            this.dispatchLifecycleEvent('opened')
        },
        beforeHideChildren: () => this.submenuGroup.closeAll(),
        onBeforeHide: () => this.dispatchCancelableLifecycleEvent('hiding'),
        onHidden: () => {
            this.dispatchLifecycleEvent('closed')
        },
    })

    /** Set when the `section-label` slot is populated (grouped layout). */
    @state()
    protected hasSectionLabel = false

    /** Set when `mdc-menu-group` children are slotted. */
    @state()
    protected hasGroups = false

    /** The slotted `mdc-menu-item` / `mdc-menu-submenu` children, flattened. */
    public get items(): IMDCMenuItem[] {
        return this.cachedItems as unknown as IMDCMenuItem[]
    }

    public constructor() {
        super()
        if (isServer) {
            return
        }
        this.addEventListener('keydown', this.handleKeydown)
        this.addEventListener('click', this.handleTriggerClick)
        this.addEventListener('request-activation', this.handleRequestActivation)
        this.addEventListener('item-activated', this.handleItemActivated)
        this.addEventListener('focusin', this.handleFocusIn)
        this.addEventListener('menu-group-slotchange', this.handleSlotChange)
        this.addEventListener('submenu-opened', this.submenuGroup.handleSubmenuOpened)
        this.addEventListener('pointerover', this.submenuGroup.handlePointerOver)
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        if (isServer) {
            return
        }
        if (typeof MutationObserver !== 'undefined') {
            this.childObserver = new MutationObserver(() => {
                this.reconcileSlotElements()
            })
            this.childObserver.observe(this, { childList: true })
        }
    }

    public override disconnectedCallback(): void {
        this.childObserver?.disconnect()
        this.childObserver = null
        super.disconnectedCallback()
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        if (!isServer && !this.hasUpdated) {
            this.reconcileSlotElements()
        }
        const isInitial = changedProperties.get('variant') === undefined && changedProperties.get('colorStyle') === undefined
        if (isInitial) {
            if (this.colorStyle !== 'standard' && this.variant === 'standard') {
                this.variant = this.colorStyle
            } else if (this.variant !== this.colorStyle) {
                this.colorStyle = this.variant
            }
        } else if (changedProperties.has('variant') && this.variant !== this.colorStyle) {
            this.colorStyle = this.variant
        } else if (changedProperties.has('colorStyle') && this.colorStyle !== this.variant) {
            this.variant = this.colorStyle
        }
        if (!ValidColorStyles.includes(this.variant)) {
            throw new Error(`[mdc-menu] Unsupported variant "${String(this.variant)}". Expressive menus support only "standard" | "vibrant".`)
        }
        if (!ValidLayouts.includes(this.layout)) {
            throw new Error(`[mdc-menu] Unsupported layout "${String(this.layout)}". Expressive menus support only "standard" | "grouped".`)
        }
    }

    protected override firstUpdated(changedProperties: PropertyValues<this>): void {
        super.firstUpdated(changedProperties)
        if (isServer) {
            return
        }
        const sectionSlot = this.renderRoot?.querySelector('slot[name="section-label"]') as HTMLSlotElement | null
        if (sectionSlot) {
            this.hasSectionLabel = sectionSlot.assignedElements().length > 0
        }
        const assigned = this.defaultSlotElements ?? []
        const flattened = this.flattenAssignedItems(assigned)
        if (flattened.length !== this.cachedItems.length || flattened.some((item, i) => item !== this.cachedItems[i])) {
            this.reconcileSlotElements()
        }
    }

    protected override updated(changedProperties: PropertyValues<this>): void {
        super.updated(changedProperties)
        const hostClasses = this.getHostClasses()
        for (const [name, active] of Object.entries(hostClasses)) {
            this.classList.toggle(name, active)
        }
        if (changedProperties.has('variant') || changedProperties.has('colorStyle')) {
            this.propagateVariantToChildren()
        }
        if (changedProperties.has('open')) {
            this.presence.syncOpenSideEffects(false)
        } else if (changedProperties.has('placement') && this.open) {
            this.presence.syncOpenSideEffects(true)
        }
    }

    /** Host-level classes mirroring the reflected state attributes. */
    protected getHostClasses(): Record<string, boolean> {
        return {
            'open': this.open,
            'quick': this.quick,
        }
    }

    /** Render-root classes for the menu surface (non-host, used with classMap). */
    protected getRenderClasses(): Record<string, boolean> {
        return {
            'container': true,
            'open': this.open,
            'quick': this.quick,
            'has-groups': this.hasGroups,
            [`variant-${this.variant}`]: true,
            [`layout-${this.layout}`]: true,
        }
    }

    protected override render(): TemplateResult {
        const { ariaLabel } = this
        const label = ariaLabel || this.label
        return html`
            <span class="trigger" part="trigger">
                <slot name="trigger"></slot>
            </span>
            <div
                class="${classMap(this.getRenderClasses())}"
                part="surface"
                role="menu"
                aria-label=${label || nothing}
            >
                ${this.renderElevation()}
                <div class="content" part="list">
                    <slot name="section-label" @slotchange=${this.handleSectionLabelSlotChange}></slot>
                    <slot @slotchange=${this.handleSlotChange}></slot>
                    <slot name="surface"></slot>
                </div>
            </div>
        `
    }

    /**
     * Opens the menu: cancelable `showing`, then positioning, roving-tabindex
     * init and (unless `quick` or reduced motion) the open animation hook,
     * finally `opened`. Stale generations never complete.
     */
    public async show(): Promise<void> {
        return this.presence.show()
    }

    /**
     * Closes the menu: cancelable `hiding`, then the close animation hook
     * (skipped when `quick` or reduced motion), focus-return-to-anchor,
     * finally `closed`. Stale generations never complete.
     */
    public async hide(): Promise<void> {
        return this.presence.hide()
    }

    /** Closes the menu surface (alias to hide for @material/web parity). */
    public async close(): Promise<void> {
        return this.hide()
    }

    /**
     * Toggles the menu surface between open and closed states.
     */
    public async toggle(): Promise<void> {
        return this.presence.toggle()
    }

    /** Focuses the next focusable item (wrap-around). */
    public activateNextItem(): void {
        this.keyboardController.activateNext()
    }

    /** Focuses the previous focusable item (wrap-around). */
    public activatePreviousItem(): void {
        this.keyboardController.activatePrevious()
    }

    /**
     * Recomputes the floating-ui position of the surface against the anchor.
     * Public so tests and M5 motion can drive it without a full show cycle.
     */
    public async updatePosition(): Promise<void> {
        return this.positioning.update()
    }

    /**
     * Motion hook for M5 (scale + fade, transform-origin per placement).
     * The default only awaits live CSS animations; `quick` and
     * `prefers-reduced-motion` skip the call entirely at the logic level.
     */
    protected async animateSurface(mode: 'open' | 'close', _generation: number): Promise<void> {
        await this.cssAnimation.animate(mode)
    }

    /** Logic-level reduced-motion gate (mirrors the CSS media query). */
    protected prefersReducedMotion(): boolean {
        if (typeof matchMedia !== 'function') {
            return false
        }
        return matchMedia('(prefers-reduced-motion: reduce)').matches
    }

    /**
     * The anchor the surface positions against: the first `trigger`-slotted
     * element. Overridable for tests (shadow slot queries need rendering).
     */
    protected getAnchorElement(): HTMLElement | null {
        const elements = this.triggerElements ?? []
        return elements[0] ?? null
    }

    /** The rendered surface container. Overridable for tests. */
    protected getSurfaceElement(): HTMLElement | null {
        return this.surfaceElement ?? null
    }

    /** RTL context for ArrowLeft / ArrowRight mirroring (base-list idiom). */
    protected isRtlContext(): boolean {
        const dirEl = typeof this.closest === 'function' ? this.closest('[dir]') : null
        const dir = dirEl?.getAttribute('dir') ?? this.getAttribute?.('dir')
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

    private getChildSubmenus(): IMenuSubmenuHandle[] {
        const submenus: IMenuSubmenuHandle[] = []
        for (const item of this.cachedItems) {
            if (isMenuSubmenuNode(item as unknown as EventTarget)) {
                submenus.push(item as unknown as IMenuSubmenuHandle)
            }
        }
        return submenus
    }

    private dispatchCancelableLifecycleEvent(type: 'showing' | 'hiding'): boolean {
        const event = new CustomEvent<IMDCMenuOpenedDetail | IMDCMenuClosedDetail>(
            type,
            {
                bubbles: true,
                composed: true,
                cancelable: true,
                detail: { menu: this },
            },
        )
        this.dispatchEvent(event)
        return !event.defaultPrevented
    }

    private dispatchLifecycleEvent(type: 'opened' | 'closed'): void {
        this.dispatchEvent(new CustomEvent<IMDCMenuOpenedDetail | IMDCMenuClosedDetail>(
            type,
            {
                bubbles: true,
                composed: true,
                detail: { menu: this },
            },
        ))
    }

    private canDismissOnEscape(event: KeyboardEvent): boolean {
        if (!this.open || this.handledEscapeEvents.has(event)) {
            return false
        }
        if (isEventFromOpenSubmenuDescendant(this, event)) {
            return false
        }
        const deepest = this.overlayTree.manager?.getDeepestActiveLeafId()
        if (deepest && deepest !== this.overlayTree.overlayId) {
            return false
        }
        this.handledEscapeEvents.add(event)
        return true
    }

    private readonly handleTriggerClick = (event: Event): void => {
        const trigger = this.getAnchorElement()
        if (!trigger) {
            return
        }
        const path = typeof event.composedPath === 'function' ? event.composedPath() : []
        const inPath = path.includes(trigger)
        const target = event.target as Node | null
        const inTarget = target === trigger ||
            (typeof (trigger as { contains?: (node: Node) => boolean }).contains === 'function' &&
                target !== null && (trigger as { contains: (node: Node) => boolean }).contains(target))
        if (!inPath && !inTarget) {
            return
        }
        void this.toggle()
    }

    private readonly handleSlotChange = (): void => {
        this.reconcileSlotElements()
    }

    private collectDefaultSlotElements(): HTMLElement[] {
        const assigned = this.defaultSlotElements ?? []
        if (assigned.length > 0 || this.renderRoot?.querySelector('slot:not([name])')) {
            return assigned
        }
        return Array.from(this.children ?? []).filter(
            (el): el is HTMLElement => el instanceof HTMLElement && !el.hasAttribute('slot')
        )
    }

    private flattenAssignedItems(assigned: readonly HTMLElement[]): MenuRovingChild[] {
        const items: MenuRovingChild[] = []
        for (const el of assigned) {
            if (el.tagName === 'MDC-MENU-ITEM' || el.tagName === 'MDC-MENU-SUBMENU') {
                items.push(el as unknown as MenuRovingChild)
            } else if (el.tagName === 'MDC-MENU-GROUP') {
                for (const child of Array.from(el.children ?? [])) {
                    if (child.tagName === 'MDC-MENU-ITEM' || child.tagName === 'MDC-MENU-SUBMENU') {
                        items.push(child as unknown as MenuRovingChild)
                    }
                }
            }
        }
        return items
    }

    private reconcileSlotElements(): void {
        const assigned = this.collectDefaultSlotElements()
        this.hasGroups = assigned.some((el) => el.tagName === 'MDC-MENU-GROUP')
        this.cachedItems = this.flattenAssignedItems(assigned)
        this.propagateVariantToChildren(assigned)
        this.updateTabIndices()
    }

    private propagateVariantToChildren(elements: readonly HTMLElement[] = this.collectDefaultSlotElements()): void {
        for (const el of elements) {
            const tag = el.tagName
            if (tag === 'MDC-MENU-ITEM' || tag === 'MDC-MENU-GROUP' || tag === 'MDC-MENU-SUBMENU') {
                (el as HTMLElement & { variant: MenuColorStyle }).variant = this.variant
            }
        }
    }

    private readonly handleSectionLabelSlotChange = (event: Event): void => {
        const slot = event.target as HTMLSlotElement
        this.hasSectionLabel = slot.assignedElements().length > 0
    }

    private readonly handleFocusIn = (event?: Event): void => {
        this.rovingController.handleFocusIn(event)
    }

    private readonly handleRequestActivation = (event: Event): void => {
        const item = (event as CustomEvent<IMDCMenuItemRequestActivationDetail>).detail?.item as unknown as MenuRovingChild | undefined
        if (!item || !this.cachedItems.includes(item)) {
            return
        }
        item.focus()
        this.rovingController.promote(item)
    }

    /**
     * Close-on-select policy, coordinated via events only: plain items close
     * the menu, checkable / radio items stay open so the selection change
     * remains visible.
     */
    private readonly handleItemActivated = (event: Event): void => {
        const item = (event as CustomEvent<IMDCMenuItemActivatedDetail>).detail?.item
        if (!item) {
            return
        }
        if (item.radio === true) {
            deselectSiblingMenuRadios(item, {
                scopeSelector: 'mdc-menu-group, mdc-menu-submenu, mdc-menu',
                itemSelector: 'mdc-menu-item',
                fallbackItems: this.cachedItems as unknown as IMDCMenuItem[],
            })
        }
        this.dispatchEvent(new CustomEvent<IMDCMenuSelectDetail>(
            'select',
            {
                detail: { item },
                bubbles: true,
                composed: true,
            },
        ))
        if (shouldCloseOnMenuItemSelect({ checkable: item.checkable, radio: item.radio })) {
            void this.hide()
        }
    }

    private readonly handleKeydown = (event: KeyboardEvent): void => {
        if (event.key === 'Escape') {
            this.escapeDismiss.handleKeyDown(event)
            return
        }
        this.keyboardController.handleKeydown(event)
    }

    private updateTabIndices(): void {
        this.rovingController.sync()
    }
}
