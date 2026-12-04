/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, isServer, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { mixinDelegatesAria } from '../../../utils/aria'
import { mixinElementInternals } from '../../../utils/behaviors'
import { composeMixin } from '../../../utils/compose-mixin'
import '../../elevation/elevation'
import {
    ToolbarExpandedChangeEvent,
    ToolbarScrollBehavior,
    ToolbarVisibilityChangeEvent,
    type FloatingToolbarFabPosition,
    type IMDCFloatingToolbar,
    type IToolbarExpandedChangeEventDetail,
    type IToolbarVisibilityChangeDetail,
    type ToolbarOrientation,
    type ToolbarVariant,
} from '../toolbar.interface'
import { FloatingToolbarStyles } from '../floating-toolbar.style'
import {
    getToolbarInteractiveItems,
    handleToolbarKeyDown,
    updateToolbarRovingTabindex,
} from './toolbar-navigation'
import { attachToolbarScrollTarget, type IToolbarScrollBinding } from './toolbar-scroll'

export abstract class BaseFloatingToolbar extends composeMixin(
    mixinDelegatesAria,
    mixinElementInternals,
)(LitElement) implements IMDCFloatingToolbar {

    public static override styles = FloatingToolbarStyles

    @property({ type: String, reflect: true })
    public variant: ToolbarVariant = 'standard'

    @property({ type: String, reflect: true })
    public orientation: ToolbarOrientation = 'horizontal'

    @property({ type: Boolean, reflect: true })
    public expanded: boolean = true

    @property({ type: String, attribute: 'fab-position', reflect: true })
    public fabPosition: FloatingToolbarFabPosition = 'end'

    @property({ type: String, reflect: true, attribute: 'scroll-behavior' })
    public scrollBehavior: ToolbarScrollBehavior = ToolbarScrollBehavior.Pinned

    @property({ type: Boolean, reflect: true })
    public collapsed: boolean = false

    @property({ attribute: 'scroll-target' })
    public scrollTarget: HTMLElement | Window | string | null = null

    @state()
    protected hasFab = false

    private scrollBinding: IToolbarScrollBinding | null = null

    constructor() {
        super()
        if (isServer) return
        this.addEventListener('keydown', this.onKeyDown)
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        this.rebindScrollTarget()
    }

    public override disconnectedCallback(): void {
        this.scrollBinding?.cleanup()
        this.scrollBinding = null
        super.disconnectedCallback()
    }

    public show(): void {
        this.collapsed = false
    }

    public hide(): void {
        this.collapsed = true
    }

    public toggleVisibility(): void {
        this.collapsed = !this.collapsed
    }

    public expand(): void {
        if (this.expanded) return
        this.expanded = true
        this.emitExpandedChange()
    }

    public collapse(): void {
        if (!this.expanded) return
        this.expanded = false
        this.emitExpandedChange()
    }

    public toggle(): void {
        this.expanded = !this.expanded
        this.emitExpandedChange()
    }

    protected override updated(changedProperties: PropertyValues<this>): void {
        super.updated(changedProperties)
        if (changedProperties.has('scrollTarget') || changedProperties.has('scrollBehavior')) {
            this.rebindScrollTarget()
        }
        if (changedProperties.has('collapsed')) {
            this.dispatchEvent(new CustomEvent<IToolbarVisibilityChangeDetail>(ToolbarVisibilityChangeEvent, {
                bubbles : true,
                composed: true,
                detail  : { collapsed: this.collapsed },
            }))
        }
    }

    private rebindScrollTarget(): void {
        this.scrollBinding?.cleanup()
        this.scrollBinding = attachToolbarScrollTarget(
            this,
            this.scrollBehavior,
            this.scrollTarget,
            (collapsed) => {
                this.collapsed = collapsed
            },
        )
    }

    protected getWrapperClasses() {
        return {
            'wrapper': true,
            'is-hidden': this.collapsed,
            [this.orientation]: true,
            'expanded': this.expanded,
            'collapsed': !this.expanded,
            'has-fab': this.hasFab,
            [`fab-${this.fabPosition}`]: true,
        }
    }

    protected getContainerClasses() {
        return {
            'container': true,
            [this.variant]: true,
        }
    }

    protected handleDefaultSlotChange = (): void => {
        updateToolbarRovingTabindex(getToolbarInteractiveItems(this))
    }

    protected handleFabSlotChange = (e: Event): void => {
        this.hasFab = (e.target as HTMLSlotElement).assignedElements({ flatten: true }).length > 0
    }

    private emitExpandedChange(): void {
        this.dispatchEvent(new CustomEvent<IToolbarExpandedChangeEventDetail>(ToolbarExpandedChangeEvent, {
            detail: { expanded: this.expanded },
            bubbles: true,
            composed: true,
        }))
    }

    private onKeyDown = (e: KeyboardEvent): void => {
        handleToolbarKeyDown(e, this, this.orientation)
    }

    protected override render(): TemplateResult {
        const { ariaLabel } = this
        return html`
            <div class="${classMap(this.getWrapperClasses())}">
                <div
                    class="${classMap(this.getContainerClasses())}"
                    part="container"
                    role="toolbar"
                    aria-orientation="${this.orientation}"
                    aria-label="${ariaLabel || nothing}"
                    aria-hidden="${this.expanded ? 'false' : 'true'}"
                    ?inert="${!this.expanded}"
                >
                    <mdc-elevation part="elevation" exportparts="surface: elevation-surface"></mdc-elevation>
                    <span class="background" part="background" aria-hidden="true"></span>
                    <div class="actions" part="actions">
                        <slot @slotchange="${this.handleDefaultSlotChange}"></slot>
                    </div>
                </div>
                <div class="${classMap({ 'fab-container': true, 'has-content': this.hasFab })}" part="fab">
                    <slot name="fab" @slotchange="${this.handleFabSlotChange}"></slot>
                </div>
            </div>
        `
    }
}
