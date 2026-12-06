/**
 * @version 2026.11.21
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, isServer, LitElement, nothing, type PropertyValues } from 'lit'
import { property } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { repeat } from 'lit/directives/repeat.js'
import { styleMap } from 'lit/directives/style-map.js'
import {
    AdaptiveBreakpointSource,
    type IWindowAdaptiveInfo,
    type IWindowSizeClass,
} from '../../../utils/adaptive'
import {
    PaneScaffoldBackNavigationBehavior,
    PaneScaffoldPattern,
    PaneScaffoldRole,
    type IMDCPaneScaffold,
    type IPaneExpansionAnchor,
    type IPaneScaffoldBackPreview,
    type IPaneScaffoldDestination,
    type IPaneScaffoldDirective,
    type IPaneScaffoldLayoutChangeDetail,
    type IPaneScaffoldLevitationResize,
    type IPaneScaffoldReflowedPane,
    type IPaneScaffoldScene,
    type IPaneScaffoldSavedState,
    type IPaneScaffoldTransition,
    type IPaneScaffoldValue,
} from '../pane-scaffold.interface'
import { levitationAlignment } from './pane-levitation'
import { resolvePaneMargins } from './pane-margins'
import { interpolatePaneBounds, paneRectanglesFromTracks, type PaneRectangle } from './pane-motion'
import { partitionTracks, resolvePanePartitions, transposePaneBounds, type PaneRange } from './pane-partitions'
import { panePresenceOffset } from './pane-presence-motion'
import { parsePaneSnapshot } from './pane-snapshot'
import {
    resolveDirective,
    resolvePaneOrder,
    sameDestination,
    type PaneLayout,
} from './pane-state'
import { PaneExpansionDragController, type FloatingResize, type IPaneExpansionDragHost } from './pane-expansion-drag-controller'
import { PaneHistoryController, type IPaneHistoryHost } from './pane-history-controller'
import { PaneMotionController, type IPaneMotionHost, type PanePreviewTarget } from './pane-motion-controller'
import { PaneViewportController, type IPaneViewportHost } from './pane-viewport-controller'

const Roles = Object.values(PaneScaffoldRole)

/**
 * Abstract base class for `mdc-pane-scaffold`. Coordinates viewport/adaptive sizing,
 * pane navigation history, two-pane expansion & floating drag, motion/back previews,
 * and responsive grid rendering.
 */
