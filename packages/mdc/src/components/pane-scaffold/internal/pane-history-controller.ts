/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { isServer, type ReactiveController, type ReactiveControllerHost } from 'lit'
import {
    PaneScaffoldBackNavigationBehavior,
    PaneScaffoldPattern,
    PaneScaffoldRole,
    type IMDCPaneScaffold,
    type IPaneScaffoldChangeDetail,
    type IPaneScaffoldDestination,
    type IPaneScaffoldDirective,
    type IPaneScaffoldScene,
    type IPaneScaffoldValue,
} from '../pane-scaffold.interface'
import {
    findBackDestination,
    initialDestination,
    PaneRoles,
    pruneHistory,
    resolveDirective,
    resolvePaneLayout,
    resolvePaneOrder,
    sameDestination,
    type PaneLayout,
} from './pane-state'

export interface HistoryEntry {
    destination: IPaneScaffoldDestination
    focus?: HTMLElement
}

const Roles = Object.values(PaneScaffoldRole)
const Focusable = 'a[href],button,input,select,textarea,summary,[tabindex],[contenteditable=true]'

/** Host contract for {@link PaneHistoryController}. */
export interface IPaneHistoryHost extends ReactiveControllerHost, HTMLElement {
    pattern: PaneScaffoldPattern
    backNavigationBehavior: PaneScaffoldBackNavigationBehavior
    ignoreDestinationHistory: boolean
    resizable: boolean
    disableAutoFocus: boolean
    layoutDirective?: IPaneScaffoldDirective
    adaptStrategies: IMDCPaneScaffold['adaptStrategies']
    readonly effectiveDirective: ReturnType<ReturnType<typeof resolveDirective>>
    readonly visible: readonly PaneScaffoldRole[]
    readonly previewBackProgress?: number
    readonly previewTargetIndex?: number
    isCollapsed(index: number): boolean
    isPaneInteractable(pane: PaneScaffoldRole): boolean
    clearPanePreview(): void
    cancelPreviewAnimation(): void
    snapControlledLayoutOnCommit(): void
    stopInteractionsForTransition(): void
}

/**
 * Manages pane navigation history, controlled `scaffoldValue`, `applyScene`,
 * child slot reconciliation, and focus restoration across pane transitions.
 */
export class PaneHistoryController implements ReactiveController {
    private readonly host: IPaneHistoryHost
    public synchronisedPattern: PaneScaffoldPattern
    public history: HistoryEntry[]
    public present = new Set<PaneScaffoldRole>()
    public pendingFocus?: HistoryEntry
    public focusBeforeReorder?: HTMLElement
    public focusAfterCollapse = false
    public pendingHistoryChange?: 'restore' | 'scene' | 'controlled'
    public scene?: IPaneScaffoldScene
    public controlledValue?: IPaneScaffoldValue

    public constructor(host: IPaneHistoryHost) {
        this.host = host
        this.synchronisedPattern = host.pattern
        this.history = [{ destination: initialDestination(host.pattern) }]
        host.addController(this)
    }

    public hostConnected(): void {}

    /** Active destination, preferring controlled `scaffoldValue` when set. */
    public get currentDestination(): IPaneScaffoldDestination {
        return { ...(this.controlledValue?.destination ?? this.history.at(-1)!.destination) }
    }

    /** Current computed {@link IPaneScaffoldValue} for the active history entry. */
    public get currentScaffoldValue(): IPaneScaffoldValue {
        return this.scaffoldValueAt(this.history.length - 1)
    }

    /** Whether backward navigation is possible with the default behavior. */
    public get canGoBack(): boolean {
        return this.canNavigateBack()
    }

    /** Returns the previous scaffold value matching `behavior`, or the current value if none. */
    public peekPreviousScaffoldValue(behavior = this.host.backNavigationBehavior): IPaneScaffoldValue {
        const index = this.getBackDestination(behavior)
        return index < 0 ? this.currentScaffoldValue : this.scaffoldValueAt(index)
    }

