/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { customElement, property, query, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { mixinDelegatesAria } from '../../utils/aria'
import { composeMixin } from '../../utils/compose-mixin'
import {
    MenuDefaultFocus,
    MenuHoverIntentController,
    MenuKeyboardController,
    MenuSubmenuKeyActions,
    MenuTypeaheadController,
    MenuTypeaheadStrategies,
    resolveSubmenuKeyAction,
    type IMenuRovingItem,
} from '../../utils/menu'
import {
    OverlayDismissReasons,
    OverlayEscapeController,
    OverlayFocusReturnController,
    OverlayOutsideClickController,
    OverlayPlacements,
    OverlayPositioningController,
    OverlayPresenceController,
    OverlayPresencePhases,
    OverlayScrollDismissController,
    OverlayTreeController,
    OverlayWaapiMotionController,
} from '../../utils/overlay'
import { TriggerController, TriggerKinds } from '../../utils/trigger'
import '../elevation/elevation'
import { mixinElevationOptions } from '../elevation/elevation-options.mixin'
import '../focus-ring/focus-ring'
import '../icon/icon'
import '../ripple/ripple'
import { PopoverDismissReasons, PopoverPlacements } from '../popover/popover.interface'
import {
    ContextMenuClosedEvent,
    ContextMenuEntryTypes,
    ContextMenuHidingEvent,
    ContextMenuOpenedEvent,
    ContextMenuSelectEvent,
    ContextMenuShowingEvent,
    ContextMenuTriggerModes,
    ContextMenuTriggerSources,
    ContextMenuVariants,
    type ContextMenuEntry,
    type ContextMenuInteractiveEntry,
    type IMDCContextMenu,
    type IMDCContextMenuLifecycleDetail,
    type IMDCContextMenuSelectDetail,
} from './context-menu.interface'
import { ContextMenuStyles } from './context-menu.style'
import {
    findEntryById,
    isInteractiveEntry,
    resolveKeyboardTriggerCoordinates,
    resolveNextEntryIndex,
    toggleContextMenuEntry,
} from './internal/context-menu-state'

type ContextMenuKeyboardItem = ContextMenuEntry & IMenuRovingItem

const ValidVariants: readonly string[] = Object.values(ContextMenuVariants)
const ValidTriggerModes: readonly string[] = Object.values(ContextMenuTriggerModes)
const TypeaheadResetMs = 500
const ContextMenuOffsetPx = 2
const SubmenuOffsetPx = 4

const escapeSelectorValue = (value: string): string =>
    typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(value) : value

const resolveContextTriggerKinds = (mode: ContextMenuTriggerModes): ReadonlyArray<TriggerKinds> => {
    switch (mode) {
        case ContextMenuTriggerModes.Auto:
            return [TriggerKinds.ContextMenu, TriggerKinds.LongPress, TriggerKinds.Keyboard]
        case ContextMenuTriggerModes.ContextMenu:
            return [TriggerKinds.ContextMenu, TriggerKinds.Keyboard]
        case ContextMenuTriggerModes.LongPress:
            return [TriggerKinds.LongPress]
        case ContextMenuTriggerModes.Manual:
            return []
    }
}

const mapTriggerKindToSource = (kind: TriggerKinds): ContextMenuTriggerSources => {
    switch (kind) {
        case TriggerKinds.ContextMenu:
            return ContextMenuTriggerSources.ContextMenu
        case TriggerKinds.LongPress:
            return ContextMenuTriggerSources.LongPress
        case TriggerKinds.Keyboard:
            return ContextMenuTriggerSources.Keyboard
        default:
            return ContextMenuTriggerSources.Programmatic
    }
}

/**
 * A Material Design 3 Context Menu component, modeled primarily after
 * Android (long-press + right-click + keyboard) and Flutter's `ContextMenuController`
 * global exclusivity.
 *
 * Separates Data/State (`internal/context-menu-state.ts`),
 * Behavior (`TriggerController` + atomic `utils/overlay` & `utils/menu` controllers),
 * and UI (`context-menu.style.ts` + `context-menu.ts`).
 *
 * @element mdc-context-menu
 * @slot - Target region wrapped by the context menu.
 * @slot menu - Optional custom menu content overriding the data-driven `items` renderer.
 *
 * @fires context-menu-showing - Cancelable event before the menu opens.
 * @fires context-menu-opened - Dispatched after the menu has opened.
 * @fires context-menu-hiding - Cancelable event before the menu closes.
 * @fires context-menu-closed - Dispatched after the menu has closed.
 * @fires context-menu-select - Dispatched when an item is activated.
 */
@customElement('mdc-context-menu')
export class MDCContextMenu extends composeMixin(
    mixinDelegatesAria,
    mixinElevationOptions,
)(LitElement) implements IMDCContextMenu {

    static override styles = ContextMenuStyles

    @property({ type: Boolean, reflect: true })
    public open: boolean = false

    @property({ type: Array })
    public items: ReadonlyArray<ContextMenuEntry> = []

    @property({ type: String, reflect: true })
    public variant: ContextMenuVariants = ContextMenuVariants.Standard

    @property({ type: String, reflect: true })
    public placement: PopoverPlacements = PopoverPlacements.BottomStart

    @property({ type: String, reflect: true })
    public trigger: ContextMenuTriggerModes = ContextMenuTriggerModes.Auto

    @property({ type: Number, attribute: 'long-press-delay' })
    public longPressDelay: number = 500

    @property({ type: Boolean, reflect: true })
    public quick: boolean = false

    @property({ type: Boolean, reflect: true, attribute: 'close-on-select' })
    public closeOnSelect: boolean = true

    @property({ type: Boolean, reflect: true, attribute: 'close-on-scroll' })
    public closeOnScroll: boolean = true

    @property({ type: String, reflect: true })
    public for: string = ''

    @property({ type: String })
    public label: string | null = null

    @property({ type: Boolean, reflect: true })
    public pressing: boolean = false

    @state()
    private activeIndex: number = -1

    @state()
    private expandedSubmenuIds: ReadonlyArray<string> = []

    @state()
    private hasCustomMenuSlot: boolean = false

    @query('.surface')
    private readonly surfaceElement!: HTMLElement | null

    @query('slot[name="menu"]')
    private readonly menuSlotElement!: HTMLSlotElement | null

    private lastTriggerSource: ContextMenuTriggerSources = ContextMenuTriggerSources.Programmatic
    private lastTriggerPoint: { x: number; y: number } | null = null
    private targetSubmenuId: string | null = null

    private readonly triggerController = new TriggerController(this, {
        getKinds: () => resolveContextTriggerKinds(this.trigger),
        getLongPressDelay: () => this.longPressDelay,
        onPressingChange: (pressing) => {
            this.pressing = pressing
        },
        onOpen: ({ kind, x, y }) => {
            const source = mapTriggerKindToSource(kind)
            if (x !== undefined && y !== undefined) {
                void this.showAt(x, y, source)
            } else {
                void this.show()
            }
        },
    })

    private readonly overlayTree = new OverlayTreeController(this, {
        exclusiveGroup: 'mdc-context-menu',
        getSurfaceElement: () => this.surfaceElement,
    })

    private readonly positioning = new OverlayPositioningController(this, {
        getSurfaceElement: () => this.surfaceElement,
        getAnchorElement: () => this.resolveTargetElement(),
        placement: () => this.placement,
        offset: ContextMenuOffsetPx,
        flip: true,
    })

    private readonly submenuPositioning = new OverlayPositioningController(this, {
        getSurfaceElement: () => this.getActiveSubmenuSurfaceElement(),
        getAnchorElement: () => this.getActiveSubmenuTriggerElement(),
        placement: OverlayPlacements.RightStart,
        offset: SubmenuOffsetPx,
        flip: true,
        shift: 8,
    })

    private readonly outsideClick = new OverlayOutsideClickController(this, {
        getBoundaries: () => [
            this.surfaceElement,
            ...this.overlayTree.getOpenDescendantSurfaces(),
        ],
        onDismiss: (reason) => {
            void this.hide(reason as PopoverDismissReasons)
        },
    })

    private readonly escapeDismiss = new OverlayEscapeController(this, {
        canDismiss: () => this.overlayTree.isDeepestLeaf(),
        onDismiss: (reason) => {
            void this.hide(reason as PopoverDismissReasons)
        },
    })

    private readonly scrollDismiss = new OverlayScrollDismissController(this, {
        isEnabled: () => this.closeOnScroll,
        onDismiss: (reason) => {
            void this.hide(reason as PopoverDismissReasons)
        },
    })

    private readonly focusReturn = new OverlayFocusReturnController(this)

    private readonly motion = new OverlayWaapiMotionController(this, {
        getSurfaceElement: () => this.surfaceElement,
        getPlacement: () => this.placement,
        quick: () => this.quick,
    })

    private readonly presence = new OverlayPresenceController(this, {
        tree: this.overlayTree,
        positioning: this.positioning,
        dismissals: [this.outsideClick, this.escapeDismiss, this.scrollDismiss],
        focusReturn: this.focusReturn,
        animator: this.motion,
        deferOpenChangeOnClose: true,
        onOpenChange: (nextOpen) => {
            if (this.open !== nextOpen) {
                this.open = nextOpen
            }
            if (!nextOpen) {
                this.closeAllSubmenus()
                this.activeIndex = -1
                this.typeahead.reset()
            }
        },
        onBeforeShow: () => this.dispatchLifecycleEvent(ContextMenuShowingEvent, true),
        onShown: () => {
            this.focusFirstItem()
            this.dispatchLifecycleEvent(ContextMenuOpenedEvent, false)
        },
        onBeforeHide: (reason) => this.dispatchLifecycleEvent(
            ContextMenuHidingEvent,
            true,
            reason as PopoverDismissReasons,
        ),
        onHidden: (reason) => {
            this.dispatchLifecycleEvent(
                ContextMenuClosedEvent,
                false,
                reason as PopoverDismissReasons,
            )
        },
    })

    private readonly typeahead = new MenuTypeaheadController<ContextMenuKeyboardItem>(this, {
        getItems: () => this.items as ReadonlyArray<ContextMenuKeyboardItem>,
        getLabel: (entry) => (isInteractiveEntry(entry) ? entry.label : ''),
        isFocusable: isInteractiveEntry,
        getDelay: () => TypeaheadResetMs,
        getStrategy: () => MenuTypeaheadStrategies.FromCurrent,
        getCurrentIndex: () => this.activeIndex,
    })

    private readonly keyboard = new MenuKeyboardController<ContextMenuKeyboardItem>(this, {
        getItems: () => this.items as ReadonlyArray<ContextMenuKeyboardItem>,
        isFocusable: isInteractiveEntry,
        getCurrentIndex: () => this.activeIndex,
        allowHorizontal: false,
        getDefaultFocus: () => MenuDefaultFocus.FirstItem,
        getRootElement: () => this.surfaceElement,
        shouldHandleEvent: () => !this.hasCustomMenuSlot && this.items.length > 0,
        focusItem: (_entry, index) => this.focusEntryAt(index),
        typeahead: this.typeahead,
    })

    private readonly submenuHoverIntent = new MenuHoverIntentController(this, {
        isOpen: () => this.targetSubmenuId !== null && this.expandedSubmenuIds.includes(this.targetSubmenuId),
        isDisabled: () => {
            if (!this.targetSubmenuId) {
                return true
            }
            const entry = findEntryById(this.targetSubmenuId)(this.items)
            return !entry || Boolean(entry.disabled)
        },
        getOpenDelay: () => 0,
        getCloseDelay: () => 0,
        toggleOnClick: true,
        hasFocusWithin: () => this.hasActiveSubmenuFocusWithin(),
        onOpen: () => {
            if (this.targetSubmenuId) {
                this.openSubmenu(this.targetSubmenuId)
            }
        },
        onClose: () => {
            if (this.targetSubmenuId) {
                this.closeSubmenu(this.targetSubmenuId)
            }
        },
    })

    public override connectedCallback(): void {
        super.connectedCallback()
        this.syncTriggerTarget()
    }

    public override disconnectedCallback(): void {
        this.closeAllSubmenus()
        super.disconnectedCallback()
    }

    protected override firstUpdated(): void {
        this.syncTriggerTarget()
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        const hasSlotMenu = this.menuSlotElement
            ? this.menuSlotElement.assignedNodes({ flatten: true }).length > 0
            : this.querySelector('[slot="menu"]') !== null
        if (this.hasCustomMenuSlot !== hasSlotMenu) {
            this.hasCustomMenuSlot = hasSlotMenu
        }
    }

    protected override updated(changedProperties: PropertyValues<this>): void {
        super.updated(changedProperties)

        if (changedProperties.has('variant') && !ValidVariants.includes(this.variant)) {
            throw new Error(`Invalid mdc-context-menu variant "${this.variant}". Expected one of: ${ValidVariants.join(', ')}`)
        }
        if (changedProperties.has('trigger') && !ValidTriggerModes.includes(this.trigger)) {
            throw new Error(`Invalid mdc-context-menu trigger "${this.trigger}". Expected one of: ${ValidTriggerModes.join(', ')}`)
        }

        if (changedProperties.has('for')) {
            this.syncTriggerTarget()
        }

        if (changedProperties.has('open')) {
            if (this.open && !this.presence.opened) {
                void this.show()
            } else if (!this.open && this.presence.opened) {
                void this.presence.hide(OverlayDismissReasons.Programmatic)
            } else if (
                this.open
                && this.presence.phase === OverlayPresencePhases.Open
                && !this.positioning.isTracking()
            ) {
                this.presence.syncOpenSideEffects(false)
            }
        }
    }

    public async showAt(
        x: number,
        y: number,
        source: ContextMenuTriggerSources = ContextMenuTriggerSources.Programmatic,
    ): Promise<void> {
        this.lastTriggerSource = source
        this.lastTriggerPoint = { x, y }
        this.closeAllSubmenus()
        await this.presence.showAt(x, y)
    }

    public async show(): Promise<void> {
        const target = this.resolveTargetElement()
        if (target && typeof document !== 'undefined') {
            const coords = resolveKeyboardTriggerCoordinates(target.getBoundingClientRect())
            await this.showAt(coords.x, coords.y, ContextMenuTriggerSources.Programmatic)
            return
        }
        this.lastTriggerSource = ContextMenuTriggerSources.Programmatic
        this.lastTriggerPoint = null
        await this.presence.show()
    }

    public async hide(reason: PopoverDismissReasons = PopoverDismissReasons.Programmatic): Promise<void> {
        await this.presence.hide(reason)
    }

    protected override render(): TemplateResult {
        const menuLabel = this.label ?? this.ariaLabel ?? undefined
        return html`
            <div class="target" part="target">
                <slot></slot>
            </div>
            <div
                class="surface"
                part="surface"
                role="menu"
                aria-label=${menuLabel ?? nothing}
                tabindex="-1"
                @keydown=${this.handleMenuKeyDown}
            >
                <mdc-elevation class="elevation" part="elevation" exportparts="surface: elevation-surface"></mdc-elevation>
                <div class="list" part="list" role="none">
                    <slot name="menu" @slotchange=${this.handleMenuSlotChange}></slot>
                    ${this.hasCustomMenuSlot ? nothing : this.renderEntries(this.items)}
                </div>
            </div>
        `
    }

    private renderEntries(entries: ReadonlyArray<ContextMenuEntry>, isNested = false): TemplateResult[] {
        return entries.map((entry, index) => {
            if (entry.type === ContextMenuEntryTypes.Divider) {
                return html`<div class="menu-divider" part="divider" role="separator"></div>`
            }
            if (entry.type === ContextMenuEntryTypes.Label) {
                return html`<div class="menu-label" part="headline" role="presentation">${entry.label}</div>`
            }
            if (entry.type === ContextMenuEntryTypes.Submenu) {
                const isExpanded = this.expandedSubmenuIds.includes(entry.id)
                const isActive = !isNested && index === this.activeIndex
                return html`
                    <div
                        class="submenu-row"
                        role="none"
                        @pointerenter=${() => this.handleSubmenuPointerEnter(entry.id)}
                        @pointerleave=${() => this.handleSubmenuPointerLeave(entry.id)}
                        @focusin=${this.submenuHoverIntent.handleFocusIn}
                    >
                        <button
                            type="button"
                            part="option"
                            class=${classMap({
                                'menu-item': true,
                                'destructive': Boolean(entry.destructive),
                            })}
                            role="menuitem"
                            aria-haspopup="menu"
                            aria-expanded=${String(isExpanded)}
                            aria-disabled=${entry.disabled ? 'true' : 'false'}
                            tabindex=${isActive ? '0' : '-1'}
                            data-entry-id=${entry.id}
                            @click=${(event: Event) => this.handleSubmenuTriggerClick(entry.id, event)}
                        >
                            <mdc-ripple part="ripple" exportparts="surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer" ?disabled=${Boolean(entry.disabled)}></mdc-ripple>
                            <mdc-focus-ring part="focus-ring"></mdc-focus-ring>
                            ${entry.icon ? html`<mdc-icon class="item-icon" part="icon" exportparts="container: icon-container">${entry.icon}</mdc-icon>` : nothing}
                            <span class="item-label" part="label">${entry.label}</span>
                            <mdc-icon class="submenu-arrow" part="trailing-icon" exportparts="container: icon-container">chevron_right</mdc-icon>
                        </button>
                        ${isExpanded ? html`
                            <div
                                class="submenu-surface"
                                part="menu"
                                role="menu"
                                aria-label=${entry.label}
                                data-submenu-for=${entry.id}
                            >
                                <mdc-elevation class="elevation" part="elevation" exportparts="surface: elevation-surface"></mdc-elevation>
                                <div class="list" part="list" role="none">
                                    ${this.renderEntries(entry.children, true)}
                                </div>
                            </div>
                        ` : nothing}
                    </div>
                `
            }

            const role = entry.type === ContextMenuEntryTypes.Checkbox
                ? 'menuitemcheckbox'
                : entry.type === ContextMenuEntryTypes.Radio
                    ? 'menuitemradio'
                    : 'menuitem'

            const isCheckable = entry.type === ContextMenuEntryTypes.Checkbox || entry.type === ContextMenuEntryTypes.Radio
            const isChecked = isCheckable ? entry.checked : false
            const isActive = !isNested && index === this.activeIndex

            return html`
                <button
                    type="button"
                    part="option"
                    class=${classMap({
                        'menu-item': true,
                        'destructive': Boolean(entry.destructive),
                    })}
                    role=${role}
                    aria-checked=${isCheckable ? String(isChecked) : nothing}
                    aria-disabled=${entry.disabled ? 'true' : 'false'}
                    aria-keyshortcuts=${entry.shortcut ?? nothing}
                    tabindex=${isActive ? '0' : '-1'}
                    data-entry-id=${entry.id}
                    @pointerenter=${() => {
                        if (!isNested) {
                            this.closeAllSubmenus()
                        }
                    }}
                    @click=${() => this.activateEntry(entry, index)}
                >
                    <mdc-ripple part="ripple" exportparts="surface: ripple-surface, hover-state-layer, focus-state-layer, press-state-layer" ?disabled=${Boolean(entry.disabled)}></mdc-ripple>
                    <mdc-focus-ring part="focus-ring"></mdc-focus-ring>
                    ${this.renderLeadingIndicator(entry)}
                    <span class="item-label" part="label">${entry.label}</span>
                    ${entry.shortcut ? html`<span class="item-shortcut" part="shortcut" aria-hidden="true">${entry.shortcut}</span>` : nothing}
                </button>
            `
        })
    }

    private renderLeadingIndicator(entry: ContextMenuInteractiveEntry): TemplateResult | typeof nothing {
        if (entry.type === ContextMenuEntryTypes.Checkbox) {
            return entry.checked
                ? html`<mdc-icon class="item-indicator" part="indicator" exportparts="container: icon-container">check</mdc-icon>`
                : html`<span class="item-indicator-placeholder" aria-hidden="true"></span>`
        }
        if (entry.type === ContextMenuEntryTypes.Radio) {
            return html`<mdc-icon class="item-indicator" part="indicator" exportparts="container: icon-container">${entry.checked ? 'radio_button_checked' : 'radio_button_unchecked'}</mdc-icon>`
        }
        if (entry.icon) {
            return html`<mdc-icon class="item-icon" part="icon" exportparts="container: icon-container">${entry.icon}</mdc-icon>`
        }
        return nothing
    }

    private activateEntry(entry: ContextMenuInteractiveEntry, index: number): void {
        if (entry.disabled) return
        this.activeIndex = index

        const isCheckable = entry.type === ContextMenuEntryTypes.Checkbox || entry.type === ContextMenuEntryTypes.Radio
        if (isCheckable) {
            this.items = toggleContextMenuEntry(entry.id)(this.items)
        }

        const updatedEntry = isCheckable
            ? ({ ...entry, checked: entry.type === ContextMenuEntryTypes.Radio ? true : !entry.checked } as ContextMenuInteractiveEntry)
            : entry

        this.dispatchEvent(new CustomEvent<IMDCContextMenuSelectDetail>(ContextMenuSelectEvent, {
            bubbles: true,
            composed: true,
            detail: {
                menu: this,
                item: updatedEntry,
                items: this.items,
            },
        }))

        if (this.closeOnSelect && !isCheckable) {
            void this.hide(PopoverDismissReasons.Programmatic)
        }
    }

    private get activeSubmenuId(): string | null {
        return this.expandedSubmenuIds[0] ?? null
    }

    private getActiveSubmenuTriggerElement(): HTMLElement | null {
        const id = this.activeSubmenuId
        if (!id) {
            return null
        }
        return this.shadowRoot?.querySelector<HTMLElement>(`[data-entry-id="${escapeSelectorValue(id)}"]`) ?? null
    }

    private getActiveSubmenuSurfaceElement(): HTMLElement | null {
        const id = this.activeSubmenuId
        if (!id) {
            return null
        }
        return this.shadowRoot?.querySelector<HTMLElement>(`[data-submenu-for="${escapeSelectorValue(id)}"]`) ?? null
    }

    private hasActiveSubmenuFocusWithin(): boolean {
        const active = this.shadowRoot?.activeElement ?? null
        if (!active) {
            return false
        }
        const trigger = this.getActiveSubmenuTriggerElement()
        const surface = this.getActiveSubmenuSurfaceElement()
        return Boolean((trigger && trigger.contains(active)) || (surface && surface.contains(active)))
    }

    private handleSubmenuPointerEnter(id: string): void {
        if (this.targetSubmenuId !== id) {
            this.submenuHoverIntent.cancel()
            this.targetSubmenuId = id
        }
        this.submenuHoverIntent.handlePointerEnter()
    }

    private handleSubmenuPointerLeave(id: string): void {
        if (this.targetSubmenuId === id) {
            this.submenuHoverIntent.handlePointerLeave()
        }
    }

    private handleSubmenuTriggerClick(id: string, event: Event): void {
        if (this.targetSubmenuId !== id) {
            this.submenuHoverIntent.cancel()
            this.targetSubmenuId = id
        }
        this.submenuHoverIntent.handleTriggerClick(event)
    }

    private openSubmenu(id: string): void {
        if (!this.expandedSubmenuIds.includes(id)) {
            this.expandedSubmenuIds = [id]
            void this.positionSubmenu(id)
        }
    }

    private closeSubmenu(id: string): void {
        if (!this.expandedSubmenuIds.includes(id)) {
            return
        }
        this.expandedSubmenuIds = this.expandedSubmenuIds.filter((item) => item !== id)
        if (this.expandedSubmenuIds.length === 0) {
            this.submenuPositioning.stop()
        }
    }

    private closeAllSubmenus(): void {
        this.submenuHoverIntent.cancel()
        this.targetSubmenuId = null
        if (this.expandedSubmenuIds.length > 0) {
            this.expandedSubmenuIds = []
        }
        this.submenuPositioning.stop()
    }

    private async positionSubmenu(id: string): Promise<void> {
        await this.updateComplete
        if (!this.isConnected || !this.open || this.activeSubmenuId !== id) {
            return
        }
        this.submenuPositioning.start()
        await this.submenuPositioning.update()
    }

    private handleMenuSlotChange = (event: Event): void => {
        const slot = event.target as HTMLSlotElement
        this.hasCustomMenuSlot = slot.assignedNodes({ flatten: true }).length > 0
    }

    private handleMenuKeyDown = (event: KeyboardEvent): void => {
        if (this.hasCustomMenuSlot || this.items.length === 0) return
        if (this.keyboard.handleKeydown(event)) {
            return
        }

        const current = this.items[this.activeIndex]
        if (!current || current.type !== ContextMenuEntryTypes.Submenu) {
            return
        }

        const action = resolveSubmenuKeyAction(event.key, {
            open: this.expandedSubmenuIds.includes(current.id),
            disabled: Boolean(current.disabled),
            isRtl: false,
        })
        if (action === MenuSubmenuKeyActions.Open && event.key === 'ArrowRight') {
            event.preventDefault()
            this.targetSubmenuId = current.id
            this.openSubmenu(current.id)
        } else if (action === MenuSubmenuKeyActions.Close && event.key === 'ArrowLeft') {
            event.preventDefault()
            this.closeSubmenu(current.id)
        }
    }

    private focusFirstItem(): void {
        if (this.hasCustomMenuSlot) {
            this.surfaceElement?.focus()
            return
        }
        const first = resolveNextEntryIndex('first', -1)(this.items)
        if (first !== -1) {
            this.keyboard.applyDefaultFocus()
        } else {
            this.surfaceElement?.focus()
        }
    }

    private focusEntryAt(index: number): void {
        if (index < 0 || index >= this.items.length) return
        const entry = this.items[index]
        if (!isInteractiveEntry(entry)) return
        this.activeIndex = index
        void this.updateComplete.then(() => {
            const el = this.shadowRoot?.querySelector<HTMLElement>(`[data-entry-id="${escapeSelectorValue(entry.id)}"]`)
            el?.focus()
        })
    }

    private resolveTargetElement(): HTMLElement | null {
        if (typeof document !== 'undefined' && this.for) {
            const root = this.getRootNode()
            if (root instanceof Document || root instanceof ShadowRoot) {
                const external = root.querySelector<HTMLElement>(`#${escapeSelectorValue(this.for)}`)
                if (external) return external
            }
        }
        return this
    }

    private syncTriggerTarget(): void {
        this.triggerController.setTarget(this.resolveTargetElement())
    }

    private dispatchLifecycleEvent(
        name: string,
        cancelable: boolean,
        reason?: PopoverDismissReasons,
    ): boolean {
        const detail: IMDCContextMenuLifecycleDetail = {
            menu: this,
            source: this.lastTriggerSource,
            ...(this.lastTriggerPoint ? { x: this.lastTriggerPoint.x, y: this.lastTriggerPoint.y } : {}),
            ...(reason ? { reason } : {}),
        }
        return this.dispatchEvent(new CustomEvent<IMDCContextMenuLifecycleDetail>(name, {
            bubbles: true,
            composed: true,
            cancelable,
            detail,
        }))
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'mdc-context-menu': MDCContextMenu
    }
}
