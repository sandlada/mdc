/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { cancelTrackedAnimations } from '../../../utils/motion'
import {
    PaneScaffoldBackNavigationBehavior,
    PaneScaffoldPattern,
    PaneScaffoldRole,
    type IMDCPaneScaffold,
    type IPaneAnimation,
    type IPaneScaffoldBackPreview,
    type IPaneScaffoldDirective,
    type IPaneScaffoldScene,
    type IPaneScaffoldTransition,
    type IPaneScaffoldValue,
    type IPaneTransition,
} from '../pane-scaffold.interface'
import { backGestureProgress } from './pane-curve'
import { animatePaneBounds, animatePaneDeparture, capturePaneMotion, type PaneMotionBounds } from './pane-motion'
import { resolvePanePresenceMotions, type PanePresenceMotion } from './pane-presence-motion'
import { resolvePaneOrder, type PaneLayout } from './pane-state'

export type PanePreviewTarget =
    | { index: number; behavior: PaneScaffoldBackNavigationBehavior }
    | { value: IPaneScaffoldValue }

const Roles = Object.values(PaneScaffoldRole)

/** Host contract for {@link PaneMotionController}. */
export interface IPaneMotionHost extends ReactiveControllerHost, HTMLElement {
    readonly pattern: PaneScaffoldPattern
    readonly animatePanes: boolean
    readonly backNavigationBehavior: PaneScaffoldBackNavigationBehavior
    readonly layoutDirective?: IPaneScaffoldDirective
    readonly paneAnimations: IMDCPaneScaffold['paneAnimations']
    readonly visible: readonly PaneScaffoldRole[]
    readonly reflowed?: PaneLayout['reflowed']
    readonly levitated?: PaneLayout['levitated']
    readonly layoutUnavailable: boolean
    readonly reducedMotionMatches: boolean
    readonly hasUpdated: boolean
    readonly scene?: IPaneScaffoldScene
    scaffoldValue?: IPaneScaffoldValue
    readonly currentScaffoldValue: IPaneScaffoldValue
    isCollapsed(index: number): boolean
    controlledLayout(value: IPaneScaffoldValue): PaneLayout
    scaffoldValueAt(index: number): IPaneScaffoldValue
    getBackDestination(behavior: PaneScaffoldBackNavigationBehavior): number
    goBack(behavior: PaneScaffoldBackNavigationBehavior): void
    stopInteractionsForPreview(): void
}

/**
 * Manages predictive back previews, controlled scaffold value transitions,
 * and WAAPI/CSS presence & bounds animations for panes.
 */
export class PaneMotionController implements ReactiveController {
    private readonly host: IPaneMotionHost
    public preview?: {
        progress: number
        target: PanePreviewTarget
        from: Map<PaneScaffoldRole, PaneMotionBounds>
    }
    public snapControlledLayout = false
    public backPreviewChanged = false
    public reportedBackPreview = false
    public paneMeasureChanged = false
    public readonly exitingPaneBounds = new Map<PaneScaffoldRole, PaneMotionBounds>()
    public readonly exitingPaneTransitions = new Map<PaneScaffoldRole, IPaneTransition>()
    public panePresenceMotions = new Map<PaneScaffoldRole, PanePresenceMotion>()
    public presenceOrigin?: ReadonlyMap<PaneScaffoldRole, PaneMotionBounds>

    private previewAnimation?: { cancel: () => void; finish: () => void }
    private readonly runningPaneAnimations = new Set<Animation>()
    private readonly renderedPaneAnimations = new Map<PaneScaffoldRole, IPaneAnimation>()
    private priorPaneBounds?: Map<PaneScaffoldRole, PaneMotionBounds>

    public constructor(host: IPaneMotionHost) {
        this.host = host
        host.addController(this)
    }

    public hostConnected(): void {}

    public hostDisconnected(): void {
        this.clearPanePreview()
        cancelTrackedAnimations(this.runningPaneAnimations)
        this.exitingPaneBounds.clear()
        this.exitingPaneTransitions.clear()
    }

    /** Completes any active preview animation when reduced motion is enabled. */
    public handleReducedMotion(): void {
        this.previewAnimation?.finish()
    }

    /** Active back preview progress and target scaffold value, if any. */
    public get backPreview(): IPaneScaffoldBackPreview | undefined {
        const preview = this.preview
        if (preview && 'index' in preview.target) {
            return { progress: preview.progress, target: this.host.scaffoldValueAt(preview.target.index) }
        }
    }