    /** Whether backward navigation is possible for `behavior`. */
    public canNavigateBack(behavior = this.host.backNavigationBehavior): boolean {
        if (this.controlledValue) return false
        if (this.scene) return this.scene.backNavigationBehavior === behavior && this.scene.previousEntries.length > 0
        return this.getBackDestination(behavior) >= 0
    }

    /** Whether a back preview can be started for `behavior`. */
    public canPreviewBack(behavior: PaneScaffoldBackNavigationBehavior): boolean {
        return this.getBackDestination(behavior) >= 0
    }

    /** Pushes a new pane destination onto the history stack. */
    public navigateTo(pane: PaneScaffoldRole, contentKey?: string): void {
        if (this.controlledValue) throw new Error('Update the application-controlled scaffold value to navigate')
        if (this.scene) throw new Error('Update the application navigation stack and apply its pane scene')
        this.reconcile()
        if (!this.present.has(pane)) throw new Error(`Unavailable pane: ${pane}`)
        if (contentKey !== undefined && typeof contentKey !== 'string') throw new Error('Pane content key must be a string')
        const destination = { pane, contentKey }
        if (sameDestination(this.currentDestination)(destination)) return
        this.rememberFocus()
        const entry = { destination }
        this.history = [...this.history, entry]
        this.destinationChanged('navigate', entry)
    }

    /** Navigates back according to `behavior`, or dispatches `pane-scene-back-request` for scenes. */
    public goBack(behavior: PaneScaffoldBackNavigationBehavior): void {
        if (this.controlledValue) throw new Error('Update the application-controlled scaffold value to navigate back')
        if (this.scene) {
            if (!this.canNavigateBack(behavior)) throw new Error('No matching previous entries for the pane scene')
            this.host.cancelPreviewAnimation()
            this.host.dispatchEvent(new CustomEvent('pane-scene-back-request', {
                detail: { previousEntries: [...this.scene.previousEntries] },
                bubbles: true,
                composed: true,
            }))
            return
        }
        this.reconcile()
        const index = this.getBackDestination(behavior)
        if (index < 0) throw new Error('No destination matches the pane back navigation behavior')
        if (this.host.previewBackProgress === 1 && this.host.previewTargetIndex === index) {
            this.host.snapControlledLayoutOnCommit()
        }
        this.history = this.history.slice(0, index + 1)
        this.destinationChanged('back', this.history.at(-1)!)
    }

    /** Finds the target history index for `behavior`, or `-1` if unavailable. */
    public getBackDestination(behavior: PaneScaffoldBackNavigationBehavior): number {
        if (this.controlledValue) return -1
        if (this.scene) return this.scene.backNavigationBehavior === behavior ? this.scene.previousSceneIndex ?? -1 : -1
        const destinations = this.history.map(entry => entry.destination)
        const layoutAt = (index: number) => {
            const { expanded, reflowed, levitated } = this.getPaneLayout(index)
            return `${expanded.join()}/${reflowed?.pane ?? ''}/${levitated?.pane ?? ''}`
        }
        return findBackDestination(behavior, layoutAt)(destinations)
    }

    /** Resolves the {@link PaneLayout} at a given history index. */
    public getPaneLayout(index = this.history.length - 1): PaneLayout {
        if (this.controlledValue) return this.controlledLayout(this.controlledValue)
        const start = this.host.ignoreDestinationHistory ? index : 0
        const roles = this.history.slice(start, index + 1).map(entry => entry.destination.pane)
        let present = this.present
        if (this.scene) {
            const candidates = new Set(roles)
            const hasDetailPlaceholder = index === this.scene.previousSceneIndex
                ? this.scene.previousHasDetailPlaceholder ?? this.scene.hasDetailPlaceholder
                : this.scene.hasDetailPlaceholder
            if (hasDetailPlaceholder && candidates.has('list')) candidates.add('detail')
            present = new Set([...this.present].filter(role => candidates.has(role)))
        }
        return resolvePaneLayout(
            this.synchronisedPattern,
            this.host.effectiveDirective,
            this.host.adaptStrategies,
            roles,
            this.host.layoutDirective?.paneOrder,
        )(present)
    }

