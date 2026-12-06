/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * Adaptive navigation suite that projects one destination declaration into
 * the Material 3 bottom bar, rail, or drawer recommended by WindowSizeClass.
 */
import { html, isServer, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property } from 'lit/decorators.js'
import {
    AdaptiveBreakpointSource,
    AdaptiveInfoController,
    AdaptiveNavigationSuiteType,
    calculateNavigationSuiteType,
    type AdaptiveNavigationSuiteType as NavigationSuiteChromeType,
    type IWindowAdaptiveInfo,
} from '../../../utils/adaptive'
import {
    GlobalNavigationStateStore,
    type NavigationSetActiveOptions,
} from '../../../utils/navigation'
import '../../icon/icon'
import '../../navigation-bar/navigation-bar'
import '../../navigation-drawer/navigation-drawer'
import '../../navigation-rail/navigation-rail'
import '../../navigation-rail/navigation-rail-section'
import '../../navigation-tab/navigation-tab'
import type { NavigationDrawerVariant } from '../../navigation-drawer/navigation-drawer.interface'
import type { NavigationRailVariant } from '../../navigation-rail/navigation-rail.interface'
import {
    NavigationSuiteNavigationType,
    type IMDCNavigationSuite,
    type IMDCNavigationSuiteItem,
    type IMDCNavigationSuiteTypeChangeDetail,
} from '../navigation-suite.interface'
import {
    resolveNavigationSuiteItemName,
    validateNavigationSuiteItems,
} from './navigation-suite-utils'

const ValidNavigationTypes = new Set<string>(Object.values(NavigationSuiteNavigationType))
const ValidBreakpointSources = new Set<string>(Object.values(AdaptiveBreakpointSource))

const NavigationTabExportParts = [
    'container: tab-container',
    'indicator: tab-indicator',
    'icon-container: tab-icon-container',
    'icon: tab-icon',
    'inactive-icon: tab-inactive-icon',
    'active-icon: tab-active-icon',
    'label: tab-label',
    'badge: tab-badge',
].join(', ')

const RailExportParts = [
    'dialog: rail-dialog',
    'container: rail-container',
    'scrim: rail-scrim',
    'menu: rail-menu',
    'fab: rail-fab',
    'header: rail-header',
    'body: rail-body',
    'divider: rail-divider',
    'footer: rail-footer',
    'background: rail-background',
].join(', ')

const DrawerExportParts = [
    'dialog: drawer-dialog',
    'container: drawer-container',
    'scrim: drawer-scrim',
    'handle: drawer-handle',
    'header: drawer-header',
    'headline: drawer-headline',
    'divider: drawer-divider',
    'body: drawer-body',
    'footer: drawer-footer',
    'background: drawer-background',
].join(', ')

export abstract class BaseNavigationSuite extends LitElement implements IMDCNavigationSuite {

    @property({ type: Array })
    public items: IMDCNavigationSuiteItem[] = []

    @property({ type: String, reflect: true, attribute: 'navigation-scope' })
    public navigationScope: string = 'global'

    @property({ type: String, reflect: true, attribute: 'active-value' })
    public activeValue: string = ''

    @property({ type: String, reflect: true, attribute: 'navigation-type' })
    public navigationType: NavigationSuiteNavigationType = NavigationSuiteNavigationType.Auto

    @property({
        type: String,
        reflect: true,
        attribute: 'effective-navigation-type',
    })
    public effectiveNavigationType: NavigationSuiteChromeType = AdaptiveNavigationSuiteType.NavigationBar

    @property({ type: Object, attribute: false })
    public adaptiveInfo: IWindowAdaptiveInfo | null = null

    @property({ type: String, reflect: true, attribute: 'breakpoint-source' })
    public breakpointSource: AdaptiveBreakpointSource = AdaptiveBreakpointSource.Viewport

    @property({ type: String, reflect: true, attribute: 'rail-variant' })
    public railVariant: NavigationRailVariant = 'collapsed'

    @property({ type: String, reflect: true, attribute: 'drawer-variant' })
    public drawerVariant: NavigationDrawerVariant = 'permanent'

    @property({ type: String })
    public headline: string = ''

    @property({ type: Boolean })
    public quick: boolean = false

    protected readonly adaptiveController = new AdaptiveInfoController(this, {
        source: AdaptiveBreakpointSource.Viewport,
    })