    /** Active controlled scaffold transition progress and target value, if any. */
    public get scaffoldTransition(): IPaneScaffoldTransition | undefined {
        const preview = this.preview
        if (preview && 'value' in preview.target) {
            return { progress: preview.progress, target: preview.target.value }
        }
    }

    /** Effective back navigation behavior for an active preview or host default. */
    public get previewBackBehavior(): PaneScaffoldBackNavigationBehavior {
        const target = this.preview?.target
        return target && 'behavior' in target ? target.behavior : this.host.backNavigationBehavior
    }

    /** Seeks a controlled `scaffoldValue` transition to `progress` (`0..1`). */
    public seekScaffoldValue(progress: number, target: IPaneScaffoldValue): void {
        if (!this.host.scaffoldValue) throw new Error('Seeking requires an application-controlled scaffold value')
        if (!Number.isFinite(progress) || progress < 0 || progress > 1) {
            throw new Error('Scaffold transition progress must be between 0 and 1')
        }
        this.host.controlledLayout(target)
        this.previewAnimation?.cancel()
        if (progress === 0) this.clearPanePreview()
        else if (this.preview && 'value' in this.preview.target) {
            this.preview.target = { value: target }
            this.preview.progress = progress
        } else {
            this.startPanePreview(progress, { value: target })
        }
        this.host.requestUpdate()
    }

    /** Immediately snaps controlled `scaffoldValue` to `target` without animation. */
    public snapToScaffoldValue(target: IPaneScaffoldValue): void {
        this.host.scaffoldValue = target
        this.snapControlledLayout = true
        this.clearPanePreview()
        this.host.requestUpdate()
    }

    /** Animates controlled `scaffoldValue` to `target` over `duration` milliseconds. */
    public animateToScaffoldValue(target: IPaneScaffoldValue, duration = 250): Promise<void> {
        if (!this.host.scaffoldValue) throw new Error('Animating requires an application-controlled scaffold value')
        if (!Number.isFinite(duration) || duration < 0) {
            throw new Error('Scaffold transition duration must be finite and nonnegative')
        }
        this.host.controlledLayout(target)
        const start = this.scaffoldTransition?.target === target ? this.scaffoldTransition.progress : 0
        if (start === 1 || duration === 0 || this.host.reducedMotionMatches) {
            this.snapToScaffoldValue(target)
            return this.host.updateComplete.then(() => undefined)
        }
        if (start === 0) this.startPanePreview(0, { value: target })
        this.host.requestUpdate()
        return this.animatePreviewProgress(start, 1, duration, () => this.snapToScaffoldValue(target))
    }

    /** Seeks predictive back preview to `progress` (`0..1`). */
    public seekBack(progress: number, behavior = this.previewBackBehavior): void {
        if (!Number.isFinite(progress) || progress < 0 || progress > 1) {
            throw new Error('Back preview progress must be between 0 and 1')
        }
        if (progress === 0) {
            this.clearPanePreview()
        } else {
            const index = this.host.getBackDestination(behavior)
            if (index < 0) throw new Error('No destination matches the pane back navigation behavior')
            this.previewAnimation?.cancel()
            if (this.preview && 'behavior' in this.preview.target && this.preview.target.behavior === behavior) {
                if (this.preview.progress === progress) return
                this.preview.progress = progress
                this.backPreviewChanged = true
            } else {
                this.startPanePreview(progress, { behavior, index })
            }
        }
        this.host.requestUpdate()
    }

    /** Seeks predictive back preview using the gesture progress curve. */
    public seekBackGesture(progress: number, behavior?: PaneScaffoldBackNavigationBehavior): void {
        this.seekBack(backGestureProgress(this.host.currentScaffoldValue.expandedPanes.length)(progress), behavior)
    }

    /** Cancels an active back preview, animating back to `0` over `duration` ms. */
    public cancelBackPreview(duration = 250): Promise<void> {
        if (!Number.isFinite(duration) || duration < 0) {
            throw new Error('Back preview duration must be finite and nonnegative')
        }
        const preview = this.preview
        if (!preview || !('index' in preview.target)) return Promise.resolve()
        const clear = () => {
            this.clearPanePreview()
            this.host.requestUpdate()
        }
        if (duration === 0 || this.host.reducedMotionMatches) {
            clear()
            return this.host.updateComplete.then(() => undefined)
        }
        return this.animatePreviewProgress(preview.progress, 0, duration, clear)
    }