    /** Builds an {@link IPaneScaffoldValue} snapshot for history `index`. */
    public scaffoldValueAt(index: number): IPaneScaffoldValue {
        const { expanded, reflowed, levitated } = this.getPaneLayout(index)
        return {
            destination: this.controlledValue ? this.currentDestination : { ...this.history[index].destination },
            expandedPanes: expanded,
            reflowedPane: reflowed,
            levitatedPane: levitated?.pane,
        }
    }

    /** Validates and resolves a controlled {@link IPaneScaffoldValue} into a {@link PaneLayout}. */
    public controlledLayout(value: IPaneScaffoldValue): PaneLayout {
        const order = resolvePaneOrder(this.host.pattern, this.host.layoutDirective?.paneOrder)
        const { destination, expandedPanes, reflowedPane, levitatedPane } = value
        if (!destination || !order.includes(destination.pane)
            || (destination.contentKey !== undefined && typeof destination.contentKey !== 'string')
            || !Array.isArray(expandedPanes)) throw new Error('Invalid controlled pane scaffold value')
        const roles = [...expandedPanes]
        if (reflowedPane) roles.push(reflowedPane.pane)
        if (levitatedPane !== undefined) roles.push(levitatedPane)
        if (new Set(roles).size !== roles.length || !roles.every(role => order.includes(role))
            || (reflowedPane && !expandedPanes.includes(reflowedPane.reflowUnder))) {
            throw new Error('Invalid controlled pane arrangement')
        }
        const expanded = order.filter(role => expandedPanes.includes(role) && this.present.has(role))
        const reflowed = reflowedPane && expanded.includes(reflowedPane.reflowUnder) && this.present.has(reflowedPane.pane)
            ? { ...reflowedPane } : undefined
        const strategy = levitatedPane && this.host.adaptStrategies[levitatedPane]
        const levitated: PaneLayout['levitated'] = levitatedPane && this.present.has(levitatedPane)
            ? { pane: levitatedPane, strategy: strategy?.type === 'levitate' ? strategy : { type: 'levitate' } } : undefined
        return { expanded, reflowed, levitated }
    }

    /** Reconciles slotted children, pattern changes, and pruned history entries. */
    public reconcile(): void {
        if (!Object.values(PaneScaffoldPattern).includes(this.host.pattern)) {
            throw new Error(`Invalid pane pattern: ${this.host.pattern}`)
        }
        const previous = this.currentDestination
        const roles: readonly PaneScaffoldRole[] = PaneRoles[this.host.pattern]
        this.present = new Set(roles.filter(role => this.assignedPane(role).length > 0))

        if (this.synchronisedPattern !== this.host.pattern) {
            this.scene = undefined
            this.synchronisedPattern = this.host.pattern
            this.history = [{ destination: initialDestination(this.host.pattern) }]
            if (!this.controlledValue) this.destinationChanged('pattern-change')
            return
        }
        if (this.controlledValue || this.scene) return
        const valid = pruneHistory(this.present)(this.history)
        if (valid.length === this.history.length) return
        this.host.clearPanePreview()
        const first = roles.find(role => this.present.has(role))
        this.history = valid.length ? valid : [{
            destination: first ? { pane: first, contentKey: undefined } : initialDestination(this.host.pattern),
        }]
        if (this.pendingHistoryChange) {
            if (this.pendingFocus) this.pendingFocus = this.history.at(-1)
        } else if (!sameDestination(previous)(this.currentDestination)) {
            this.destinationChanged('pane-removed', this.history.at(-1))
        }
    }

