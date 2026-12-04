/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Internal base class for `mdc-legacy-menu-submenu` — the MD3 Baseline submenu.
 */
import { autoUpdate, computePosition, flip, offset, shift, type Middleware } from '@floating-ui/dom'
import { html, isServer, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, queryAssignedElements, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { mixinDisabledCursor, mixinSoftDisabled } from '../../../utils/behaviors'
import { composeMixin } from '../../../utils/compose-mixin'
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
const RowEnterSpanMs = 250
const RowExitLeadMs = 50
const RowExitSpanMs = 80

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
 * Right (Left in RTL) and Enter open; Left (Right in RTL) and Escape close.
 * Returns `null` when the key carries no submenu intent in the given state.
 */
export const resolveLegacySubmenuKeyAction = (key: string, state: LegacySubmenuKeyState): LegacySubmenuKeyAction | null => {
    if (state.disabled) {
        return null
    }
    const openKey = state.isRtl ? 'ArrowLeft' : 'ArrowRight'
    const closeKey = state.isRtl ? 'ArrowRight' : 'ArrowLeft'
    if (key === 'Enter' || key === ' ' || key === openKey) {
        return state.open ? null : 'open'
    }
    if (key === 'Escape' || key === closeKey) {
        return state.open ? 'close' : null
    }
    return null
}

/**
 * Mirrors a submenu placement for RTL: `right*` becomes `left*` and vice
 * versa; vertical placements are unchanged.
 */
export const mirrorLegacyMenuSubmenuPlacement = (placement: LegacyMenuPlacement): LegacyMenuPlacement => {
    if (placement === 'right') {
        return 'left'
    }
    if (placement === 'left') {
        return 'right'
    }
    if (placement.startsWith('right-')) {
        return placement.replace('right-', 'left-') as LegacyMenuPlacement
    }
    if (placement.startsWith('left-')) {
        return placement.replace('left-', 'right-') as LegacyMenuPlacement
    }
    return placement
}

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

    private lifecycle = 0
    private isHiding = false
    private openTimer: ReturnType<typeof setTimeout> | undefined
    private closeTimer: ReturnType<typeof setTimeout> | undefined
    private cleanupAutoUpdate: (() => void) | null = null
    private typeaheadBuffer = ''
    private typeaheadTimer: ReturnType<typeof setTimeout> | null = null
    private pendingAnimationResolve: (() => void) | null = null
    private pendingAnimationTimer: ReturnType<typeof setTimeout> | null = null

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
        if (this.open) {
            this.mounted = true
            this.startPositionTracking()
        }
        this.addEventListener('pointerenter', this.handleHostPointerEnter)
        this.addEventListener('pointerleave', this.handleHostPointerLeave)
        this.addEventListener('focusin', this.handleHostFocusIn)
        this.addEventListener('keydown', this.handleHostKeydown)
    }

    public override disconnectedCallback(): void {
        this.clearPendingAnimation()
        this.cancelHoverTimers()
        this.closeOpenDescendants()
        this.stopPositionTracking()
        this.hideLayer()
        this.clearTypeaheadTimer()
        this.removeEventListener('pointerenter', this.handleHostPointerEnter)
        this.removeEventListener('pointerleave', this.handleHostPointerLeave)
        this.removeEventListener('focusin', this.handleHostFocusIn)
        this.removeEventListener('keydown', this.handleHostKeydown)
        super.disconnectedCallback()
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        if (changedProperties.has('placement')) {
            this.resolvedPlacement = this.getEffectivePlacement()
        }
        if (changedProperties.has('open')) {
            if (this.open) {
                this.mounted = true
                this.placed = true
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
                this.showLayer()
                this.startPositionTracking()
                this.syncNestedItemMotionDelays()
            } else if (!this.isHiding) {
                this.hideLayer()
                this.stopPositionTracking()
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
            'is-above': this.isBlockEndAnchored(this.resolvedPlacement),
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
        return this.isRtl() ? mirrorLegacyMenuSubmenuPlacement(this.placement) : this.placement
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
        this.isHiding = false
        this.clearPendingAnimation()
        const generation = ++this.lifecycle
        this.cancelHoverTimers()
        this.closing = false
        this.entering = false
        this.placed = false
        this.mounted = true
        this.resolvedPlacement = this.getEffectivePlacement()
        this.open = true
        this.dispatchEvent(new CustomEvent<void>(
            'submenu-opened',
            {
                bubbles: true,
                composed: true,
            },
        ))
        if (this.isConnected) {
            await this.updateComplete
        }
        if (generation !== this.lifecycle) {
            return
        }
        this.showLayer()
        this.startPositionTracking()
        if (this.getAnchorElement() && this.getPositionTargetElement()) {
            await this.updatePosition()
            if (generation !== this.lifecycle) {
                return
            }
        }
        this.placed = true
        this.syncNestedItemMotionDelays()
        if (!this.quick && !this.prefersReducedMotion()) {
            this.entering = true
            if (this.isConnected) {
                await this.updateComplete
            }
            if (generation !== this.lifecycle) {
                return
            }
            await this.animateSurface('open', generation)
            if (generation !== this.lifecycle) {
                return
            }
            this.entering = false
        }
    }

    /**
     * Closes the nested surface and any open nested descendants first
     * (recursive cascade, no depth cap).
     */
    public async hide(): Promise<void> {
        this.cancelHoverTimers()
        if (!this.open || this.isHiding) {
            return
        }
        this.isHiding = true
        this.clearPendingAnimation()
        const generation = ++this.lifecycle
        this.closeOpenDescendants()
        this.open = false
        this.entering = false
        this.dispatchEvent(new CustomEvent<void>(
            'submenu-closed',
            {
                bubbles: true,
                composed: true,
            },
        ))
        if (!this.quick && !this.prefersReducedMotion()) {
            this.closing = true
            if (this.isConnected) {
                await this.updateComplete
            }
            if (generation !== this.lifecycle) {
                return
            }
            await this.animateSurface('close', generation)
            if (generation !== this.lifecycle) {
                return
            }
        } else if (this.isConnected) {
            await this.updateComplete
            if (generation !== this.lifecycle) {
                return
            }
        }
        this.isHiding = false
        this.closing = false
        this.placed = false
        this.mounted = false
        this.hideLayer()
        this.stopPositionTracking()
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
        const anchor = this.getAnchorElement()
        const target = this.getPositionTargetElement()
        if (!anchor || !target) {
            return
        }
        const { x, y, placement } = await computePosition(anchor, target, {
            strategy: 'fixed',
            placement: this.getEffectivePlacement(),
            middleware: this.createPositionMiddleware(),
        })
        if (placement) {
            this.resolvedPlacement = placement as LegacyMenuPlacement
        }
        const bounds = target.getBoundingClientRect?.()
        if (placement?.startsWith('left')) {
            const width = bounds?.width ?? 0
            const viewportWidth = typeof window === 'undefined' ? 0 : window.innerWidth
            target.style?.removeProperty('left')
            target.style?.setProperty('right', `${viewportWidth - x - width}px`)
        } else {
            target.style?.removeProperty('right')
            target.style?.setProperty('left', `${x}px`)
        }
        if (this.isBlockEndAnchored(placement)) {
            const height = bounds?.height ?? 0
            const viewportHeight = typeof window === 'undefined' ? 0 : window.innerHeight
            target.style?.removeProperty('top')
            target.style?.setProperty('bottom', `${viewportHeight - y - height}px`)
            return
        }
        target.style?.removeProperty('bottom')
        target.style?.setProperty('top', `${y}px`)
    }

    private isBlockEndAnchored(placement: string | undefined): boolean {
        if (!placement) {
            return false
        }
        return placement === 'top' ||
            placement.startsWith('top-') ||
            ((placement.startsWith('left') || placement.startsWith('right')) && placement.endsWith('-end'))
    }

    /**
     * The floating-ui middleware chain: gap offset, overflow flip, viewport
     * shift.
     */
    protected createPositionMiddleware(): Middleware[] {
        return [
            offset(PositionOffset),
            flip(),
            shift({ padding: PositionShiftPadding }),
        ]
    }

    /**
     * Motion hook: awaits live CSS animations or `animationend` on `.nested-surface`.
     */
    protected async animateSurface(mode: 'open' | 'close', generation?: number): Promise<void> {
        await this.waitForAnimations(mode, generation ?? this.lifecycle)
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
        if (this.isDisabledOrSoftDisabled) {
            return
        }
        this.clearTimer(this.closeTimer)
        this.closeTimer = undefined
        if (this.isHiding) {
            void this.show()
            return
        }
        if (this.open || this.openTimer !== undefined) {
            return
        }
        this.openTimer = setTimeout(() => {
            this.openTimer = undefined
            void this.show()
        }, this.openDelay)
    }

    /**
     * Starts (or re-arms) the hover-intent close timer: cancels a pending
     * open and closes after `closeDelay` ms, unless focus is currently within
     * the submenu (e.g. trigger focused/clicked or child item focused).
     */
    public scheduleClose(): void {
        this.clearTimer(this.openTimer)
        this.openTimer = undefined
        if (!this.open || this.closeTimer !== undefined || this.hasFocusWithin()) {
            return
        }
        this.closeTimer = setTimeout(() => {
            this.closeTimer = undefined
            if (!this.hasFocusWithin()) {
                void this.hide()
            }
        }, this.closeDelay)
    }

    /** Cancels any pending hover-intent open / close timers. */
    public cancelHoverTimers(): void {
        this.clearTimer(this.openTimer)
        this.clearTimer(this.closeTimer)
        this.openTimer = undefined
        this.closeTimer = undefined
    }

    /** Focuses the first interactive nested child (item or submenu). */
    public focusFirstItem(): void {
        const target = this.getNestedFocusableItems().find((item) =>
            (item.isInteractive ?? true) && !(item.isDisabled ?? item.disabled ?? false))
        target?.focus()
        this.updateNestedTabIndices()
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

    protected closeOpenDescendants(): void {
        for (const child of this.getNestedSubmenus()) {
            if (child.open) {
                void child.hide()
            }
        }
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
        return event.composedPath().some((node) =>
            node !== this && isLegacyMenuSubmenuNode(node) && (node as IMDCLegacyMenuSubmenu).open)
    }

    protected hasFocusWithin(): boolean {
        try {
            if (typeof this.matches === 'function' && this.matches(':focus-within')) {
                return true
            }
        } catch {
            // Ignore environments where :focus-within is unsupported.
        }
        return this.shadowRoot?.activeElement != null
    }

    protected readonly handleHostPointerEnter = (): void => {
        this.scheduleOpen()
    }

    protected readonly handleHostPointerLeave = (): void => {
        this.scheduleClose()
    }

    protected readonly handleHostFocusIn = (): void => {
        this.clearTimer(this.closeTimer)
        this.closeTimer = undefined
    }

    private readonly handleNestedPointerOver = (): void => {
        this.clearTimer(this.closeTimer)
        this.closeTimer = undefined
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
        const count = items.length
        const upwards = this.isBlockEndAnchored(this.resolvedPlacement || this.getEffectivePlacement())
        const openStep = RowEnterSpanMs / count
        const closeStep = RowExitSpanMs / count
        for (let index = 0; index < count; index++) {
            const element = items[index] as unknown as HTMLElement
            const openIndex = upwards ? count - 1 - index : index
            const closeIndex = upwards ? index : count - 1 - index
            element.style?.setProperty('--_menu-item-open-delay', `${openStep * openIndex}ms`)
            element.style?.setProperty('--_menu-item-close-delay', `${RowExitLeadMs + closeStep * closeIndex}ms`)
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
        if (action === 'open') {
            event.preventDefault()
            event.stopPropagation()
            void this.show().then(() => {
                this.focusFirstItem()
            })
            return
        }
        if (action === 'close') {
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
        const target = event.target as HTMLElement | null
        if (!target || target === this.triggerElement) {
            return
        }
        const surface = this.getSurfaceElement()
        const path = typeof event.composedPath === 'function' ? event.composedPath() : []
        const isFromNested = (typeof this.contains === 'function' && this.contains(target)) ||
            (typeof surface?.contains === 'function' && surface.contains(target)) ||
            path.includes(this)
        if (!isFromNested) {
            return
        }

        const isUp = event.key === 'ArrowUp'
        const isDown = event.key === 'ArrowDown'
        const isHome = event.key === 'Home'
        const isEnd = event.key === 'End'
        const isPrintable = event.key.length === 1 &&
            !event.ctrlKey && !event.metaKey && !event.altKey &&
            event.key !== ' '

        if (!isUp && !isDown && !isHome && !isEnd && !isPrintable) {
            return
        }

        event.preventDefault()
        event.stopPropagation()

        if (isPrintable) {
            this.handleNestedTypeahead(event.key)
            return
        }

        if (isHome) {
            this.activateEdgeNestedItem(true)
        } else if (isEnd) {
            this.activateEdgeNestedItem(false)
        } else if (isDown) {
            this.activateRelativeNestedItem(1)
        } else if (isUp) {
            this.activateRelativeNestedItem(-1)
        }
    }

    private isRovingFocusable(item: LegacyMenuSubmenuFocusableChild): boolean {
        const interactive = item.isInteractive ?? true
        const disabled = item.isDisabled ?? item.disabled ?? false
        return interactive && !disabled
    }

    private isItemFocused(item: LegacyMenuSubmenuFocusableChild): boolean {
        return typeof (item as unknown as HTMLElement).matches === 'function' &&
            (item as unknown as HTMLElement).matches(':focus-within')
    }

    protected updateNestedTabIndices(): void {
        const items = this.getNestedFocusableItems()
        if (items.length === 0) {
            return
        }
        const focusedItem = items.find((item) => this.isItemFocused(item))
        const firstFocusable = items.find((item) => this.isRovingFocusable(item))
        const itemToFocus = focusedItem && this.isRovingFocusable(focusedItem) ? focusedItem : firstFocusable

        for (const item of items) {
            if ('listTabIndex' in item) {
                item.listTabIndex = item === itemToFocus ? 0 : -1
            }
        }
    }

    private activateRelativeNestedItem(delta: 1 | -1): void {
        const items = this.getNestedFocusableItems()
        if (items.length === 0) {
            return
        }
        const focusedIndex = items.findIndex((item) => this.isItemFocused(item))
        const startIndex = focusedIndex === -1
            ? (delta > 0 ? 0 : items.length - 1)
            : focusedIndex + delta

        for (let i = 0; i < items.length; i++) {
            let index = startIndex + i * delta
            index = ((index % items.length) + items.length) % items.length
            const candidate = items[index]
            if (this.isRovingFocusable(candidate)) {
                candidate.focus()
                this.updateNestedTabIndices()
                return
            }
        }
    }

    private activateEdgeNestedItem(first: boolean): void {
        const items = this.getNestedFocusableItems()
        const target = first
            ? items.find((item) => this.isRovingFocusable(item))
            : [...items].reverse().find((item) => this.isRovingFocusable(item))
        if (target) {
            target.focus()
            this.updateNestedTabIndices()
        }
    }

    private handleNestedTypeahead(char: string): void {
        const next = `${this.typeaheadBuffer}${char.toLowerCase()}`
        let match = this.findNestedTypeaheadMatch(next)
        let buffer = next
        if (!match && next.length > 1) {
            buffer = char.toLowerCase()
            match = this.findNestedTypeaheadMatch(buffer)
        }
        this.typeaheadBuffer = buffer
        this.clearTypeaheadTimer()
        if (typeof setTimeout === 'function') {
            const timer = setTimeout(() => {
                this.typeaheadBuffer = ''
                this.typeaheadTimer = null
            }, this.typeaheadDelay)
            const withUnref = timer as unknown as { unref?: () => void }
            if (typeof withUnref.unref === 'function') {
                withUnref.unref()
            }
            this.typeaheadTimer = timer
        }
        if (match) {
            match.focus()
            this.updateNestedTabIndices()
        }
    }

    private findNestedTypeaheadMatch(prefix: string): LegacyMenuSubmenuFocusableChild | undefined {
        return this.getNestedFocusableItems().find((item) =>
            this.isRovingFocusable(item) && this.getNestedItemLabel(item).startsWith(prefix),
        )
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

    private clearTypeaheadTimer(): void {
        if (this.typeaheadTimer !== null) {
            clearTimeout(this.typeaheadTimer)
            this.typeaheadTimer = null
        }
    }

    private clearTimer(timer: ReturnType<typeof setTimeout> | undefined): void {
        if (timer !== undefined) {
            clearTimeout(timer)
        }
    }

    private showLayer(): void {
        const layer = this.getLayerElement()
        if (!layer || typeof layer.showPopover !== 'function') {
            return
        }
        if (layer.matches?.(':popover-open')) {
            return
        }
        try {
            layer.showPopover()
        } catch {
            // Ignore when element is detached or popover is unsupported.
        }
    }

    private hideLayer(): void {
        const layer = this.getLayerElement()
        if (!layer || typeof layer.hidePopover !== 'function') {
            return
        }
        if (!layer.matches?.(':popover-open')) {
            return
        }
        try {
            layer.hidePopover()
        } catch {
            // Ignore when element is detached or already closed.
        }
    }

    private startPositionTracking(): void {
        this.stopPositionTracking()
        const anchor = this.getAnchorElement()
        const target = this.getPositionTargetElement()
        if (!anchor || !target) {
            return
        }
        target.style?.setProperty('position', 'fixed')
        target.style?.setProperty('left', '0')
        target.style?.setProperty('top', '0')
        target.style?.removeProperty('right')
        target.style?.removeProperty('bottom')
        this.cleanupAutoUpdate = autoUpdate(anchor, target, () => {
            void this.updatePosition()
        })
    }

    private stopPositionTracking(): void {
        this.cleanupAutoUpdate?.()
        this.cleanupAutoUpdate = null
        const target = this.getPositionTargetElement()
        target?.style?.removeProperty('position')
        target?.style?.removeProperty('left')
        target?.style?.removeProperty('right')
        target?.style?.removeProperty('top')
        target?.style?.removeProperty('bottom')
    }

    private async waitForAnimations(mode: 'open' | 'close', generation: number): Promise<void> {
        const surface = this.getSurfaceElement()
        const animations = surface?.getAnimations?.({ subtree: true }) ?? []
        if (animations.length === 0) {
            return
        }
        const timeoutMs = (mode === 'open' ? SubmenuEnterMs : SubmenuExitMs) + 40
        await Promise.race([
            Promise.all(
                animations.map((animation) =>
                    animation.finished.catch(() => undefined),
                ),
            ),
            new Promise<void>((resolve) => {
                this.pendingAnimationResolve = resolve
                this.pendingAnimationTimer = setTimeout(() => {
                    this.pendingAnimationTimer = null
                    this.pendingAnimationResolve = null
                    resolve()
                }, timeoutMs)
            }),
        ])
        if (generation === this.lifecycle) {
            this.clearPendingAnimation()
        }
    }

    private clearPendingAnimation(): void {
        if (this.pendingAnimationTimer !== null) {
            clearTimeout(this.pendingAnimationTimer)
            this.pendingAnimationTimer = null
        }
        if (this.pendingAnimationResolve !== null) {
            const resolve = this.pendingAnimationResolve
            this.pendingAnimationResolve = null
            resolve()
        }
    }

    private readonly handleSurfaceAnimationEnd = (event: AnimationEvent): void => {
        if (event.target !== this.getSurfaceElement()) {
            return
        }
        if (event.animationName === 'mdc-legacy-submenu-enter') {
            this.clearPendingAnimation()
            for (const child of this.getNestedSubmenus()) {
                if (child.open) {
                    void child.reposition?.()
                }
            }
        } else if (event.animationName === 'mdc-legacy-submenu-exit') {
            this.clearPendingAnimation()
        }
    }

    private readonly handleTriggerClick = (event: Event): void => {
        if (this.isDisabledOrSoftDisabled) {
            event.preventDefault()
            event.stopPropagation()
            return
        }
        this.cancelHoverTimers()
        if (!this.open || this.isHiding) {
            void this.show()
        }
    }
}