    /** Commits an active back preview, animating to `1` over `duration` ms then navigating back. */
    public commitBackPreview(duration = 250): Promise<void> {
        if (!Number.isFinite(duration) || duration < 0) {
            throw new Error('Back preview duration must be finite and nonnegative')
        }
        const preview = this.preview
        if (!preview || !('index' in preview.target)) throw new Error('No active back preview to commit')
        const { behavior } = preview.target
        const commit = () => {
            preview.progress = 1
            this.backPreviewChanged = true
            this.host.goBack(behavior)
            this.host.requestUpdate()
        }
        if (preview.progress === 1 || duration === 0 || this.host.reducedMotionMatches) {
            commit()
            return this.host.updateComplete.then(() => undefined)
        }
        return this.animatePreviewProgress(preview.progress, 1, duration, commit)
    }

    /** Cancels any running preview rAF animation without clearing preview state. */
    public cancelPreviewAnimation(): void {
        this.previewAnimation?.cancel()
    }

    /** Clears any active preview and cancels its animation. */
    public clearPanePreview(): void {
        this.previewAnimation?.cancel()
        if (this.preview && 'index' in this.preview.target) this.backPreviewChanged = true
        this.preview = undefined
    }

    /** Merges host and scene animation overrides for `role`. */
    public paneAnimation(role: PaneScaffoldRole): IPaneAnimation {
        return { ...this.host.paneAnimations[role], ...this.host.scene?.paneEntries[role]?.pane?.animation }
    }

    /** Captures pre-update bounds and computes presence/exit transitions for `willUpdate`. */
    public preparePaneMotion(
        layoutChanged: boolean,
        nextPanes: readonly PaneScaffoldRole[],
        nextExpanded: readonly PaneScaffoldRole[],
    ): void {
        if (!this.host.animatePanes || this.host.reducedMotionMatches || this.preview || this.snapControlledLayout) {
            cancelTrackedAnimations(this.runningPaneAnimations)
            this.exitingPaneBounds.clear()
            this.exitingPaneTransitions.clear()
            this.panePresenceMotions.clear()
            this.presenceOrigin = undefined
            return
        }
        if (!layoutChanged || !this.host.shadowRoot || !this.host.hasUpdated) return
        this.priorPaneBounds = capturePaneMotion(this.host.shadowRoot, Roles)
        this.presenceOrigin = this.priorPaneBounds
        const previousExpanded = this.host.layoutUnavailable
            ? [] : this.host.visible.filter((_role, index) => !this.host.isCollapsed(index))
        const previousFloating = this.host.levitated?.pane
        const previousReflowed = this.host.reflowed?.pane
        const previousHorizontal = previousExpanded.filter(role => nextExpanded.includes(role) || !nextPanes.includes(role))
        const nextHorizontal = nextExpanded.filter(role => role !== previousFloating && role !== previousReflowed)
        this.panePresenceMotions = resolvePanePresenceMotions(resolvePaneOrder(this.host.pattern, this.host.layoutDirective?.paneOrder))(
            previousHorizontal, nextHorizontal,
        )
        cancelTrackedAnimations(this.runningPaneAnimations)
        this.exitingPaneBounds.clear()
        this.exitingPaneTransitions.clear()
        for (const [role, bounds] of this.priorPaneBounds) {
            if (nextPanes.includes(role)) continue
            const transition = this.renderedPaneAnimations.get(role)?.exit
            if (transition === false) continue
            this.exitingPaneBounds.set(role, bounds)
            if (transition) this.exitingPaneTransitions.set(role, transition)
        }
    }

    /** Clears enter presence motions once CSS `translate`/`clip-path` transitions settle. */
    public readonly finishPresenceMotion = (event: TransitionEvent): void => {
        if (event.propertyName !== 'translate' && event.propertyName !== 'clip-path') return
        const element = event.target
        if (!(element instanceof HTMLElement) || !element.matches('.pane[data-pane-motion]')) return
        const grid = event.currentTarget as HTMLElement
        if (grid.getAnimations({ subtree: true }).some(animation => animation instanceof CSSTransition
            && (animation.transitionProperty === 'translate' || animation.transitionProperty === 'clip-path')
            && (animation.effect as KeyframeEffect).target?.matches('.pane[data-moving-pane]:not([hidden])')
            && animation.playState === 'running')) return
        for (const [role, motion] of this.panePresenceMotions) if (motion.phase === 'enter') this.panePresenceMotions.delete(role)
        if (!this.panePresenceMotions.size) this.presenceOrigin = undefined
        this.host.requestUpdate()
    }