    /** Applies an external {@link IPaneScaffoldScene} snapshot. */
    public applyScene(scene: IPaneScaffoldScene): void {
        if (!scene.history.length) throw new Error('Pane scene must have a destination')
        const sameScene = this.scene?.key === scene.key && this.scene.pattern === scene.pattern
        const nextDestination = scene.history.at(-1)!
        const destinationChanged = !sameScene || !sameDestination(this.currentDestination)(nextDestination)
        const previousDestination = this.host.previewTargetIndex !== undefined
            ? this.scaffoldValueAt(this.host.previewTargetIndex).destination : undefined
        if (this.host.previewBackProgress === 1 && sameScene && previousDestination
            && sameDestination(previousDestination)(nextDestination)) {
            this.host.snapControlledLayoutOnCommit()
        }
        const oldEntries = sameScene ? this.history : []
        const hadFocus = this.focusedPane() !== undefined
        this.host.stopInteractionsForTransition()
        this.host.clearPanePreview()
        this.controlledValue = undefined
        this.scene = scene
        this.host.pattern = this.synchronisedPattern = scene.pattern
        this.host.layoutDirective = scene.directive
        this.host.adaptStrategies = scene.adaptStrategies
        this.host.backNavigationBehavior = scene.backNavigationBehavior
        this.host.ignoreDestinationHistory = false
        this.history = scene.history.map((destination, index) => {
            const previous = oldEntries[index]
            return previous && sameDestination(previous.destination)(destination)
                ? previous : { destination: { ...destination } }
        })
        if (destinationChanged) {
            this.pendingFocus = hadFocus ? this.history.at(-1) : undefined
            this.pendingHistoryChange = 'scene'
        }
        this.host.requestUpdate()
    }

    /** Replaces pattern and history during `restoreState`. */
    public restoreHistory(pattern: PaneScaffoldPattern, history: readonly { readonly pane: PaneScaffoldRole; readonly contentKey?: string }[]): void {
        const hadFocus = this.focusedPane() !== undefined
        this.controlledValue = undefined
        this.scene = undefined
        this.synchronisedPattern = pattern
        this.history = history.map(destination => ({ destination: { pane: destination.pane, contentKey: destination.contentKey } }))
        this.pendingFocus = hadFocus ? this.history.at(-1) : undefined
        this.pendingHistoryChange = 'restore'
    }

    /** Returns direct child elements assigned to `role`. */
    public assignedPane(role: PaneScaffoldRole): Element[] {
        if (isServer) return []
        return [...this.host.children].filter(child => child.slot === role)
    }

    /** Records focus and triggers update + `pane-change` event. */
    public destinationChanged(reason: IPaneScaffoldChangeDetail['reason'], entry?: HistoryEntry): void {
        this.pendingHistoryChange = undefined
        this.host.clearPanePreview()
        this.pendingFocus = entry
        this.host.requestUpdate()
        this.dispatchDestinationChange(reason)
    }

    /** Dispatches the `pane-change` custom event. */
    public dispatchDestinationChange(reason: IPaneScaffoldChangeDetail['reason']): void {
        this.host.dispatchEvent(new CustomEvent<IPaneScaffoldChangeDetail>('pane-change', {
            detail: { destination: this.currentDestination, reason },
            bubbles: true,
            composed: true,
        }))
    }

    /** Returns the role of the currently focused pane, if any. */
    public focusedPane(): PaneScaffoldRole | undefined {
        if (isServer) return undefined
        const active = (this.host.getRootNode() as Document | ShadowRoot).activeElement
        const wrapper = this.focusedShadowElement?.closest('.pane')
        return Roles.find(role => wrapper?.id === `pane-${role}`
            || this.assignedPane(role).some(element => element.contains(active ?? null)))
    }

    /** Returns the active element inside the shadow root when the host holds focus. */
    public get focusedShadowElement(): Element | null | undefined {
        if (isServer) return undefined
        if ((this.host.getRootNode() as Document | ShadowRoot).activeElement === this.host) {
            return this.host.shadowRoot?.activeElement
        }
    }

    /** Remembers the currently focused element on the active history entry. */
    public readonly rememberFocus = (): void => {
        if (isServer || this.controlledValue) return
        if (this.focusedPane() !== this.currentDestination.pane) return
        const active = (this.host.getRootNode() as Document | ShadowRoot).activeElement
        this.history.at(-1)!.focus = (active === this.host ? this.host.shadowRoot?.activeElement : active) as HTMLElement
    }

