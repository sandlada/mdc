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
 * M4 container behavior is coordinated via two Reactive Controllers:
 * - `MenuOverlayController`: cancelable `show()` / `hide()` with
 *   `showing` / `hiding` + `opened` / `closed` events, floating-ui
 *   offset / flip / shift positioning with autoUpdate, outside-pointerdown
 *   dismiss, Escape-to-close with focus-return-to-anchor, and animation waiting.
 * - `MenuNavigationController`: roving tabindex with
 *   ArrowUp / ArrowDown / ArrowLeft / ArrowRight / Home / End plus a typeahead
 *   buffer.
 * Motion itself is M5: `quick` (and `prefers-reduced-motion`) skips the
 * `animateSurface()` hook, which currently only awaits live CSS animations.
 */
import type { Middleware } from '@floating-ui/dom'
import { html, isServer, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, queryAssignedElements, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { mixinDelegatesAria } from '../../../utils/aria'
import { composeMixin } from '../../../utils/compose-mixin'
import { mixinElevationOptions } from '../../elevation/elevation-options.mixin'
import type {
    IMDCMenu,
    IMDCMenuItem,
    IMDCMenuItemActivatedDetail,
    IMDCMenuSelectDetail,
    IMDCMenuSubmenu,
    MenuColorStyle,
    MenuLayout,
    MenuPlacement,
} from '../menu.interface'
import { MenuStyles } from '../menu.style'
import {
    MenuNavigationController,
    type MenuRovingChild,
} from './menu-navigation-controller'
import {
    createMenuPositionMiddleware,
    MenuOverlayController,
} from './menu-overlay-controller'

const ValidColorStyles: readonly string[] = ['standard', 'vibrant']
const ValidLayouts: readonly string[] = ['standard', 'grouped']

const isMenuSubmenuNode = (node: EventTarget): boolean =>
    typeof (node as Element).tagName === 'string' && (node as Element).tagName === 'MDC-MENU-SUBMENU'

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

    private readonly overlayController = new MenuOverlayController(this, {
        getAnchorElement: () => this.getAnchorElement(),
        getSurfaceElement: () => this.getSurfaceElement(),
        createPositionMiddleware: () => this.createPositionMiddleware(),
        animateSurface: (mode, generation) => this.animateSurface(mode, generation),
        prefersReducedMotion: () => this.prefersReducedMotion(),
        closeOpenSubmenus: () => this.closeOpenSubmenus(),
        updateTabIndices: () => this.updateTabIndices(),
    })

    private readonly navigationController = new MenuNavigationController(this, {
        getItems: () => this.cachedItems,
        getAnchorElement: () => this.getAnchorElement(),
        isRtlContext: () => this.isRtlContext(),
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
        this.addEventListener('click', this.overlayController.handleTriggerClick)
        this.addEventListener('request-activation', this.handleRequestActivation)
        this.addEventListener('item-activated', this.handleItemActivated)
        this.addEventListener('focusin', this.handleFocusIn)
        this.addEventListener('menu-group-slotchange', this.handleSlotChange)
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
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
            this.overlayController.syncOpenSideEffects(false)
        } else if (changedProperties.has('placement') && this.open) {
            this.overlayController.syncOpenSideEffects(true)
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
        return this.overlayController.show()
    }

    /**
     * Closes the menu: cancelable `hiding`, then the close animation hook
     * (skipped when `quick` or reduced motion), focus-return-to-anchor,
     * finally `closed`. Stale generations never complete.
     */
    public async hide(): Promise<void> {
        return this.overlayController.hide()
    }

    /** Closes the menu surface (alias to hide for @material/web parity). */
    public async close(): Promise<void> {
        return this.hide()
    }

    /**
     * Toggles the menu surface between open and closed states.
     */
    public async toggle(): Promise<void> {
        return this.overlayController.toggle()
    }

    /** Focuses the next focusable item (wrap-around). */
    public activateNextItem(): void {
        this.navigationController.activateNextItem()
    }

    /** Focuses the previous focusable item (wrap-around). */
    public activatePreviousItem(): void {
        this.navigationController.activatePreviousItem()
    }

    /**
     * Recomputes the floating-ui position of the surface against the anchor.
     * Public so tests and M5 motion can drive it without a full show cycle.
     */
    public async updatePosition(): Promise<void> {
        return this.overlayController.updatePosition()
    }

    /**
     * The floating-ui middleware chain: gap offset, overflow flip, viewport
     * shift. Split out so specs can assert the chain without DOM measurements.
     */
    protected createPositionMiddleware(): Middleware[] {
        return createMenuPositionMiddleware()
    }

    /**
     * Motion hook for M5 (scale + fade, transform-origin per placement).
     * The default only awaits live CSS animations; `quick` and
     * `prefers-reduced-motion` skip the call entirely at the logic level.
     */
    protected async animateSurface(_mode: 'open' | 'close', _generation: number): Promise<void> {
        await this.overlayController.waitForAnimations()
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

    private readonly handleSlotChange = (): void => {
        const assigned = this.defaultSlotElements ?? []
        this.hasGroups = assigned.some((el) => el.tagName === 'MDC-MENU-GROUP')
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
        this.cachedItems = items
        this.propagateVariantToChildren()
        this.updateTabIndices()
    }

    private propagateVariantToChildren(): void {
        for (const el of this.defaultSlotElements ?? []) {
            const tag = el.tagName
            if (tag === 'MDC-MENU-ITEM' || tag === 'MDC-MENU-GROUP' || tag === 'MDC-MENU-SUBMENU') {
                (el as HTMLElement & { variant: MenuColorStyle }).variant = this.variant
            }
        }
    }

    private closeOpenSubmenus(): void {
        for (const item of this.cachedItems) {
            if (isMenuSubmenuNode(item as unknown as EventTarget) && (item as unknown as IMDCMenuSubmenu).open) {
                void (item as unknown as IMDCMenuSubmenu).hide()
            }
        }
    }

    private readonly handleSectionLabelSlotChange = (event: Event): void => {
        const slot = event.target as HTMLSlotElement
        this.hasSectionLabel = slot.assignedElements().length > 0
    }

    private readonly handleFocusIn = (): void => {
        this.navigationController.handleFocusIn()
    }

    private readonly handleRequestActivation = (event: Event): void => {
        this.navigationController.handleRequestActivation(event)
    }

    /**
     * Close-on-select policy, coordinated via events only (item files are
     * owned by another track): plain items close the menu, checkable / radio
     * items stay open so the selection change remains visible.
     */
    private readonly handleItemActivated = (event: Event): void => {
        const item = (event as CustomEvent<IMDCMenuItemActivatedDetail>).detail?.item
        if (!item) {
            return
        }
        if (item.radio === true) {
            this.deselectSiblingRadios(item)
        }
        this.dispatchEvent(new CustomEvent<IMDCMenuSelectDetail>(
            'select',
            {
                detail: { item },
                bubbles: true,
                composed: true,
            },
        ))
        const keepOpen = item.checkable === true || item.radio === true
        if (!keepOpen) {
            void this.hide()
        }
    }

    private deselectSiblingRadios(activatedItem: IMDCMenuItem): void {
        const itemEl = activatedItem as unknown as Element
        const scope = typeof itemEl.closest === 'function'
            ? itemEl.closest('mdc-menu-group, mdc-menu-submenu, mdc-menu')
            : null
        if (scope && typeof scope.querySelectorAll === 'function') {
            for (const candidate of Array.from(scope.querySelectorAll('mdc-menu-item'))) {
                const radioItem = candidate as unknown as IMDCMenuItem
                if (radioItem.radio === true && radioItem !== activatedItem && candidate.closest('mdc-menu-group, mdc-menu-submenu, mdc-menu') === scope) {
                    radioItem.selected = false
                }
            }
            return
        }
        for (const candidate of this.cachedItems) {
            const radioItem = candidate as unknown as IMDCMenuItem
            if (radioItem !== activatedItem && radioItem.radio === true) {
                radioItem.selected = false
            }
        }
    }

    private readonly handleDocumentPointerdown = (event: Event): void => {
        this.overlayController.handleDocumentPointerdown(event)
    }

    private readonly handleDocumentKeydown = (event: KeyboardEvent): void => {
        this.overlayController.handleDocumentKeydown(event)
    }

    private readonly handleKeydown = (event: KeyboardEvent): void => {
        if (event.key === 'Escape') {
            this.overlayController.handleEscapeKeydown(event)
            return
        }
        this.navigationController.handleKeydown(event)
    }

    private handleTypeahead(char: string): void {
        this.navigationController.handleTypeahead(char)
    }

    private updateTabIndices(): void {
        this.navigationController.updateTabIndices()
    }
}