    private unsubscribeScope: (() => void) | null = null
    private isApplyingStoreMutation: boolean = false
    private pendingTypeChange: IMDCNavigationSuiteTypeChangeDetail | null = null
    private pendingFocusedValue: string | null = null

    public override connectedCallback(): void {
        super.connectedCallback()
        if (isServer) return

        this.syncNavigationSubscription()
        this.syncInitialActiveValue()
    }

    public override disconnectedCallback(): void {
        this.unsubscribeScope?.()
        this.unsubscribeScope = null
        super.disconnectedCallback()
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        validateNavigationSuiteItems(this.items)

        if (!ValidNavigationTypes.has(this.navigationType)) {
            throw new Error(`[mdc-navigation-suite] unsupported navigation type "${String(this.navigationType)}".`)
        }
        if (!ValidBreakpointSources.has(this.breakpointSource)) {
            throw new Error(`[mdc-navigation-suite] unsupported breakpoint source "${String(this.breakpointSource)}".`)
        }
        if (changedProperties.has('breakpointSource')) {
            this.adaptiveController.source = this.breakpointSource
        }

        if (changedProperties.has('navigationScope') && this.isConnected && !isServer) {
            this.syncNavigationSubscription()
        }

        if (changedProperties.has('activeValue')) {
            if (this.isApplyingStoreMutation) {
                this.isApplyingStoreMutation = false
            } else if (this.activeValue.trim().length > 0) {
                this.setActiveInStore(this.activeValue)
            }
        }

        const nextNavigationType = this.resolveNavigationType()
        if (nextNavigationType !== this.effectiveNavigationType) {
            this.pendingFocusedValue = this.getFocusedItemValue()
            this.pendingTypeChange = {
                navigationType      : nextNavigationType,
                previousNavigationType: this.effectiveNavigationType,
            }
            this.effectiveNavigationType = nextNavigationType
        }
    }

    protected override updated(changedProperties: PropertyValues<this>): void {
        super.updated(changedProperties)

        if (changedProperties.has('effectiveNavigationType') || this.pendingTypeChange) {
            this.syncHiddenState()
        }

        if (this.pendingTypeChange) {
            const detail = this.pendingTypeChange
            this.pendingTypeChange = null
            this.dispatchEvent(new CustomEvent<IMDCNavigationSuiteTypeChangeDetail>('navigation-suite-type-change', {
                bubbles : true,
                composed: true,
                detail,
            }))
        }

        if (this.pendingFocusedValue !== null) {
            const tab = this.findTabByValue(this.pendingFocusedValue)
            this.pendingFocusedValue = null
            void (tab as LitElement | null)?.updateComplete.then(() => tab?.focus())
        }
    }

    public setActive(value: string): void {
        const normalizedValue = value.trim()
        if (normalizedValue.length === 0) {
            throw new Error('[mdc-navigation-suite] active value must be a non-empty string.')
        }
        this.activeValue = normalizedValue
        this.setActiveInStore(normalizedValue, 'programmatic')
    }

    protected resolveNavigationType(): NavigationSuiteChromeType {
        if (this.items.length === 0 || this.navigationType === NavigationSuiteNavigationType.None) {
            return AdaptiveNavigationSuiteType.None
        }
        if (this.navigationType !== NavigationSuiteNavigationType.Auto) {
            return this.navigationType as NavigationSuiteChromeType
        }

        const adaptiveInfo = this.adaptiveInfo ?? this.adaptiveController.info
        return calculateNavigationSuiteType(adaptiveInfo, {
            hasNavigationBar: true,
            hasRail         : true,
            hasDrawer       : true,
        })
    }

    protected renderItems(): TemplateResult {
        return html`${this.items.map((item) => html`
            <mdc-navigation-tab
                part="tab"
                exportparts=${NavigationTabExportParts}
                name=${resolveNavigationSuiteItemName(item)}
                value=${item.value}
                label=${item.label ?? ''}
                aria-label=${item.ariaLabel ?? item.label ?? nothing}
                badge=${item.badge ?? nothing}
                ?badge-dot=${Boolean(item.badgeDot)}
                href=${item.href ?? nothing}
                target=${item.target ?? nothing}
                ?disabled=${Boolean(item.disabled)}
            >
                ${item.icon ? html`
                    <mdc-icon slot="inactive-icon">${item.icon}</mdc-icon>
                    <mdc-icon slot="active-icon" filled>${item.icon}</mdc-icon>
                ` : nothing}
            </mdc-navigation-tab>
        `)}`
    }