    /** Moves focus to `previous` or the first focusable descendant in `role`. */
    public focusPane(role: PaneScaffoldRole, previous?: HTMLElement): void {
        const wrapper = this.host.shadowRoot!.getElementById(`pane-${role}`)!
        const assigned = this.assignedPane(role)
        const canRestore = previous && (previous === wrapper || assigned.some(element => element.contains(previous)))
        const targets = previous ? [...(canRestore ? [previous] : []), wrapper] : [...this.focusTargets(assigned), wrapper]
        for (const target of targets) {
            if (!(target instanceof HTMLElement) || target.matches(':disabled, input[type=hidden]') || target.closest('[hidden], [inert]')) continue
            target.focus({ preventScroll: true })
            if (this.focusedPane() === role) return
        }
    }

    /** Collects focusable, enabled, visible elements from `assigned`. */
    public focusTargets(assigned: readonly Element[]): HTMLElement[] {
        return assigned.flatMap(element => [
            ...(element.matches(Focusable) ? [element] : []),
            ...element.querySelectorAll(Focusable),
        ]).filter((element): element is HTMLElement => element instanceof HTMLElement
            && !element.matches(':disabled, input[type=hidden]') && !element.closest('[hidden], [inert]'))
    }

    /** Captures focus before DOM reordering when the visible layout changes. */
    public captureFocusBeforeReorder(nextPanes: readonly PaneScaffoldRole[]): void {
        if (isServer) return
        const focused = (this.host.getRootNode() as Document | ShadowRoot).activeElement
        const active = this.focusedShadowElement ?? focused
        const pane = this.focusedPane()
        this.focusBeforeReorder = active instanceof HTMLElement && ((pane && nextPanes.includes(pane)) || this.focusedShadowElement)
            ? active : undefined
    }

    /** Schedules focus restoration when the focused pane or splitter becomes unavailable. */
    public updatePendingFocusOnLayoutChange(
        nextPanes: readonly PaneScaffoldRole[],
        levitated: PaneLayout['levitated'],
        unavailable: boolean,
        partitions: unknown,
    ): void {
        if (isServer) return
        const focusedPane = this.focusedPane()
        const focusedSplitter = this.focusedShadowElement?.getAttribute('aria-controls')
        const focusedSplitterRemains = this.host.resizable && !unavailable && !partitions && !levitated?.strategy.scrim
            && this.host.visible.slice(0, -1).some(role => `pane-${role}` === focusedSplitter)
        if ((levitated?.strategy.scrim && focusedPane !== levitated.pane)
            || (focusedPane && !nextPanes.includes(focusedPane))
            || (focusedSplitter && !focusedSplitterRemains)) {
            this.pendingFocus ??= this.history.at(-1)!
        }
    }

    /** Applies pending focus, collapse focus, or reorder focus preservation after render. */
    public applyFocusAfterUpdate(shown: readonly PaneScaffoldRole[], levitated: PaneLayout['levitated']): void {
        const entry = this.pendingFocus
        const focusAfterCollapse = this.focusAfterCollapse
        const focusBeforeReorder = this.focusBeforeReorder
        this.pendingFocus = undefined
        this.focusAfterCollapse = false
        this.focusBeforeReorder = undefined
        if ((entry || focusAfterCollapse) && shown.length && !this.host.disableAutoFocus
            && this.host.layoutDirective?.shouldAutoFocusCurrentDestination !== false) {
            const handle = focusAfterCollapse ? this.host.shadowRoot?.querySelector<HTMLElement>('[role=separator]') : undefined
            if (handle) handle.focus({ preventScroll: true })
            else {
                const role = levitated && this.host.isPaneInteractable(levitated.pane) && levitated.strategy.scrim
                    ? levitated.pane
                    : entry && shown.includes(entry.destination.pane) ? entry.destination.pane : shown[0]
                this.focusPane(role, entry?.focus)
            }
        } else if (focusBeforeReorder?.isConnected && !focusBeforeReorder.closest('[hidden], [inert]')) {
            focusBeforeReorder.focus({ preventScroll: true })
        }
    }
}
