/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Internal base class for `mdc-list-item` — a single Material Design 3 Expressive list row.
 *
 * The item renders one of three native roots depending on `type`:
 *
 * - `link`   → `<a>`      (navigates to `href`, forced when `href` is set)
 * - `button` → `<button>` (activates on Enter / Space / click)
 * - `text`   → `<li>`     (non-interactive; hosts a `control` slot, e.g. checkbox)
 *
 * When `expandable` is set or the `children` slot contains child `mdc-list-item`
 * elements, the row acts as an accordion parent: clicking/activating toggles
 * `expanded`, animates the nested `children` slot, and updates segmented shapes.
 */
import { html, isServer, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, queryAssignedElements, queryAssignedNodes, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { mixinDelegatesAria } from '../../../utils/aria'
import { mixinDisabledCursor, mixinSoftDisabled } from '../../../utils/behaviors'
import { composeMixin } from '../../../utils/compose-mixin'
import { mixinFocusRingOptions } from '../../focus-ring/focus-ring-options.mixin'
import { mixinRippleOptions } from '../../ripple/ripple-options.mixin'
import {
    ListItemRequestActivationEvent,
    ListItemSelector,
    type IMDCListItem,
    type IMDCListItemRequestActivationEventDetail,
    type ListItemPosition,
    type ListItemType,
    type ListSelectionMode,
    type ListSwipePrimaryMode,
    type ListSwipeSide,
    type ListSwipeState,
    type ListVariant,
} from '../list.interface'
import { ListItemStyles } from '../list-item.style'
import {
    ListItemChildrenChangeEvent,
    ListItemExpansionController,
    type IListItemExpansionHost,
} from './list-item-expansion-controller'
import {
    ListItemSwipeController,
    type IListItemSwipeHost,
} from './list-item-swipe-controller'

export { ListItemChildrenChangeEvent }

export abstract class BaseListItem extends composeMixin(
    mixinDelegatesAria,
    mixinRippleOptions,
    mixinFocusRingOptions,
    mixinSoftDisabled,
    mixinDisabledCursor,
)(LitElement) implements IMDCListItem, IListItemSwipeHost, IListItemExpansionHost {

    static override styles = ListItemStyles

    static override shadowRootOptions = { ...LitElement.shadowRootOptions, delegatesFocus: true }

    /** The interactive role of the item. */
    @property({ type: String, reflect: true })
    public type: ListItemType = 'text'

    /** Disables the item. Link items are never disabled. */
    @property({ type: Boolean, reflect: true })
    public override disabled = false

    /** Disabled state inherited from parent `mdc-list` or expandable parent. */
    @property({ type: Boolean })
    public listDisabled = false

    /** Whether a parent `mdc-list` manages segmented positions across runs. */
    public listManaged = false

    /** The destination URL. Forces `type` to `link` when set. */
    @property({ type: String, reflect: true })
    public href: string = ''

    /** The target of the link (e.g. `_blank`). */
    @property({ type: String, reflect: true })
    public target: string = ''

    /** Marks the item as selected (MD3 secondary-container highlight). */
    @property({ type: Boolean, reflect: true })
    public selected = false

    /** Visual variant synced from parent `mdc-list` or set directly. */
    @property({ type: String, reflect: true })
    public variant: ListVariant = 'standard'

    /** Position within a contiguous segmented run. */
    @property({ type: String, reflect: true })
    public position: ListItemPosition = 'single'

    /** Selection mode synced from parent `mdc-list`. */
    @property({ type: String })
    public selectionMode: ListSelectionMode = 'none'

    /** Whether the item can expand/collapse nested `children` items. */
    @property({ type: Boolean, reflect: true })
    public expandable = false

    /** Whether the `children` slot is currently expanded. */
    @property({ type: Boolean, reflect: true })
    public expanded = false

    /** Current swipe reveal state (`'closed'`, `'open-start'`, or `'open-end'`). */
    @property({ type: String, reflect: true, attribute: 'swipe-state' })
    public swipeState: ListSwipeState = 'closed'

    /** Primary action full-swipe commit mode (`'none'`, `'indirect'`, `'direct'`). */
    @property({ type: String, reflect: true, attribute: 'swipe-primary-mode' })
    public swipePrimaryMode: ListSwipePrimaryMode = 'none'

    /** Disables horizontal swipe gestures even when swipe action slots are populated. */
    @property({ type: Boolean, reflect: true, attribute: 'swipe-disabled' })
    public swipeDisabled = false

    /** Roving tabindex value assigned by the parent `mdc-list`. */
    @property({ type: Number })
    public listTabIndex = 0

    /** Set when the `control` slot is populated. */
    @state()
    public hasControl = false
    /** Set when the `start` slot is populated. */
    @state()
    public hasStart = false
    /** Set when the `overline` slot is populated. */
    @state()
    public hasOverline = false
    /** Set when the `headline` slot is populated. */
    @state()
    public hasHeadline = false
    /** Set when the `supporting-text` slot is populated. */
    @state()
    public hasSupportingText = false
    /** Set when the `trailing-supporting-text` slot is populated. */
    @state()
    public hasTrailingSupportingText = false
    /** Set when the `end` slot is populated. */
    @state()
    public hasEnd = false
    /** Set when the `children` slot has `mdc-list-item` children. */
    @state()
    public hasChildren = false
    /** Set when the `swipe-start` slot is populated. */
    @state()
    public hasSwipeStart = false
    /** Set when the `swipe-end` slot is populated. */
    @state()
    public hasSwipeEnd = false

    @query('.container')
    protected readonly rootElement!: HTMLElement | null
    @query('.swipe-row')
    private readonly swipeRowElement!: HTMLElement | null
    @query('.swipe-actions.start .swipe-actions-track')
    private readonly swipeStartTrackElement!: HTMLElement | null
    @query('.swipe-actions.end .swipe-actions-track')
    private readonly swipeEndTrackElement!: HTMLElement | null
    @queryAssignedElements({ slot: 'control', flatten: true })
    private readonly assignedControls!: HTMLElement[]
    @queryAssignedElements({ slot: 'start', flatten: true })
    private readonly assignedStarts!: HTMLElement[]
    @queryAssignedElements({ slot: 'overline', flatten: true })
    private readonly assignedOverlines!: HTMLElement[]
    @queryAssignedElements({ slot: 'headline', flatten: true })
    private readonly assignedHeadlines!: HTMLElement[]
    @queryAssignedElements({ slot: 'supporting-text', flatten: true })
    private readonly assignedSupportingTexts!: HTMLElement[]
    @queryAssignedElements({ slot: 'trailing-supporting-text', flatten: true })
    private readonly assignedTrailingSupportingTexts!: HTMLElement[]
    @queryAssignedElements({ slot: 'end', flatten: true })
    private readonly assignedEnds!: HTMLElement[]
    @queryAssignedElements({ slot: 'swipe-start', flatten: true })
    private readonly assignedSwipeStarts!: HTMLElement[]
    @queryAssignedElements({ slot: 'swipe-end', flatten: true })
    private readonly assignedSwipeEnds!: HTMLElement[]
    @queryAssignedElements({ slot: 'children', selector: ListItemSelector, flatten: true })
    private readonly assignedChildren!: IMDCListItem[]
    @queryAssignedNodes({ flatten: true })
    private readonly assignedDefaultNodes!: Node[]
    @query('.children-collapse')
    private readonly childrenCollapseElement!: HTMLElement | null

    private readonly expansionController = new ListItemExpansionController(this)
    private readonly swipeController = new ListItemSwipeController(this)

    /** Kept for internal state/haptic coordination and unit test hooks. */
    private get swipePrimaryReady(): boolean {
        return this.swipeController.primaryReady
    }
    private set swipePrimaryReady(value: boolean) {
        this.swipeController.primaryReady = value
    }

    private get cachedChildItems(): IMDCListItem[] {
        return this.expansionController.childItems
    }
    private set cachedChildItems(items: IMDCListItem[]) {
        this.expansionController.setChildItems(items)
    }

    /** Slotted child `mdc-list-item` elements in the `children` slot. */
    public get childItems(): IMDCListItem[] {
        return this.expansionController.childItems
    }

    /** Whether the item can expand (`expandable` attribute or has child items). */
    public get isExpandable(): boolean {
        return this.expandable || this.hasChildren
    }

    /** Whether either `swipe-start` or `swipe-end` contains action elements. */
    public get hasSwipeActions(): boolean {
        return this.hasSwipeStart || this.hasSwipeEnd
    }

    /** Whether the item is interactive (`button` or `link` type). */
    public get isInteractive(): boolean {
        return this.type !== 'text'
    }

    /** Whether the item is disabled (always false for `link` items). */
    public get isDisabled(): boolean {
        return (this.disabled || this.listDisabled) && this.type !== 'link'
    }

    /** Whether the item is disabled or soft-disabled (always false for `link` items). */
    public override get isDisabledOrSoftDisabled(): boolean {
        return (this.disabled || this.listDisabled || this.softDisabled) && this.type !== 'link'
    }

    public override get rippleControl(): HTMLElement | null {
        return this.isInteractive ? this.rootElement : null
    }
    public override get focusRingControl(): HTMLElement | null {
        return this.isInteractive ? this.rootElement : null
    }

    public getSwipeRowElement = (): HTMLElement | null => this.swipeRowElement
    public getSwipeStartTrackElement = (): HTMLElement | null => this.swipeStartTrackElement
    public getSwipeEndTrackElement = (): HTMLElement | null => this.swipeEndTrackElement
    public getAssignedSwipeStarts = (): HTMLElement[] => this.assignedSwipeStarts
    public getAssignedSwipeEnds = (): HTMLElement[] => this.assignedSwipeEnds
    public getCollapseElement = (): HTMLElement | null => this.childrenCollapseElement
    public getAssignedChildren = (): IMDCListItem[] => this.assignedChildren

    public constructor() {
        super()
        if (isServer) {
            return
        }
        // The focus ring sits just inside the container for list items.
        this.focusRingInward = true
        this.addEventListener('keydown', this.handleHostKeydown)
        this.addEventListener('click', this.swipeController.handleHostClick)
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        // A list item with a destination URL is always a link.
        if (this.href) {
            this.type = 'link'
        } else if (this.isExpandable && this.type === 'text') {
            this.type = 'button'
        }
    }

    protected override firstUpdated(changedProperties: PropertyValues<this>): void {
        super.firstUpdated(changedProperties)
        if (isServer) {
            return
        }
        this.hasControl = this.assignedControls.length > 0
        this.hasStart = this.assignedStarts.length > 0
        this.hasOverline = this.assignedOverlines.length > 0
        this.hasSupportingText = this.assignedSupportingTexts.length > 0
        this.hasTrailingSupportingText = this.assignedTrailingSupportingTexts.length > 0
        this.hasEnd = this.assignedEnds.length > 0
        this.hasHeadline = this.assignedHeadlines.length > 0 || this.assignedDefaultNodes.length > 0
        if (this.assignedChildren.length > 0 && !this.hasChildren) {
            this.expansionController.handleChildrenSlotChange()
        }
        if (this.assignedSwipeStarts.length > 0 && !this.hasSwipeStart) {
            this.swipeController.handleSwipeStartSlotChange()
        }
        if (this.assignedSwipeEnds.length > 0 && !this.hasSwipeEnd) {
            this.swipeController.handleSwipeEndSlotChange()
        }
    }

    protected override updated(changedProperties: PropertyValues<this>): void {
        super.updated(changedProperties)
        this.swipeController.syncAttributes()
        if (
            changedProperties.has('hasSwipeStart') ||
            changedProperties.has('hasSwipeEnd') ||
            changedProperties.has('swipeState')
        ) {
            this.swipeController.measureSwipeTracks()
        }
        if (
            changedProperties.has('expanded') ||
            changedProperties.has('variant') ||
            changedProperties.has('selectionMode') ||
            changedProperties.has('disabled') ||
            changedProperties.has('listDisabled') ||
            changedProperties.has('hasChildren')
        ) {
            if (!this.listManaged) {
                this.expansionController.syncStandaloneChildren()
            }
        }
        if (
            changedProperties.has('expanded') ||
            (changedProperties as Map<string, unknown>).has('swipePrimaryReady') ||
            (changedProperties as Map<string, unknown>).has('swiping')
        ) {
            this.swipeController.maybeVibrateOnExpandedPrimaryReady()
        }
    }

    protected getRenderClasses() {
        return ({
            'container': true,
            [this.type]: true,
            'disabled': this.isDisabled,
            'soft-disabled': this.softDisabled && this.type !== 'link',
            'selected': this.selected,
            'swiped': this.swipeController.swiping || this.swipeState !== 'closed',
            'expandable': this.isExpandable,
            'expanded': this.expanded,
            'one-line': !this.hasOverline && !this.hasSupportingText,
            'two-line': !this.hasOverline && this.hasSupportingText,
            'three-line': this.hasOverline,
            'has-control': this.hasControl,
            'has-start': this.hasStart,
            'has-overline': this.hasOverline,
            'has-headline': this.hasHeadline,
            'has-supporting-text': this.hasSupportingText,
            'has-trailing-supporting-text': this.hasTrailingSupportingText,
            'has-end': this.hasEnd,
        })
    }

    protected override render(): TemplateResult {
        const { ariaLabel } = this
        const classes = classMap(this.getRenderClasses())
        const tabIndex = this.isDisabled || !this.isInteractive ? -1 : this.listTabIndex
        const isSelectable = this.selectionMode !== 'none' && !this.isExpandable
        const role = isSelectable ? 'option' : 'listitem'
        const ariaSelected = isSelectable ? (this.selected ? 'true' : 'false') : nothing
        const ariaExpanded = this.isExpandable ? (this.expanded ? 'true' : 'false') : nothing
        const ariaDisabled = this.isDisabledOrSoftDisabled ? 'true' : nothing

        let rowTemplate: TemplateResult
        if (this.type === 'link') {
            rowTemplate = html`
                <a
                    class="${classes}"
                    part="container"
                    role=${role}
                    href=${this.href || nothing}
                    target=${this.target || nothing}
                    aria-label=${ariaLabel || nothing}
                    aria-selected=${ariaSelected}
                    aria-expanded=${ariaExpanded}
                    aria-disabled=${ariaDisabled}
                    tabindex=${tabIndex}
                    @click=${this.handleActivation}
                    @pointerdown=${this.swipeController.handlePointerDown}
                >
                    ${this.renderSurface()}
                    <div class="item-clip">${this.renderBody()}</div>
                    ${this.renderTouchTarget()}
                </a>
            `
        } else if (this.type === 'button') {
            rowTemplate = html`
                <button
                    class="${classes}"
                    part="container"
                    type="button"
                    role=${role}
                    ?disabled=${this.isDisabled}
                    aria-label=${ariaLabel || nothing}
                    aria-selected=${ariaSelected}
                    aria-expanded=${ariaExpanded}
                    aria-disabled=${ariaDisabled}
                    tabindex=${tabIndex}
                    @click=${this.handleActivation}
                    @pointerdown=${this.swipeController.handlePointerDown}
                >
                    ${this.renderSurface()}
                    <div class="item-clip">${this.renderBody()}</div>
                    ${this.renderTouchTarget()}
                </button>
            `
        } else {
            rowTemplate = html`
                <li
                    class="${classes}"
                    part="container"
                    role="listitem"
                    tabindex="-1"
                    aria-label=${ariaLabel || nothing}
                    @click=${this.swipeController.handleTextSwipeClick}
                    @pointerdown=${this.swipeController.handlePointerDown}
                >
                    <div class="item-clip">${this.renderBody()}</div>
                    ${this.renderTouchTarget()}
                </li>
            `
        }

        return html`
            <div
                class="swipe-row"
                @pointermove=${this.swipeController.handlePointerMove}
                @pointerup=${this.swipeController.handlePointerUp}
                @pointercancel=${this.swipeController.handlePointerCancel}
            >
                ${this.renderSwipeActions('start')}
                ${rowTemplate}
                ${this.renderSwipeActions('end')}
            </div>
            ${this.renderChildren()}
        `
    }

    /** Ripple + focus-ring, rendered only on interactive (button / link) roots. */
    protected renderSurface(): TemplateResult {
        return html`
            ${this.renderFocusRing()}
            ${this.isDisabledOrSoftDisabled ? nothing : this.renderRipple()}
        `
    }

    /** Three-part body: leading / content / trailing (trailing-supporting-text + end). */
    protected renderBody(): TemplateResult {
        return html`
            <div class="item" part="body">
                <div class="leading" part="leading-icon">
                    <slot name="control" @slotchange=${this.handleControlSlotChange}></slot>
                    <slot name="start" @slotchange=${this.handleStartSlotChange}></slot>
                </div>
                <div class="content" part="content">
                    <div class="overline" part="overline">
                        <slot name="overline" @slotchange=${this.handleOverlineSlotChange}></slot>
                    </div>
                    <div class="headline" part="headline">
                        <slot name="headline" @slotchange=${this.handleHeadlineSlotChange}></slot>
                        <slot @slotchange=${this.handleDefaultSlotChange}></slot>
                    </div>
                    <div class="supporting-text" part="supporting-text">
                        <slot name="supporting-text" @slotchange=${this.handleSupportingTextSlotChange}></slot>
                    </div>
                </div>
                <div class="trailing" part="trailing-icon">
                    <div class="trailing-supporting-text" part="trailing-supporting-text">
                        <slot name="trailing-supporting-text" @slotchange=${this.handleTrailingSupportingTextSlotChange}></slot>
                    </div>
                    <div class="end">
                        <slot name="end" @slotchange=${this.handleEndSlotChange}></slot>
                        ${this.isExpandable && !this.hasEnd ? this.renderExpandIndicator() : nothing}
                    </div>
                </div>
            </div>
        `
    }

    protected renderExpandIndicator(): TemplateResult {
        return html`
            <span class="expand-indicator" part="indicator" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                    <path d="M12 15.375 6 9.375 7.4 7.975 12 12.575 16.6 7.975 18 9.375Z" />
                </svg>
            </span>
        `
    }

    protected renderChildren(): TemplateResult {
        return html`
            <div
                class="children-collapse ${this.hasChildren ? 'has-children' : ''}"
                ?inert=${!this.expanded}
                aria-hidden=${!this.expanded ? 'true' : 'false'}
                @transitionend=${this.expansionController.handleTransitionEnd}
            >
                <div class="children" part="children" role=${this.selectionMode !== 'none' ? 'group' : 'list'}>
                    <slot name="children" @slotchange=${this.expansionController.handleChildrenSlotChange}></slot>
                </div>
            </div>
        `
    }

    protected renderTouchTarget(): TemplateResult {
        return html`
            <span class="touch-target" part="touch-target" aria-hidden="true"></span>
        `
    }

    protected renderSwipeActions(side: ListSwipeSide): TemplateResult {
        const hasSlot = side === 'start' ? this.hasSwipeStart : this.hasSwipeEnd
        const expectedState: ListSwipeState = side === 'start' ? 'open-start' : 'open-end'
        const isOpen = this.swipeState === expectedState || (this.swipeController.swiping && this.swipeController.dragActiveSide === side)
        const isPrimaryActive = this.swipeController.primaryReady && this.swipeController.dragActiveSide === side
        return html`
            <div
                class="swipe-actions ${side} ${isPrimaryActive ? 'is-primary-active' : ''}"
                part="actions"
                ?inert=${!isOpen || !hasSlot}
                aria-hidden=${isOpen && hasSlot ? 'false' : 'true'}
            >
                <div class="swipe-actions-track">
                    <slot
                        name=${side === 'start' ? 'swipe-start' : 'swipe-end'}
                        @slotchange=${side === 'start' ? this.swipeController.handleSwipeStartSlotChange : this.swipeController.handleSwipeEndSlotChange}
                    ></slot>
                </div>
            </div>
        `
    }

    /** Reveals the swipe actions on the specified side. */
    public openSwipe(side?: ListSwipeSide): void {
        this.swipeController.openSwipe(side)
    }

    /** Closes any currently revealed swipe actions. */
    public closeSwipe(): void {
        this.swipeController.closeSwipe()
    }

    public override focus(): void {
        this.rootElement?.focus()
    }
    public override click(): void {
        this.rootElement?.click()
    }

    private readonly handleControlSlotChange = (): void => {
        this.hasControl = this.assignedControls.length > 0
    }
    private readonly handleStartSlotChange = (): void => {
        this.hasStart = this.assignedStarts.length > 0
    }
    private readonly handleOverlineSlotChange = (): void => {
        this.hasOverline = this.assignedOverlines.length > 0
    }
    private readonly handleHeadlineSlotChange = (): void => {
        this.hasHeadline = this.assignedHeadlines.length > 0
    }
    private readonly handleSupportingTextSlotChange = (): void => {
        this.hasSupportingText = this.assignedSupportingTexts.length > 0
    }
    private readonly handleTrailingSupportingTextSlotChange = (): void => {
        this.hasTrailingSupportingText = this.assignedTrailingSupportingTexts.length > 0
    }
    private readonly handleEndSlotChange = (): void => {
        this.hasEnd = this.assignedEnds.length > 0
    }
    private readonly handleDefaultSlotChange = (): void => {
        this.hasHeadline = this.assignedHeadlines.length > 0 || this.assignedDefaultNodes.length > 0
    }

    private readonly handleHostKeydown = (event: KeyboardEvent): void => {
        if (this.isDisabledOrSoftDisabled && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault()
            event.stopPropagation()
            return
        }
        if (event.key === 'Escape' && this.swipeState !== 'closed') {
            event.stopPropagation()
            this.closeSwipe()
            this.focus()
        }
    }

    private readonly handleActivation = (event: Event): void => {
        if (this.swipeController.consumeSuppressedClick(event)) {
            return
        }
        if (this.swipeState !== 'closed') {
            event.preventDefault()
            this.closeSwipe()
            return
        }
        if (this.isDisabledOrSoftDisabled) {
            event.preventDefault()
            event.stopPropagation()
            return
        }
        if (this.isExpandable) {
            this.expansionController.toggleAndDispatch()
        }
        this.dispatchEvent(new CustomEvent<IMDCListItemRequestActivationEventDetail>(
            ListItemRequestActivationEvent,
            {
                detail: { item: this },
                bubbles: true,
                composed: true,
            }
        ))
    }
}