    /** Runs WAAPI enter, exit, and bounds animations after render. */
    public animatePaneChanges(): void {
        const previous = this.priorPaneBounds
        this.priorPaneBounds = undefined
        for (const role of Roles) {
            const spec = this.paneAnimation(role)
            this.renderedPaneAnimations.set(role, spec)
            if (!previous) continue
            const pane = this.host.shadowRoot!.getElementById(`pane-${role}`)
            if (!pane) continue
            const exit = this.exitingPaneTransitions.get(role)
            const directionalExit = pane.hidden && pane.hasAttribute('data-moving-pane') && this.exitingPaneBounds.has(role)
            const from = previous.get(role)
            const transition = pane.hidden ? exit : from ? undefined : spec.enter
            const animation = transition
                ? pane.animate([...transition.keyframes], {
                    duration: transition.duration, easing: transition.easing, fill: exit ? 'forwards' : 'none',
                })
                : directionalExit ? animatePaneDeparture(pane.getAttribute('data-pane-motion') === 'center')(pane)
                    : !pane.hidden && from && spec.bounds !== false ? animatePaneBounds(from, spec.bounds)(pane) : undefined
            if (!animation) continue
            this.runningPaneAnimations.add(animation)
            void animation.finished.then(() => {
                if (!this.runningPaneAnimations.delete(animation) || (!exit && !directionalExit)) return
                this.exitingPaneTransitions.delete(role)
                this.exitingPaneBounds.delete(role)
                this.panePresenceMotions.delete(role)
                if (!this.panePresenceMotions.size) this.presenceOrigin = undefined
                this.host.requestUpdate()
                void this.host.updateComplete.then(() => animation.cancel())
            }, () => { this.runningPaneAnimations.delete(animation) })
        }
    }

    /** Dispatches `pane-back-preview-change` when preview state changed. */
    public dispatchBackPreviewChange(): void {
        if (!this.backPreviewChanged) return
        this.backPreviewChanged = false
        const preview = this.backPreview
        if (preview || this.reportedBackPreview) {
            this.reportedBackPreview = Boolean(preview)
            this.host.dispatchEvent(new CustomEvent<IPaneScaffoldBackPreview | null>('pane-back-preview-change', {
                detail: preview ?? null,
                bubbles: true,
                composed: true,
            }))
        }
    }

    private startPanePreview(progress: number, target: PanePreviewTarget): void {
        if ('index' in target || (this.preview && 'index' in this.preview.target)) this.backPreviewChanged = true
        this.host.stopInteractionsForPreview()
        cancelTrackedAnimations(this.runningPaneAnimations)
        this.exitingPaneBounds.clear()
        this.exitingPaneTransitions.clear()
        this.preview = {
            progress,
            target,
            from: this.host.shadowRoot ? capturePaneMotion(this.host.shadowRoot, Roles) : new Map(),
        }
    }

    private animatePreviewProgress(start: number, target: number, duration: number, commit: () => void): Promise<void> {
        this.previewAnimation?.cancel()
        return new Promise((resolve, reject) => {
            let frame = 0
            let firstTime: number | undefined
            const animation = {
                cancel: () => {
                    cancelAnimationFrame(frame)
                    this.previewAnimation = undefined
                    resolve()
                },
                finish: () => {
                    cancelAnimationFrame(frame)
                    this.previewAnimation = undefined
                    try {
                        commit()
                        void this.host.updateComplete.then(() => resolve(), reject)
                    } catch (error) {
                        reject(error)
                    }
                },
            }
            const step = (time: number): void => {
                if (this.previewAnimation !== animation || !this.preview) return
                firstTime ??= time
                const elapsed = (time - firstTime) / duration
                if (elapsed >= Math.abs(target - start)) {
                    animation.finish()
                    return
                }
                const progress = start + elapsed * Math.sign(target - start)
                if (progress !== this.preview.progress) {
                    this.preview.progress = progress
                    if ('index' in this.preview.target) this.backPreviewChanged = true
                    this.host.requestUpdate()
                }
                frame = requestAnimationFrame(step)
            }
            this.previewAnimation = animation
            frame = requestAnimationFrame(step)
        })
    }
}