export abstract class BasePaneScaffold extends LitElement implements
    IMDCPaneScaffold,
    IPaneViewportHost,
    IPaneHistoryHost,
    IPaneExpansionDragHost,
    IPaneMotionHost {
    @property({ reflect: true })
    public pattern: PaneScaffoldPattern = PaneScaffoldPattern.ListDetail

    @property({ attribute: 'back-navigation-behavior', reflect: true })
    public backNavigationBehavior: PaneScaffoldBackNavigationBehavior =
        PaneScaffoldBackNavigationBehavior.PopUntilScaffoldValueChange

    @property({ type: Boolean, attribute: 'ignore-destination-history', reflect: true })
    public ignoreDestinationHistory = false

    @property({ type: Boolean, reflect: true })
    public resizable = false

    @property({ type: Boolean, attribute: 'disable-auto-focus', reflect: true })
    public disableAutoFocus = false

    @property({ type: Boolean, attribute: 'animate-panes', reflect: true })
    public animatePanes = false

    @property({ attribute: 'breakpoint-source', reflect: true })
    public breakpointSource: AdaptiveBreakpointSource = AdaptiveBreakpointSource.Container

    @property({ type: Boolean, attribute: 'two-panes-on-medium-width', reflect: true })
    public twoPanesOnMediumWidth = false

    @property({ attribute: false })
    public layoutDirective?: IPaneScaffoldDirective

    @property({ attribute: false })
    public set scaffoldValue(value: IPaneScaffoldValue | undefined) {
        if (value !== undefined) this.historyController.controlledLayout(value)
        this.historyController.controlledValue = value
    }

    public get scaffoldValue(): IPaneScaffoldValue | undefined {
        return this.historyController.controlledValue
    }

    @property({ attribute: false })
    public adaptStrategies: IMDCPaneScaffold['adaptStrategies'] = {}

    @property({ attribute: false })
    public expansionAnchors: readonly IPaneExpansionAnchor[] = []

    @property({ attribute: 'initial-expansion-anchor' })
    public initialExpansionAnchor?: string | null

    @property({ attribute: 'expansion-state-key' })
    public expansionStateKey?: string | null

    public expansionSpring: IMDCPaneScaffold['expansionSpring'] = {}
    public expansionFling?: IMDCPaneScaffold['expansionFling']
    public consumeDragDelta?: IMDCPaneScaffold['consumeDragDelta']

    @property({ attribute: false })
    public paneAnimations: IMDCPaneScaffold['paneAnimations'] = {}

    private readonly viewportController = new PaneViewportController(this)
    private readonly expansionController = new PaneExpansionDragController(this)
    private readonly motionController = new PaneMotionController(this)
    private readonly historyController = new PaneHistoryController(this)

    /** @internal */
    public visible: PaneScaffoldRole[] = []
    /** @internal */
    public reflowed?: IPaneScaffoldReflowedPane
    /** @internal */
    public levitated?: PaneLayout['levitated']
    /** @internal */
    public partitions?: PaneRange[]
    /** @internal */
    public blockPartitions?: PaneRange[]

    private reportedVisible: readonly PaneScaffoldRole[] = []
    private reportedInteractable: readonly PaneScaffoldRole[] = []
    private reportedReflowed?: PaneScaffoldRole
    private reportedLevitated?: PaneScaffoldRole

    public get currentDestination(): IPaneScaffoldDestination {
        return this.historyController.currentDestination
    }

    public get windowSizeClass(): IWindowSizeClass {
        return this.viewportController.windowSizeClass
    }

    public get adaptiveInfo(): IWindowAdaptiveInfo {
        return this.viewportController.adaptiveInfo
    }

    public get currentScaffoldValue(): IPaneScaffoldValue {
        return this.historyController.currentScaffoldValue
    }

    public isPaneInteractable(pane: PaneScaffoldRole): boolean {
        const floating = this.renderedLevitatedPane
        if (floating?.pane === pane) return true
        if (this.layoutUnavailable || floating?.strategy.scrim) return false
        const index = this.visible.indexOf(pane)
        return this.reflowed?.pane === pane || (index >= 0 && !this.isCollapsed(index))
    }

    public peekPreviousScaffoldValue(behavior = this.backNavigationBehavior): IPaneScaffoldValue {
        return this.historyController.peekPreviousScaffoldValue(behavior)
    }

    public get backPreview(): IPaneScaffoldBackPreview | undefined {
        return this.motionController.backPreview
    }

    public get scaffoldTransition(): IPaneScaffoldTransition | undefined {
        return this.motionController.scaffoldTransition
    }

    public seekScaffoldValue(progress: number, target: IPaneScaffoldValue): void {
        this.motionController.seekScaffoldValue(progress, target)
    }

    public snapToScaffoldValue(target: IPaneScaffoldValue): void {
        this.motionController.snapToScaffoldValue(target)
    }

    public animateToScaffoldValue(target: IPaneScaffoldValue, duration = 250): Promise<void> {
        return this.motionController.animateToScaffoldValue(target, duration)
    }

    public saveState(): IPaneScaffoldSavedState {
        const { proportions, expansions, floatingSizes } = this.expansionController.snapshotState()
        return {
            version: 1,
            pattern: this.historyController.synchronisedPattern,
            history: this.historyController.history.map(entry => ({ ...entry.destination })),
            proportions,
            expansions,
            floatingSizes,
        }
    }

    public restoreState(snapshot: unknown): void {
        const saved = parsePaneSnapshot(snapshot)
        this.expansionController.stopAll()
        this.motionController.clearPanePreview()
        this.pattern = saved.pattern
        this.historyController.restoreHistory(saved.pattern, saved.history)
        this.expansionController.restoreState(saved.proportions, saved.expansions, saved.floatingSizes)
        this.requestUpdate()
    }

    public applyScene(scene: IPaneScaffoldScene): void {
        this.historyController.applyScene(scene)
    }

    public seekBack(progress: number, behavior = this.motionController.previewBackBehavior): void {
        this.motionController.seekBack(progress, behavior)
    }

    public seekBackGesture(progress: number, behavior?: PaneScaffoldBackNavigationBehavior): void {
        this.motionController.seekBackGesture(progress, behavior)
    }

    public cancelBackPreview(duration = 250): Promise<void> {
        return this.motionController.cancelBackPreview(duration)
    }

    public commitBackPreview(duration = 250): Promise<void> {
        return this.motionController.commitBackPreview(duration)
    }

    public get canGoBack(): boolean {
        return this.historyController.canGoBack
    }

    public get currentExpansionAnchor(): string | undefined {
        return this.expansionController.currentExpansionAnchor
    }

    public isPaneExpansionUnspecified(): boolean {
        return this.expansionController.isPaneExpansionUnspecified()
    }

    public dragFloatingPaneBy(delta: number): void {
        this.expansionController.dragFloatingPaneBy(delta)
    }

    public dragPaneExpansionBy(delta: number): void {
        this.expansionController.dragPaneExpansionBy(delta)
    }

    public settlePaneExpansion(velocity = 0): void {
        this.expansionController.settlePaneExpansion(velocity)
    }

    public snapToExpansionAnchor(id: string): void {
        this.expansionController.snapToExpansionAnchor(id)
    }

    public animateToExpansionAnchor(id: string, initialVelocity = 0): Promise<void> {
        return this.expansionController.animateToExpansionAnchor(id, initialVelocity)
    }

    public setFirstPaneWidth(width: number): void {
        this.expansionController.setFirstPaneWidth(width)
    }

    public setFirstPaneProportion(proportion: number): void {
        this.expansionController.setFirstPaneProportion(proportion)
    }

    public clearPaneExpansion(): void {
        this.expansionController.clearPaneExpansion()
    }

    public canNavigateBack(behavior = this.backNavigationBehavior): boolean {
        return this.historyController.canNavigateBack(behavior)
    }

    public canPreviewBack(behavior = this.motionController.previewBackBehavior): boolean {
        return this.historyController.canPreviewBack(behavior)
    }

    public navigateTo(pane: PaneScaffoldRole, contentKey?: string): void {
        this.historyController.navigateTo(pane, contentKey)
    }

    public goBack(behavior = this.motionController.previewBackBehavior): void {
        this.historyController.goBack(behavior)
    }

    /** @internal */
    public get width(): number {
        return this.viewportController.width
    }

    /** @internal */
    public get reducedMotionMatches(): boolean {
        return this.viewportController.reducedMotionMatches
    }

    /** @internal */
    public get synchronisedPattern(): PaneScaffoldPattern {
        return this.historyController.synchronisedPattern
    }

    /** @internal */
    public get scene(): IPaneScaffoldScene | undefined {
        return this.historyController.scene
    }

    /** @internal */
    public get effectiveDirective() {
        return this.viewportController.effectiveDirective()
    }

    /** @internal */
    public get layoutKey(): string {
        return `${this.pattern}:${this.visible.join(',')}`
    }

    /** @internal */
    public get layoutUnavailable(): boolean {
        return this.partitions?.length === 0 || this.blockPartitions?.length === 0
    }

    /** @internal */
    public get direction(): number {
        if (isServer) return 1
        return getComputedStyle(this).direction === 'rtl' ? -1 : 1
    }

    /** @internal */
    public get hasPreview(): boolean {
        return Boolean(this.motionController.preview)
    }

    /** @internal */
    public get previewBackProgress(): number | undefined {
        const preview = this.motionController.preview
        return preview && 'index' in preview.target ? preview.progress : undefined
    }

    /** @internal */
    public get previewTargetIndex(): number | undefined {
        const preview = this.motionController.preview
        return preview && 'index' in preview.target ? preview.target.index : undefined
    }

    /** @internal */
    public onMeasureChange(): void {
        this.expansionController.stopAll()
        this.motionController.clearPanePreview()
        this.motionController.paneMeasureChanged = true
    }

    /** @internal */
    public onReducedMotionChange(matches: boolean): void {
        if (!matches) return
        this.motionController.handleReducedMotion()
        this.expansionController.handleReducedMotion()
    }

    /** @internal */
    public isCollapsed(index: number): boolean {
        return this.expansionController.isCollapsed(index)
    }

    /** @internal */
    public clearPanePreview(): void {
        this.motionController.clearPanePreview()
    }

    /** @internal */
    public cancelPreviewAnimation(): void {
        this.motionController.cancelPreviewAnimation()
    }

    /** @internal */
    public cancelPreviewOnDrag(): void {
        this.motionController.seekBack(0)
    }

    /** @internal */
    public snapControlledLayoutOnCommit(): void {
        this.motionController.snapControlledLayout = true
    }

    /** @internal */
    public stopInteractionsForTransition(): void {
        this.expansionController.stopDrag()
        this.expansionController.stopFloatingDrag()
        this.expansionController.stopFloatingSizeMotion()
    }

    /** @internal */
    public stopInteractionsForPreview(): void {
        this.expansionController.stopAll()
    }

    /** @internal */
    public controlledLayout(value: IPaneScaffoldValue): PaneLayout {
        return this.historyController.controlledLayout(value)
    }

    /** @internal */
    public scaffoldValueAt(index: number): IPaneScaffoldValue {
        return this.historyController.scaffoldValueAt(index)
    }

    /** @internal */
    public getBackDestination(behavior: PaneScaffoldBackNavigationBehavior): number {
        return this.historyController.getBackDestination(behavior)
    }

    protected override willUpdate(changed: PropertyValues<this>): void {
        this.historyController.reconcile()
        if (changed.has('scaffoldValue')) {
            this.motionController.clearPanePreview()
            const previous = changed.get('scaffoldValue')?.destination ?? this.historyController.history.at(-1)!.destination
            if (!this.historyController.pendingHistoryChange && !sameDestination(previous)(this.currentDestination)) {
                this.historyController.pendingHistoryChange = 'controlled'
                if (this.hasUpdated) this.historyController.pendingFocus = { destination: this.currentDestination }
            }
        }
        this.validateExpansionProperties(changed)
        const { expanded: visible, reflowed, levitated } = this.historyController.getPaneLayout()
        const partitions = resolvePanePartitions(this.width, this.viewportController.height, this.effectiveDirective.spacer)(
            this.layoutDirective?.excludedBounds ?? [],
        )
        const blockPartitions = resolvePanePartitions(this.viewportController.height, this.width, 0)(
            (this.layoutDirective?.horizontalExcludedBounds ?? []).map(transposePaneBounds),
        )
        const unavailable = partitions?.length === 0 || blockPartitions?.length === 0
        const nextPanes = unavailable ? [] : [...visible]
        if (reflowed && !unavailable) nextPanes.push(reflowed.pane)
        if (levitated && blockPartitions?.length !== 0) nextPanes.push(levitated.pane)
        const layoutChanged = visible.join() !== this.visible.join()
            || reflowed?.pane !== this.reflowed?.pane || levitated?.pane !== this.levitated?.pane
            || changed.has('layoutDirective') || unavailable !== this.layoutUnavailable
        if (layoutChanged || changed.has('adaptStrategies') || changed.has('animatePanes')
            || changed.has('scaffoldValue')) this.expansionController.stopFloatingSizeMotion()
        this.motionController.preparePaneMotion(layoutChanged || this.motionController.paneMeasureChanged, nextPanes, unavailable ? [] : visible)
        this.motionController.paneMeasureChanged = false
        if (layoutChanged) this.historyController.captureFocusBeforeReorder(nextPanes)
        if (visible.join() !== this.visible.join() || reflowed?.pane !== this.reflowed?.pane
            || levitated?.pane !== this.levitated?.pane || levitated?.strategy.scrim !== this.levitated?.strategy.scrim
            || changed.has('resizable') || Boolean(partitions) !== Boolean(this.partitions) || unavailable !== this.layoutUnavailable) {
            this.historyController.updatePendingFocusOnLayoutChange(nextPanes, levitated, unavailable, partitions)
            this.expansionController.stopAll()
        }
        this.visible = visible
        this.reflowed = reflowed
        this.levitated = levitated
        this.partitions = partitions
        this.blockPartitions = blockPartitions
        this.expansionController.updateWidthsForVisible(visible)
        this.historyController.focusAfterCollapse = this.visible.some(
            (role, index) => this.isCollapsed(index) && this.historyController.focusedPane() === role,
        )
    }

    private validateExpansionProperties(changed: PropertyValues<this>): void {
        const initial = this.initialExpansionAnchor
        if (initial != null && !this.expansionAnchors.some(anchor => anchor.id === initial)) {
            throw new Error(`Unknown initial pane expansion anchor: ${initial}`)
        }
        if (this.expansionStateKey != null && (typeof this.expansionStateKey !== 'string' || !this.expansionStateKey.trim())) {
            throw new Error('Pane expansion state key must be a nonempty string')
        }
        if (changed.has('breakpointSource')) {
            if (this.breakpointSource !== AdaptiveBreakpointSource.Container
                && this.breakpointSource !== AdaptiveBreakpointSource.Viewport) {
                throw new Error(`Invalid pane breakpoint source: ${String(this.breakpointSource)}`)
            }
            if (this.isConnected) this.viewportController.syncViewportObserver()
        }
        const expansionChanged = changed.has('expansionAnchors') || changed.has('initialExpansionAnchor')
            || changed.has('expansionStateKey')
        if (changed.has('pattern') || changed.has('layoutDirective') || changed.has('adaptStrategies') || changed.has('ignoreDestinationHistory')
            || changed.has('breakpointSource') || changed.has('twoPanesOnMediumWidth')
            || expansionChanged) this.motionController.clearPanePreview()
        if (changed.has('layoutDirective') || changed.has('breakpointSource') || changed.has('twoPanesOnMediumWidth') || expansionChanged) {
            this.expansionController.stopDrag()
            this.expansionController.stopExpansionMotion()
        }
        if (changed.has('layoutDirective') || changed.has('adaptStrategies')) this.expansionController.stopFloatingDrag()
    }

    protected override updated(): void {
        this.motionController.animatePaneChanges()
        this.motionController.snapControlledLayout = false
        this.expansionController.playPendingExpansionMotion()
        const shown = this.layoutUnavailable ? [] : this.visible.filter((_, index) => !this.isCollapsed(index))
        const reflowed = this.layoutUnavailable ? undefined : this.reflowed
        if (reflowed) shown.push(reflowed.pane)
        const levitated = this.renderedLevitatedPane?.pane
        if (levitated) shown.push(levitated)
        const interactable = shown.filter(pane => this.isPaneInteractable(pane))
        this.historyController.applyFocusAfterUpdate(shown, this.renderedLevitatedPane)
        if (this.historyController.pendingHistoryChange) {
            const reason = this.historyController.pendingHistoryChange
            this.historyController.pendingHistoryChange = undefined
            this.historyController.dispatchDestinationChange(reason)
        }
        if (shown.join() !== this.reportedVisible.join() || this.reportedReflowed !== reflowed?.pane
            || this.reportedLevitated !== levitated || interactable.join() !== this.reportedInteractable.join()) {
            this.reportedVisible = shown
            this.reportedInteractable = interactable
            this.reportedReflowed = reflowed?.pane
            this.reportedLevitated = levitated
            this.dispatchEvent(new CustomEvent<IPaneScaffoldLayoutChangeDetail>('pane-layout-change', {
                detail: {
                    visiblePanes: [...shown], interactablePanes: [...interactable],
                    reflowedPane: reflowed && { ...reflowed }, levitatedPane: levitated,
                },
                bubbles: true,
                composed: true,
            }))
        }
        this.motionController.dispatchBackPreviewChange()
    }

    protected getRenderClasses() {
        return {
            grid: true,
            reflowing: this.reflowed !== undefined,
            'block-partitioned': Boolean(this.blockPartitions),
            excluded: Boolean(this.partitions),
            animated: this.animatePanes && this.hasUpdated && !this.motionController.snapControlledLayout,
            previewing: Boolean(this.motionController.preview),
        }
    }

    protected override render() {
        const { spacer } = this.effectiveDirective
        const floating = this.renderedLevitatedPane
        const scrim = floating?.strategy.scrim
        const floatingBand = this.blockPartitions && this.paneRows()[0]
        const firstPaneColumn = this.partitions ? 2 : 1
        const orderedRoles = new Set(this.visible)
        if (this.reflowed) orderedRoles.add(this.reflowed.pane)
        if (this.levitated) orderedRoles.add(this.levitated.pane)
        for (const role of Roles) orderedRoles.add(role)
        const widths = this.expansionController.widths
        const tracks = widths.length === 2
            ? this.expansionController.expansionTracks(widths).map(width => `${width}px`).join(' ')
            : widths.map(width => `${width}px`).join(` ${spacer}px `)
        const partitionColumns = this.partitions && this.panePartitionTracks(this.visible, false)
        const rtlColumns = this.partitions && this.panePartitionTracks(this.visible, true)
        const preview = this.motionController.preview && !this.reducedMotionMatches ? this.motionController.preview : undefined
        const previewLayout = preview && ('index' in preview.target
            ? this.historyController.getPaneLayout(preview.target.index)
            : this.controlledLayout(preview.target.value))
        const previewBounds = preview && previewLayout && this.previewRectangles(preview.target, previewLayout)
        const previewScrim = Boolean(previewLayout?.levitated?.strategy.scrim)
        const scrimRole = (scrim ? this.levitated : previewScrim ? previewLayout?.levitated : undefined)?.pane
        const hasMargins = Boolean(this.layoutDirective?.paneMargins || this.layoutDirective?.paneInsets)
        const layout = { expanded: this.visible, reflowed: this.reflowed, levitated: this.levitated }
        const currentBounds = hasMargins ? this.paneRectangles(layout, false, widths) : undefined
        const rtlBounds = hasMargins && this.partitions ? this.paneRectangles(layout, true, widths) : undefined
        const rtl = !isServer && this.motionController.panePresenceMotions.size > 0 && (this.partitions ? this.matches(':dir(rtl)') : this.direction < 0)
        const presenceOffset = this.motionController.presenceOrigin && this.motionController.panePresenceMotions.size
            ? panePresenceOffset(
                this.width, rtl, resolvePaneOrder(this.pattern, this.layoutDirective?.paneOrder),
                this.motionController.panePresenceMotions, this.motionController.presenceOrigin,
                this.paneRectangles(layout, rtl, widths),
            )
            : undefined
        const formatColumns = (columns: number[]) => columns.length ? columns.map(width => `${width}px`).join(' ') : 'minmax(0, 1fr)'
        const { widthSizeClass, heightSizeClass } = this.windowSizeClass
        return html`
            <div class=${classMap(this.getRenderClasses())} data-width-class=${widthSizeClass} data-height-class=${heightSizeClass}
                @focusin=${this.historyController.rememberFocus} @keydown=${this.handleLevitationKeys}
                @transitionend=${this.motionController.finishPresenceMotion} style=${styleMap({
                '--_pane-tracks': partitionColumns ? formatColumns(partitionColumns)
                    : this.visible.length <= 1 ? 'minmax(0, 1fr)' : tracks,
                '--_pane-tracks-rtl': rtlColumns ? formatColumns(rtlColumns) : undefined,
                '--_pane-rows': this.reflowed || this.blockPartitions ? this.paneRowTracks : undefined,
            })}>
                ${scrimRole ? html`<div class="scrim" part="pane-scrim" aria-hidden="true"
                    style=${styleMap({
                        pointerEvents: !scrim ? 'none' : undefined,
                        opacity: preview && Boolean(scrim) !== previewScrim
                            ? String(scrim ? 1 - preview.progress : preview.progress) : undefined,
                    })}
                    @click=${scrim ? this.dismissLevitatedPane : nothing}>
                    <div class="scrim-visual" inert>
                        <slot name=${`${scrimRole}-scrim`}><span class="default-scrim"></span></slot>
                    </div>
                </div>` : nothing}
                ${repeat(orderedRoles, role => role, role => {
                    const index = this.visible.indexOf(role)
                    const reflowed = role === this.reflowed?.pane
                    const levitated = role === floating?.pane ? floating.strategy : undefined
                    const resize = levitated?.resize && this.expansionController.getFloatingResize(role, levitated.resize)
                    const size = levitated && this.preferredPaneSize(role)
                    const leaving = this.motionController.exitingPaneBounds.get(role)
                    const hidden = !levitated && (this.layoutUnavailable || (index < 0 && !reflowed))
                    const customEnter = this.motionController.paneAnimation(role).enter !== undefined
                    const customExit = this.motionController.exitingPaneTransitions.has(role)
                    const presence = (hidden ? customExit : customEnter) ? undefined : this.motionController.panePresenceMotions.get(role)
                    const offset = presence && presenceOffset?.(role)
                    const target = previewBounds?.get(role)
                    const previewOnly = target && (hidden || this.isCollapsed(index)) ? target : undefined
                    const origin = preview?.from.get(role)
                    const previewTransform = preview && origin && !previewOnly
                        ? target ? interpolatePaneBounds(origin, target, preview.progress) : `scale(${1 - preview.progress * 0.1})`
                        : undefined
                    const previewOpacity = preview && (previewOnly || (!hidden && !target))
                        ? previewOnly ? preview.progress : 1 - preview.progress
                        : undefined
                    const bounds = currentBounds?.get(role)
                    const margins = bounds && this.marginsFor(role, false, bounds)
                    const floatingHeight = size ? (resize && !resize.inline ? resize.value : size.height) : 0
                    const rtlBox = rtlBounds?.get(role)
                    const rtlMargins = rtlBox && this.marginsFor(role, true, rtlBox)
                    return html`
                        <div class="pane" part="pane pane-${role}${levitated ? ' levitated-pane' : ''}" id="pane-${role}"
                            style=${styleMap({
                                gridColumn: !levitated && !previewOnly && (index >= 0 || reflowed)
                                    ? String(firstPaneColumn + (reflowed ? 0 : 2 * index)) : undefined,
                                gridRow: this.blockPartitions && !levitated && !previewOnly && !hidden
                                    ? (reflowed ? '4' : '2') : undefined,
                                insetBlockStart: levitated && floatingBand && !margins ? `${floatingBand.start}px` : undefined,
                                insetBlockEnd: levitated && floatingBand && !margins ? `${this.viewportController.height - floatingBand.end}px` : undefined,
                                '--_levitated-inline-size': size ? `${resize?.inline ? resize.value : size.width}px` : undefined,
                                '--_levitated-block-size': size ? `${Math.min(floatingHeight, floatingBand ? floatingBand.end - floatingBand.start : this.viewportController.height)}px` : undefined,
                                '--_exit-left': leaving ? `${leaving.left}px` : undefined,
                                '--_exit-top': leaving ? `${leaving.top}px` : undefined,
                                '--_exit-width': leaving ? `${leaving.width}px` : undefined,
                                '--_exit-height': leaving ? `${leaving.height}px` : undefined,
                                '--_preview-left': previewOnly ? `${previewOnly.left}px` : undefined,
                                '--_preview-top': previewOnly ? `${previewOnly.top}px` : undefined,
                                '--_preview-width': previewOnly ? `${previewOnly.width}px` : undefined,
                                '--_preview-height': previewOnly ? `${previewOnly.height}px` : undefined,
                                '--_preview-transform': previewTransform,
                                '--_pane-presence-translate': offset === undefined ? undefined : `${offset}px`,
                                '--_pane-margin-inline-start': margins ? `${margins.inlineStart}px` : undefined,
                                '--_pane-margin-inline-end': margins ? `${margins.inlineEnd}px` : undefined,
                                '--_pane-margin-block-start': margins ? `${margins.blockStart}px` : undefined,
                                '--_pane-margin-block-end': margins ? `${margins.blockEnd}px` : undefined,
                                '--_pane-margin-inline-start-rtl': rtlMargins ? `${rtlMargins.inlineStart}px` : undefined,
                                '--_pane-margin-inline-end-rtl': rtlMargins ? `${rtlMargins.inlineEnd}px` : undefined,
                                '--_levitated-inset-inline': margins && levitated ? `${margins.box.left}px` : undefined,
                                '--_levitated-inset-block': margins && levitated ? `${margins.box.top}px` : undefined,
                                '--_levitated-inset-width': margins && levitated ? `${margins.box.width}px` : undefined,
                                '--_levitated-inset-height': margins && levitated ? `${margins.box.height}px` : undefined,
                                opacity: previewOpacity === undefined ? undefined : String(previewOpacity),
                            })}
                            ?hidden=${hidden && !previewOnly} ?data-pane-exit=${Boolean(leaving)} ?data-preview-only=${Boolean(previewOnly)}
                            ?data-custom-enter=${customEnter} ?data-custom-exit=${customExit}
                            data-pane-motion=${presence?.direction ?? nothing} ?data-motion-delayed=${Boolean(presence?.delayed)}
                            ?data-moving-pane=${Boolean((!hidden || leaving) && (offset || presence?.direction === 'center'))}
                            ?data-preview-transform=${Boolean(previewTransform)}
                            ?data-preview-levitated=${previewLayout?.levitated?.pane === role}
                            ?data-pane-margins=${Boolean(margins)} ?data-pane-margins-rtl=${Boolean(rtlMargins)}
                            data-alignment=${levitated ? levitationAlignment(levitated) : nothing}
                            data-resize-edge=${resize?.dockedEdge ?? nothing}
                            role=${levitated ? (scrim ? 'dialog' : levitated.label ? 'region' : nothing) : nothing}
                            aria-modal=${levitated && scrim ? 'true' : nothing}
                            aria-label=${levitated?.label ?? (levitated && scrim ? role : nothing)}
                            ?data-reflowed=${reflowed} ?inert=${!this.isPaneInteractable(role)} tabindex="-1">
                            ${resize ? this.renderFloatingHandle(role, resize, levitated!.resize!) : nothing}
                            <slot name=${role} @slotchange=${this.handleSlotChange}></slot>
                        </div>
                        ${!this.layoutUnavailable && !this.partitions && index >= 0 && index < this.visible.length - 1
                            ? this.resizable ? this.renderSplitter(role, index)
                                : html`<div part="pane-spacer" style=${styleMap({ gridColumn: String(2 * index + 2) })}></div>`
                            : nothing}
                    `
                })}
            </div>
        `
    }

    private get renderedLevitatedPane(): PaneLayout['levitated'] {
        return this.blockPartitions?.length === 0 ? undefined : this.levitated
    }

    private panePartitionTracks(
        roles: readonly PaneScaffoldRole[],
        rtl: boolean,
        { spacer, preferred, minimumWidth, preferredWidths } = this.effectiveDirective,
    ): number[] {
        const physicalRoles = rtl ? roles.toReversed() : roles
        const tracks = partitionTracks(this.width, spacer, preferred, minimumWidth, this.pattern, preferredWidths)(
            this.partitions!,
            physicalRoles,
        )
        return rtl ? tracks.reverse() : tracks
    }

    private previewRectangles(target: PanePreviewTarget, layout: PaneLayout): Map<PaneScaffoldRole, PaneRectangle> {
        const rtl = isServer ? false : (this.partitions ? this.matches(':dir(rtl)') : this.direction < 0)
        const prior = 'index' in target && target.index === this.scene?.previousSceneIndex ? this.scene?.previousDirective : undefined
        const directive = prior
            ? resolveDirective(this.width, this.viewportController.height, this.viewportController.directiveOptions)(prior)
            : this.effectiveDirective
        const bounds = this.paneRectangles(layout, rtl, this.expansionController.widthsFor(layout.expanded, directive), directive)
        for (const [role, rect] of bounds) {
            const adjusted = this.marginsFor(role, rtl, rect)?.box
            if (adjusted) bounds.set(role, adjusted)
        }
        return bounds
    }

    private marginsFor(role: PaneScaffoldRole, rtl: boolean, rect: PaneRectangle) {
        const fixed = this.layoutDirective?.paneMargins?.[role]
        const insets = this.layoutDirective?.paneInsets?.[role]
        if (fixed || insets) return resolvePaneMargins(this.width, this.viewportController.height, rtl, fixed, insets)(rect)
    }

    private paneRectangles(
        { expanded, reflowed, levitated }: PaneLayout,
        rtl: boolean,
        widths: readonly number[],
        directive = this.effectiveDirective,
    ): Map<PaneScaffoldRole, PaneRectangle> {
        const [primary, secondary] = this.paneRows(reflowed?.pane, directive)
        if (!primary) return new Map()
        const { spacer } = directive
        const collapsed = widths.length === 2 ? widths.findIndex(width => width === 0) : -1
        const columns = this.partitions ? this.panePartitionTracks(expanded, rtl, directive) : widths.flatMap((width, i) => [
            i === 0 || collapsed >= 0 ? 0 : spacer,
            width > 0 && collapsed >= 0 ? this.width : width,
        ])
        const bounds = paneRectanglesFromTracks(this.width, primary.end - primary.start, rtl)(columns, expanded)
        for (const [role, rect] of bounds) bounds.set(role, { ...rect, top: primary.start })
        if (reflowed && secondary) {
            const anchor = bounds.get(reflowed.reflowUnder)
            if (anchor) bounds.set(reflowed.pane, { ...anchor, top: secondary.start, height: secondary.end - secondary.start })
        }
        if (levitated) {
            const { pane, strategy } = levitated
            const preferred = this.preferredPaneSize(pane, directive)
            const resize = strategy.resize && this.expansionController.getFloatingResize(pane, strategy.resize, preferred)
            const width = Math.min(this.width, resize?.inline ? resize.value : preferred.width)
            const floatingBand = this.paneRows()[0]
            const height = Math.min(floatingBand.end - floatingBand.start, resize && !resize.inline ? resize.value : preferred.height)
            const alignment = levitationAlignment(strategy)
            const inline = alignment.endsWith('inline-start') ? 0
                : alignment.endsWith('inline-end') ? this.width - width : (this.width - width) / 2
            const top = alignment.startsWith('block-start') ? floatingBand.start
                : alignment.startsWith('block-end') ? floatingBand.end - height : (floatingBand.start + floatingBand.end - height) / 2
            bounds.set(pane, { left: rtl ? this.width - width - inline : inline, top, width, height })
        }
        return bounds
    }

    private get paneRowTracks(): string {
        const [primary, secondary] = this.paneRows(this.reflowed?.pane)
        if (!primary) return '0px 0px 0px 0px 0px'
        const gap = secondary ? secondary.start - primary.end : 0
        const lower = secondary ? secondary.end - secondary.start : 0
        const active = [primary.end - primary.start, gap, lower]
        const tracks = this.blockPartitions
            ? [primary.start, ...active, this.viewportController.height - (secondary?.end ?? primary.end)]
            : active
        return tracks.map(track => `${track}px`).join(' ')
    }

    /** @internal */
    public paneRows(
        pane?: PaneScaffoldRole,
        { verticalSpacer, preferredHeight, preferredHeights } = this.effectiveDirective,
    ): PaneRange[] {
        const selected = this.blockPartitions?.toSorted((a, b) => (b.end - b.start) - (a.end - a.start))
            .slice(0, pane ? 2 : 1).sort((a, b) => a.start - b.start) ?? [{ start: 0, end: this.viewportController.height }]
        if (!pane || selected.length !== 1) return selected
        const [region] = selected
        const gap = Math.min(verticalSpacer, region.end - region.start)
        const available = region.end - region.start - gap
        const preferred = preferredHeights[pane] ?? preferredHeight
        const lower = Math.min(available / 2, preferred)
        return [{ start: region.start, end: region.end - gap - lower }, { start: region.end - lower, end: region.end }]
    }

    /** @internal */
    public preferredPaneSize(
        role: PaneScaffoldRole,
        { preferred, preferredHeight, preferredWidths, preferredHeights } = this.effectiveDirective,
    ) {
        return {
            width: preferredWidths[role] ?? preferred,
            height: preferredHeights[role] ?? preferredHeight,
        }
    }

    private renderFloatingHandle(role: PaneScaffoldRole, resize: FloatingResize, config: IPaneScaffoldLevitationResize) {
        return html`<div class="floating-handle" part="levitated-resize-handle" role="separator" tabindex="0"
            aria-controls="pane-${role}" aria-label=${config.label ?? `Resize ${role} pane`}
            aria-orientation=${resize.inline ? 'vertical' : 'horizontal'}
            aria-valuemin=${Math.round(resize.min)} aria-valuemax=${Math.round(resize.max)} aria-valuenow=${Math.round(resize.value)}
            @keydown=${(event: KeyboardEvent) => this.expansionController.resizeFloatingWithKey(resize, event)}
            @click=${(event: MouseEvent) => { if (event.detail === 0) this.expansionController.cycleFloatingSize() }}
            @pointerdown=${(event: PointerEvent) => this.expansionController.startFloatingDrag(resize, event)}
            @pointermove=${this.expansionController.moveFloatingDrag} @pointerup=${this.expansionController.finishFloatingDrag}
            @pointercancel=${this.expansionController.finishFloatingDrag} @lostpointercapture=${this.expansionController.finishFloatingDrag}>
            ${this.renderHandleVisual(`${role}-floating-handle`)}
        </div>`
    }

    private renderSplitter(role: PaneScaffoldRole, index: number) {
        const width = this.expansionController.widths[index]
        const pairWidth = width + this.expansionController.widths[index + 1]
        const anchors = this.visible.length === 2 ? this.expansionController.getExpansionAnchors() : []
        const atStart = this.isCollapsed(index)
        const atEnd = this.isCollapsed(index + 1)
        const minimum = atStart || anchors.some(anchor => anchor.width === 0) ? 0 : this.expansionController.minimumPaneWidth
        const maximum = atEnd || anchors.some(anchor => anchor.width === pairWidth)
            ? pairWidth : pairWidth - this.expansionController.minimumPaneWidth
        return html`<div class="splitter" part="pane-spacer splitter" tabindex="0" role="separator" aria-orientation="vertical"
            style=${styleMap({ gridColumn: String(2 * index + 2) })}
            ?inert=${Boolean(this.levitated?.strategy.scrim)}
            data-collapsed=${atStart ? 'start' : atEnd ? 'end' : nothing}
            aria-controls="pane-${role}" aria-label=${`Resize ${role} pane`}
            aria-valuemin=${Math.round(minimum)} aria-valuemax=${Math.round(maximum)}
            aria-valuenow=${Math.round(width)} aria-valuetext=${`${Math.round(width)} pixels`}
            @keydown=${(event: KeyboardEvent) => this.expansionController.resizeWithKey(index, event)}
            @click=${this.expansionController.activateSplitter}
            @pointerdown=${(event: PointerEvent) => this.expansionController.startDrag(index, event)}
            @pointermove=${this.expansionController.moveDrag}
            @pointerup=${this.expansionController.endDrag}
            @pointercancel=${this.expansionController.endDrag}
            @lostpointercapture=${this.expansionController.endDrag}>
            ${this.renderHandleVisual(`${role}-divider`)}
        </div>`
    }

    private renderHandleVisual(slot: string) {
        return html`<span class="handle-visual" inert aria-hidden="true">
            <slot name=${slot}><span class="default-grip" part="resize-grip"></span></slot>
        </span>`
    }

    private readonly handleSlotChange = (): void => {
        this.requestUpdate()
    }

    private readonly dismissLevitatedPane = (): void => {
        if (!this.levitated) return
        if (this.scaffoldValue) {
            this.dispatchEvent(new CustomEvent('pane-dismiss-request', {
                detail: { pane: this.levitated.pane },
                bubbles: true,
                composed: true,
            }))
        } else if (this.canGoBack) {
            this.goBack()
        }
    }

    private readonly handleLevitationKeys = (event: KeyboardEvent): void => {
        const levitated = this.levitated
        if (!levitated || event.defaultPrevented) return
        if (event.key === 'Escape' && (this.scaffoldValue || this.canGoBack)) {
            event.preventDefault()
            this.dismissLevitatedPane()
        }
        if (event.key !== 'Tab' || !levitated.strategy.scrim) return
        const targets = this.historyController.focusTargets(this.historyController.assignedPane(levitated.pane))
            .filter(element => element.tabIndex >= 0 && element.getClientRects().length > 0)
        const handle = this.shadowRoot?.querySelector<HTMLElement>('[part=levitated-resize-handle]')
        if (handle) {
            if (levitated.strategy.resize?.dockedEdge.endsWith('-end')) targets.unshift(handle)
            else targets.push(handle)
        }
        const rootActive = (this.getRootNode() as Document | ShadowRoot).activeElement
        const active = rootActive === this ? this.shadowRoot?.activeElement : rootActive
        const boundary = event.shiftKey ? targets[0] : targets.at(-1)
        if (active !== boundary && targets.some(target => target === active)) return
        event.preventDefault()
        const next = event.shiftKey ? targets.at(-1) : targets[0]
        const target = next ?? this.shadowRoot!.getElementById(`pane-${levitated.pane}`)
        target?.focus()
    }
}