    protected renderNavigationBar(): TemplateResult {
        return html`
            <mdc-navigation-bar
                part="container"
                exportparts="container: bar-container, background: bar-background"
                navigation-scope=${this.navigationScope}
                variant="horizontal"
                aria-label=${this.ariaLabel || this.getAttribute('aria-label') || nothing}
            >
                ${this.renderItems()}
            </mdc-navigation-bar>
        `
    }

    protected renderNavigationRail(): TemplateResult {
        return html`
            <mdc-navigation-rail
                part="container"
                exportparts=${RailExportParts}
                navigation-scope=${this.navigationScope}
                variant=${this.railVariant}
                ?quick=${this.quick}
                aria-label=${this.ariaLabel || this.getAttribute('aria-label') || nothing}
            >
                <mdc-navigation-rail-section exportparts="container: rail-section-container">
                    ${this.renderItems()}
                </mdc-navigation-rail-section>
            </mdc-navigation-rail>
        `
    }

    protected renderNavigationDrawer(): TemplateResult {
        return html`
            <mdc-navigation-drawer
                part="container"
                exportparts=${DrawerExportParts}
                navigation-scope=${this.navigationScope}
                variant=${this.drawerVariant}
                headline=${this.headline}
                ?quick=${this.quick}
                ?open=${this.drawerVariant !== 'modal'}
                aria-label=${this.ariaLabel || this.getAttribute('aria-label') || nothing}
            >
                ${this.renderItems()}
            </mdc-navigation-drawer>
        `
    }

    protected override render(): TemplateResult {
        switch (this.effectiveNavigationType) {
            case AdaptiveNavigationSuiteType.NavigationBar:
                return this.renderNavigationBar()
            case AdaptiveNavigationSuiteType.NavigationRail:
                return this.renderNavigationRail()
            case AdaptiveNavigationSuiteType.NavigationDrawer:
                return this.renderNavigationDrawer()
            default:
                return html`<slot></slot>`
        }
    }

    private setActiveInStore(
        value: string,
        trigger: NavigationSetActiveOptions['trigger'] = 'programmatic',
    ): void {
        GlobalNavigationStateStore.setActive(this.navigationScope.trim() || 'global', value, {
            source: 'external',
            trigger,
            originId: this.id || null,
        })
    }

    private syncNavigationSubscription(): void {
        this.unsubscribeScope?.()
        const scope = this.navigationScope.trim() || 'global'
        this.unsubscribeScope = GlobalNavigationStateStore.subscribe(scope, (mutation) => {
            const nextActiveValue = mutation.activeValue ?? ''
            if (nextActiveValue === this.activeValue) return
            this.isApplyingStoreMutation = true
            this.activeValue = nextActiveValue
        })

        const currentActiveValue = GlobalNavigationStateStore.getActive(scope) ?? ''
        if (currentActiveValue !== this.activeValue && currentActiveValue.length > 0) {
            this.isApplyingStoreMutation = true
            this.activeValue = currentActiveValue
        }
    }

    private syncInitialActiveValue(): void {
        const scope = this.navigationScope.trim() || 'global'
        if (
            this.activeValue.trim().length > 0 &&
            GlobalNavigationStateStore.getActive(scope) === undefined
        ) {
            this.setActiveInStore(this.activeValue)
        }
    }

    private syncHiddenState(): void {
        if (this.effectiveNavigationType === AdaptiveNavigationSuiteType.None) {
            this.setAttribute('hidden', '')
        } else {
            this.removeAttribute('hidden')
        }
    }

    private getFocusedItemValue(): string | null {
        let active: Element | null = typeof document !== 'undefined'
            ? document.activeElement
            : this.shadowRoot?.activeElement ?? null
        while (active?.shadowRoot?.activeElement) {
            active = active.shadowRoot.activeElement
        }
        if (!active) return null

        let current: Element | null = active
        while (current) {
            if (current.matches('mdc-navigation-tab')) {
                return current.getAttribute('value')
            }
            const root = current.getRootNode()
            current = root instanceof ShadowRoot ? root.host : current.parentElement
        }
        return null
    }

    private findTabByValue(value: string): HTMLElement | null {
        return this.shadowRoot?.querySelector<HTMLElement>(`mdc-navigation-tab[value="${CSS.escape(value)}"]`) ?? null
    }
}
