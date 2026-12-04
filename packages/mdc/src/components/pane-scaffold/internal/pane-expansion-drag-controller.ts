/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import {
    PaneExpansionAnchorType,
    PaneScaffoldPattern,
    PaneScaffoldRole,
    type IMDCPaneScaffold,
    type IPaneExpansionAnchor,
    type IPaneExpansionFlingInput,
    type IPaneScaffoldLevitationResize,
    type PaneScaffoldSavedExpansion,
} from '../pane-scaffold.interface'
import {
    expandWithDecayAndSpring,
    resolveCustomFlingTrajectory,
    resolveExpansionSpring,
    springDisplacementAt,
} from './pane-expansion-motion'
import { resolveFlingDecay, type PaneFlingDecay } from './pane-fling-decay'
import { nextLevitationSize, resolveLevitationResize, type LevitationSize } from './pane-levitation'
import type { PaneRange } from './pane-partitions'
import {
    PendingExpansionKeyPrefix,
    SharedExpansionKeyPrefix,
    clampExpansionWidth,
    expansionWidth,
    findExpansionReleaseAnchor,
    paneExpansionLayoutKey,
    preferredWeights,
    resizeAdjacent,
    resolveDirective,
    resolveExpansionAnchors,
    resolveWidths,
    validateExpansion,
    type PaneLayout,
} from './pane-state'

interface SplitterSample {
    offset: number
    time: number
}

interface SplitterDrag {
    handle: HTMLElement
    pointerId: number
    index: number
    lastX: number
    offset: number
    direction: number
    widths: readonly number[]
    layout: string
    moved: boolean
    resized: boolean
    samples: SplitterSample[]
}

export type FloatingResize = ReturnType<ReturnType<typeof resolveLevitationResize>> & { key: string }

interface FloatingDrag {
    resize: FloatingResize
    handle: HTMLElement
    pointerId: number
    start: number
    direction: number
    previous?: LevitationSize
    moved: boolean
}

const VelocitySampleWindow = 100
const VelocityPause = 40
const FloatingSizeSpring = { dampingRatio: 1, stiffness: 1500 }

/** Host contract for {@link PaneExpansionDragController}. */
export interface IPaneExpansionDragHost extends ReactiveControllerHost, HTMLElement {
    readonly pattern: PaneScaffoldPattern
    readonly synchronisedPattern: PaneScaffoldPattern
    readonly expansionAnchors: readonly IPaneExpansionAnchor[]
    readonly expansionStateKey?: string | null
    readonly initialExpansionAnchor?: string | null
    readonly expansionSpring: IMDCPaneScaffold['expansionSpring']
    readonly expansionFling?: IMDCPaneScaffold['expansionFling']
    readonly consumeDragDelta?: IMDCPaneScaffold['consumeDragDelta']
    readonly animatePanes: boolean
    readonly visible: readonly PaneScaffoldRole[]
    readonly levitated?: PaneLayout['levitated']
    readonly partitions?: readonly PaneRange[]
    readonly blockPartitions?: readonly PaneRange[]
    readonly layoutUnavailable: boolean
    readonly layoutKey: string
    readonly width: number
    readonly reducedMotionMatches: boolean
    readonly effectiveDirective: ReturnType<ReturnType<typeof resolveDirective>>
    readonly direction: number
    readonly hasPreview: boolean
    paneRows(): PaneRange[]
    preferredPaneSize(role: PaneScaffoldRole): { width: number; height: number }
    clearPanePreview(): void
    cancelPreviewOnDrag(): void
}

/**
 * Manages two-pane expansion anchors, splitter pointer/keyboard dragging,
 * fling decay, and floating pane resize dragging and spring motion.
 */
export class PaneExpansionDragController implements ReactiveController {
    private readonly host: IPaneExpansionDragHost
    public widths: number[] = []
    public proportions = new Map<string, number[]>()
    public paneExpansions = new Map<string, PaneScaffoldSavedExpansion>()
    public floatingSizes = new Map<string, LevitationSize>()

    private drag?: SplitterDrag
    private floatingDrag?: FloatingDrag
    private expansionMotion?: {
        play: () => Animation | undefined
        resolve: () => void
        animation?: Animation
    }
    private sharedFling?: { cancel: () => void; finish: () => void }
    private floatingSizeMotion?: { key: string; value: number; frame: number }

    public constructor(host: IPaneExpansionDragHost) {
        this.host = host
        host.addController(this)
    }

    public hostConnected(): void {}

    public hostDisconnected(): void {
        this.stopDrag()
        this.stopExpansionMotion()
        this.stopFloatingDrag()
        this.stopFloatingSizeMotion()
    }

    /** Whether a splitter drag or shared fling is currently active. */
    public get isResizing(): boolean {
        return Boolean(this.drag?.resized || this.sharedFling)
    }

    /** Current snapped expansion anchor ID, if any. */
    public get currentExpansionAnchor(): string | undefined {
        if (this.host.visible.length !== 2 || this.host.partitions) return undefined
        const expansion = this.expansionFor(this.expansionKey(this.host.visible))
        if (expansion && 'anchor' in expansion) return expansion.anchor
    }

    /** Available horizontal width excluding spacers between visible panes. */
    public get availablePaneWidth(): number {
        return this.host.width - Math.max(0, this.host.visible.length - 1) * this.host.effectiveDirective.spacer
    }

    /** Minimum allowed pane width for the current visible pane count. */
    public get minimumPaneWidth(): number {
        return Math.min(this.host.effectiveDirective.minimumWidth, this.availablePaneWidth / Math.max(1, this.host.visible.length))
    }

    /** Whether pane expansion has not been explicitly set or dragged yet. */
    public isPaneExpansionUnspecified(): boolean {
        const key = this.expansionRequestKey()
        if (this.host.visible.length !== 2) return !this.paneExpansions.has(key) && !this.proportions.has(key)
        return !this.expansionFor(key) && !this.proportions.has(key) && !this.drag?.resized && !this.sharedFling
    }

    /** Whether the pane at `index` is collapsed to zero width. */
    public isCollapsed(index: number): boolean {
        return !this.host.partitions && this.host.visible.length > 1 && this.widths[index] === 0
    }

    /** Stops all active drags and motions on reduced-motion preference change. */
    public handleReducedMotion(): void {
        this.stopFloatingSizeMotion()
        if (this.sharedFling) this.sharedFling.finish()
        else this.stopExpansionMotion()
    }

    /** Stops all active drags, floating size motion, and expansion motion. */
    public stopAll(): void {
        this.stopDrag()
        this.stopFloatingDrag()
        this.stopFloatingSizeMotion()
        this.stopExpansionMotion()
    }

    /** Synchronizes pending expansion state and recalculates widths during `willUpdate`. */
    public updateWidthsForVisible(visible: readonly PaneScaffoldRole[]): void {
        if (this.isResizing) return
        if (visible.length === 2 && !this.host.partitions && !this.host.layoutUnavailable) {
            const key = this.expansionKey(visible)
            if (this.host.expansionStateKey == null) {
                const pendingKey = PendingExpansionKeyPrefix + this.host.pattern
                const pending = this.paneExpansions.get(pendingKey)
                if (pending) {
                    this.paneExpansions.delete(pendingKey)
                    this.proportions.delete(key)
                    this.paneExpansions.set(key, pending)
                }
            }
            const expansion = this.expansionFor(key)
            if (expansion) this.paneExpansions.set(key, expansion)
            else this.paneExpansions.delete(key)
        }
        this.widths = this.widthsFor(visible)
    }

    /** Starts any pending expansion WAAPI animation after render. */
    public playPendingExpansionMotion(): void {
        const motion = this.expansionMotion
        if (!motion || motion.animation) return
        const animation = motion.play()
        if (animation) {
            motion.animation = animation
            const finish = () => {
                if (this.expansionMotion !== motion) return
                this.expansionMotion = undefined
                motion.resolve()
            }
            void animation.finished.then(finish, finish)
        } else {
            this.stopExpansionMotion()
        }
    }

    /** Programmatically drags the floating pane by `delta` pixels. */
    public dragFloatingPaneBy(delta: number): void {
        if (!Number.isFinite(delta)) throw new Error('Floating pane drag delta must be finite')
        const levitated = this.host.levitated
        const config = levitated?.strategy.resize
        if (!delta || !levitated || !config || this.host.blockPartitions?.length === 0) return
        const resize = this.getFloatingResize(levitated.pane, config)
        if (resize.min === resize.max) return
        this.stopFloatingDrag()
        this.setFloatingSize(resize, resize.value + delta * this.floatingDirection(resize))
    }

    /** Programmatically drags the two-pane splitter by `delta` pixels. */
    public dragPaneExpansionBy(delta: number): void {
        if (!Number.isFinite(delta)) throw new Error('Pane expansion drag delta must be finite')
        this.requireAdjustablePaneExpansion()
        if (delta === 0) return
        const remaining = this.remainingDragDelta(delta)
        if (remaining === 0) return
        const grid = this.host.shadowRoot!.querySelector<HTMLElement>('.grid')!
        const widths = this.dragStartWidths(grid)
        const [first, second] = widths
        if ((first === 0 && remaining < 0) || (second === 0 && remaining > 0)) return
        this.stopDrag()
        this.applyWidths(resizeAdjacent(0, first + remaining, this.minimumPaneWidth)(widths))
    }

    /** Settles two-pane expansion to the nearest release anchor with `velocity`. */
    public settlePaneExpansion(velocity = 0): void {
        if (!Number.isFinite(velocity)) throw new Error('Pane expansion release velocity must be finite')
        this.requireAdjustablePaneExpansion()
        this.stopDrag()
        this.settleExpansion(this.widths[0], velocity)
    }

    /** Snaps/animates to a named expansion anchor. */
    public snapToExpansionAnchor(id: string): void {
        void this.animateToExpansionAnchor(id)
    }

    /** Animates to a named expansion anchor with `initialVelocity`. */
    public animateToExpansionAnchor(id: string, initialVelocity = 0): Promise<void> {
        const anchor = this.getExpansionAnchors().find(candidate => candidate.id === id)
        if (!anchor) throw new Error(`Unknown pane expansion anchor: ${id}`)
        return this.animateExpansion(anchor, initialVelocity)
    }

    /** Sets the first pane width in pixels. */
    public setFirstPaneWidth(width: number): void {
        this.setPaneExpansion({ type: PaneExpansionAnchorType.OffsetFromStart, value: width })
    }

    /** Sets the first pane proportion (`0..1`). */
    public setFirstPaneProportion(proportion: number): void {
        this.setPaneExpansion({ type: PaneExpansionAnchorType.Proportion, value: proportion })
    }

    /** Clears saved pane expansion and proportions for the current layout. */
    public clearPaneExpansion(): void {
        this.stopDrag()
        this.host.clearPanePreview()
        this.stopExpansionMotion()
        const key = this.expansionRequestKey()
        this.paneExpansions.delete(key)
        this.proportions.delete(key)
        if (this.host.visible.length === 3 && this.host.expansionStateKey == null) {
            this.proportions.delete(this.expansionKey(this.host.visible))
        }
        this.host.requestUpdate()
    }

    /** Computes track widths for `visible` panes under `directive`. */
    public widthsFor(
        visible: readonly PaneScaffoldRole[],
        { spacer, preferred, minimumWidth, preferredWidths } = this.host.effectiveDirective,
    ): number[] {
        const width = Math.max(0, this.host.width - Math.max(0, visible.length - 1) * spacer)
        const minimum = Math.min(minimumWidth, width / Math.max(1, visible.length))
        const key = this.expansionKey(visible)
        const draggedProportions = this.proportions.get(key)
        const weights = draggedProportions ?? preferredWeights(this.host.pattern, width, preferred, preferredWidths)(visible)
        const widths = resolveWidths(width, minimum)(weights)
        const anchors = resolveExpansionAnchors(width, minimum)(this.host.expansionAnchors)
        const expansion = this.expansionFor(key)
        if (visible.length !== 2 || !expansion || this.host.partitions || draggedProportions) return widths
        const position = 'anchor' in expansion
            ? anchors.find(anchor => anchor.id === expansion.anchor)?.width
            : expansionWidth(width)(expansion.type, expansion.value)
        if (position === undefined) return widths
        const first = clampExpansionWidth(width, minimum)(position)
        return [first, width - first]
    }

    /** Formats grid column tracks for two-pane expansion, collapsing spacer when a pane is 0px. */
    public expansionTracks(widths: readonly number[]): number[] {
        if (widths[0] === 0) return [0, 0, this.host.width]
        if (widths[1] === 0) return [this.host.width, 0, 0]
        return [widths[0], this.host.effectiveDirective.spacer, widths[1]]
    }

    /** Resolves expansion anchors for the current available pane width. */
    public getExpansionAnchors() {
        return resolveExpansionAnchors(this.availablePaneWidth, this.minimumPaneWidth)(this.host.expansionAnchors)
    }

    /** Resolves floating resize bounds and current value for `role`. */
    public getFloatingResize(
        role: PaneScaffoldRole,
        config: IPaneScaffoldLevitationResize,
        size = this.host.preferredPaneSize(role),
    ): FloatingResize {
        const key = `${this.host.pattern}:${role}:${config.dockedEdge}`
        const band = this.host.paneRows()[0]
        const resize = resolveLevitationResize(this.host.width, band ? band.end - band.start : 0, size.width, size.height)(
            config,
            this.floatingSizes.get(key) ?? { mode: 'partial' },
        )
        const motion = this.floatingSizeMotion
        return { ...resize, key, value: motion?.key === key ? motion.value : resize.value }
    }

    /** Returns serializable expansion, proportion, and floating size maps for `saveState`. */
    public snapshotState() {
        const floatingSizes = new Map(this.floatingSizes)
        const drag = this.floatingDrag
        if (drag?.moved) {
            if (drag.previous) floatingSizes.set(drag.resize.key, drag.previous)
            else floatingSizes.delete(drag.resize.key)
        }
        return {
            proportions: [...this.proportions].map(([key, value]) => [key, [...value]] as const),
            expansions: [...this.paneExpansions].map(([key, value]) => [
                key, 'anchor' in value && value.requested ? { ...value, requested: { ...value.requested } } : { ...value },
            ] as const),
            floatingSizes: [...floatingSizes].map(([key, value]) => [key, { ...value }] as const),
        }
    }

    /** Replaces expansion, proportion, and floating size maps during `restoreState`. */
    public restoreState(
        proportions: Map<string, number[]>,
        expansions: Map<string, PaneScaffoldSavedExpansion>,
        floatingSizes: Map<string, LevitationSize>,
    ): void {
        this.proportions = proportions
        this.paneExpansions = expansions
        this.floatingSizes = floatingSizes
    }

    /** Handles keyboard resizing on a splitter separator. */
    public resizeWithKey(index: number, event: KeyboardEvent): void {
        const width = this.widths[index]
        if ((event.key === 'Enter' || event.key === ' ') && this.cycleExpansionAnchor()) {
            event.preventDefault()
            return
        }
        if (this.host.visible.length === 2 && (event.key === 'Home' || event.key === 'End')) {
            const endpoint = event.key === 'Home' ? 0 : this.availablePaneWidth
            const anchor = this.getExpansionAnchors().find(item => item.width === endpoint)
            if (anchor) {
                event.preventDefault()
                this.snapToExpansionAnchor(anchor.id)
                return
            }
        }
        const positions: Readonly<Record<string, number>> = {
            ArrowLeft: width - 16 * this.host.direction,
            ArrowRight: width + 16 * this.host.direction,
            Home: this.minimumPaneWidth,
            End: width + this.widths[index + 1] - this.minimumPaneWidth,
        }
        if (!Object.hasOwn(positions, event.key)) return
        event.preventDefault()
        const position = positions[event.key]
        if ((this.isCollapsed(index) && position <= width) || (this.isCollapsed(index + 1) && position >= width)) return
        this.stopDrag()
        this.applyWidths(resizeAdjacent(index, position, this.minimumPaneWidth)(this.widths))
    }

    /** Activates splitter cycling on keyboard click (`detail === 0`). */
    public readonly activateSplitter = (event: MouseEvent): void => {
        if (event.detail === 0) this.cycleExpansionAnchor()
    }

    /** Begins pointer dragging on a splitter separator. */
    public startDrag(index: number, event: PointerEvent): void {
        if (this.drag || event.button !== 0 || !event.isPrimary) return
        if (this.host.hasPreview) this.host.cancelPreviewOnDrag()
        if (this.sharedFling) this.applyWidths(this.widths)
        const handle = event.currentTarget as HTMLElement
        handle.setPointerCapture(event.pointerId)
        const grid = handle.closest<HTMLElement>('.grid')!
        const widths = this.dragStartWidths(grid)
        this.drag = {
            handle, pointerId: event.pointerId, index, lastX: event.clientX, offset: widths[index],
            direction: this.host.direction, widths, layout: this.host.layoutKey, moved: false, resized: false,
            samples: [{ offset: widths[index], time: event.timeStamp }],
        }
    }

    /** Updates splitter drag position and velocity samples on pointer move. */
    public readonly moveDrag = (event: PointerEvent): void => {
        const drag = this.drag
        if (!drag || drag.pointerId !== event.pointerId || drag.layout !== this.host.layoutKey) return
        const delta = (event.clientX - drag.lastX) * drag.direction
        if (delta === 0) return
        const remaining = this.remainingDragDelta(delta)
        if (drag !== this.drag) return
        drag.lastX = event.clientX
        drag.offset += remaining
        drag.moved = true
        const latest = drag.samples.at(-1)!
        if (event.timeStamp >= latest.time) {
            drag.samples = drag.samples.filter(sample => event.timeStamp - sample.time <= VelocitySampleWindow)
            drag.samples.push({ offset: drag.offset, time: event.timeStamp })
        }
        if (remaining === 0) return
        drag.resized = true
        this.stopExpansionMotion()
        this.widths = resizeAdjacent(drag.index, drag.offset, this.minimumPaneWidth)(drag.widths)
        this.host.requestUpdate()
    }

    /** Completes or cancels splitter drag on pointer up/cancel/lostpointercapture. */
    public readonly endDrag = (event: PointerEvent): void => {
        const drag = this.drag
        if (!drag || event.pointerId !== drag.pointerId) return
        if (event.type === 'pointerup') this.moveDrag(event)
        if (drag !== this.drag) return
        this.stopDrag()
        if (!drag.moved) {
            if (event.type === 'pointerup') this.cycleExpansionAnchor()
            return
        }
        if (!drag.resized) return
        if (event.type !== 'pointerup') {
            this.host.requestUpdate()
            return
        }
        const first = drag.samples[0]
        const latest = drag.samples.at(-1)!
        const duration = latest.time - first.time
        const velocity = duration > 0 && event.timeStamp - latest.time <= VelocityPause
            ? (latest.offset - first.offset) / duration * 1000
            : 0
        this.settleExpansion(drag.offset, velocity)
    }

    /** Handles keyboard resizing on a floating pane handle. */
    public resizeFloatingWithKey(resize: FloatingResize, event: KeyboardEvent): void {
        const { key } = event
        const forward = resize.inline ? 'ArrowRight' : 'ArrowDown'
        const backward = resize.inline ? 'ArrowLeft' : 'ArrowUp'
        if (![forward, backward, 'Home', 'End', 'Enter', ' '].includes(key)) return
        event.preventDefault()
        if (key === forward || key === backward) {
            this.dragFloatingPaneBy(key === forward ? 16 : -16)
            return
        }
        this.stopFloatingDrag()
        if (key === 'Enter' || key === ' ') {
            this.cycleFloatingSize()
        } else {
            this.stopFloatingSizeMotion()
            this.floatingSizes.set(resize.key, { ...this.floatingSizes.get(resize.key), mode: key === 'Home' ? 'collapsed' : 'expanded' })
            this.host.requestUpdate()
        }
    }

    /** Begins pointer dragging on a floating pane handle. */
    public startFloatingDrag(resize: FloatingResize, event: PointerEvent): void {
        if (this.floatingDrag || event.button !== 0 || !event.isPrimary) return
        const handle = event.currentTarget as HTMLElement
        handle.setPointerCapture(event.pointerId)
        this.floatingDrag = {
            resize, handle, pointerId: event.pointerId, start: resize.inline ? event.clientX : event.clientY,
            direction: this.floatingDirection(resize), previous: this.floatingSizes.get(resize.key), moved: false,
        }
    }

    /** Updates floating pane size on pointer move. */
    public readonly moveFloatingDrag = (event: PointerEvent): void => {
        const drag = this.floatingDrag
        if (!drag || event.pointerId !== drag.pointerId) return
        const delta = (drag.resize.inline ? event.clientX : event.clientY) - drag.start
        if (!drag.moved && Math.abs(delta) < 3) return
        if (!drag.moved && this.floatingSizeMotion?.key === drag.resize.key) drag.resize.value = this.floatingSizeMotion.value
        drag.moved = true
        this.setFloatingSize(drag.resize, drag.resize.value + delta * drag.direction)
    }

    /** Completes or reverts floating pane drag on pointer up/cancel/lostpointercapture. */
    public readonly finishFloatingDrag = (event: PointerEvent): void => {
        const drag = this.floatingDrag
        if (!drag || event.pointerId !== drag.pointerId) return
        if (event.type === 'pointerup') this.moveFloatingDrag(event)
        this.stopFloatingDrag()
        if (event.type === 'pointerup') {
            if (!drag.moved) this.cycleFloatingSize()
        } else if (drag.moved) {
            if (drag.previous) this.floatingSizes.set(drag.resize.key, drag.previous)
            else this.floatingSizes.delete(drag.resize.key)
            this.host.requestUpdate()
        }
    }

    /** Cycles the floating pane size between partial, expanded, and collapsed. */
    public cycleFloatingSize(): void {
        const levitated = this.host.levitated
        const config = levitated?.strategy.resize
        if (!levitated || !config) return
        const { key, value: from } = this.getFloatingResize(levitated.pane, config)
        this.host.clearPanePreview()
        this.stopFloatingSizeMotion()
        this.floatingSizes.set(key, nextLevitationSize(this.floatingSizes.get(key) ?? { mode: 'partial' }))
        const { value: to } = this.getFloatingResize(levitated.pane, config)
        if (this.host.animatePanes && !this.host.reducedMotionMatches && Math.abs(from - to) > 0.5) {
            const displacement = springDisplacementAt(from - to, 0, FloatingSizeSpring)
            const motion = { key, value: from, frame: 0 }
            let start: number | undefined
            const step = (timestamp: number) => {
                if (this.floatingSizeMotion !== motion) return
                start ??= timestamp
                const distance = displacement((timestamp - start) / 1000)
                if (Math.abs(distance) <= 0.5) this.floatingSizeMotion = undefined
                else {
                    motion.value = to + distance
                    motion.frame = requestAnimationFrame(step)
                }
                this.host.requestUpdate()
            }
            this.floatingSizeMotion = motion
            motion.frame = requestAnimationFrame(step)
        }
        this.host.requestUpdate()
    }

    /** Stops an active splitter pointer drag. */
    public stopDrag(): void {
        const drag = this.drag
        this.drag = undefined
        if (drag?.handle.hasPointerCapture(drag.pointerId)) drag.handle.releasePointerCapture(drag.pointerId)
    }

    /** Stops an active floating handle pointer drag. */
    public stopFloatingDrag(): void {
        const drag = this.floatingDrag
        this.floatingDrag = undefined
        if (drag?.handle.hasPointerCapture(drag.pointerId)) drag.handle.releasePointerCapture(drag.pointerId)
    }

    /** Cancels any active floating size spring animation. */
    public stopFloatingSizeMotion(): void {
        const motion = this.floatingSizeMotion
        if (motion) cancelAnimationFrame(motion.frame)
        this.floatingSizeMotion = undefined
    }

    /** Cancels any active shared fling or WAAPI expansion animation. */
    public stopExpansionMotion(): void {
        this.sharedFling?.cancel()
        this.sharedFling = undefined
        const motion = this.expansionMotion
        if (!motion) return
        this.expansionMotion = undefined
        motion.animation?.cancel()
        motion.resolve()
    }

    private animateExpansion(anchor: { id: string; width: number }, initialVelocity: number, decay?: PaneFlingDecay): Promise<void> {
        if (!Number.isFinite(initialVelocity)) throw new Error('Pane expansion velocity must be finite')
        const spring = resolveExpansionSpring(this.host.expansionSpring)
        const grid = this.host.shadowRoot?.querySelector<HTMLElement>('.grid')
        if (!grid) throw new Error('Pane expansion requires a rendered layout')
        const from = this.renderedExpansionTracks(grid)
        const to = this.expansionTracks([anchor.width, this.availablePaneWidth - anchor.width])
        const shouldAnimate = !this.host.reducedMotionMatches && (decay?.duration || from.some((value, index) => value !== to[index]))
        const keyframes = shouldAnimate ? expandWithDecayAndSpring(initialVelocity, spring, decay)(from, to) : undefined
        this.setPaneExpansion({ anchor: anchor.id })
        return new Promise(resolve => {
            this.expansionMotion = {
                resolve,
                play: () => keyframes && !this.host.reducedMotionMatches
                    ? grid.animate(keyframes.frames, { duration: keyframes.duration }) : undefined,
            }
        })
    }

    private expansionKey(roles: readonly PaneScaffoldRole[]): string {
        return roles.length === 2 && this.host.expansionStateKey != null
            ? SharedExpansionKeyPrefix + this.host.expansionStateKey
            : paneExpansionLayoutKey(this.host.pattern)(roles)
    }

    private expansionRequestKey(): string {
        if (this.host.expansionStateKey != null) return SharedExpansionKeyPrefix + this.host.expansionStateKey
        return this.host.synchronisedPattern === this.host.pattern && this.host.visible.length === 2
            ? this.expansionKey(this.host.visible) : PendingExpansionKeyPrefix + this.host.pattern
    }

    private expansionFor(key: string): PaneScaffoldSavedExpansion | undefined {
        const stored = this.paneExpansions.get(key)
        if (stored && (!('anchor' in stored) || this.host.expansionAnchors.some(anchor => anchor.id === stored.anchor))) return stored
        const requested = stored && 'anchor' in stored ? stored.requested : undefined
        if (this.host.initialExpansionAnchor != null && !this.proportions.has(key)) {
            return requested ? { anchor: this.host.initialExpansionAnchor, requested } : { anchor: this.host.initialExpansionAnchor }
        }
        return requested
    }

    private floatingDirection(resize: FloatingResize): number {
        return (resize.dockedEdge.endsWith('-end') ? -1 : 1) * (resize.inline ? this.host.direction : 1)
    }

    private setFloatingSize(resize: FloatingResize, size: number): void {
        this.host.clearPanePreview()
        this.stopFloatingSizeMotion()
        const partial = Math.max(resize.min, Math.min(resize.max, size))
        const mode = partial === resize.min ? 'collapsed' : partial === resize.max ? 'expanded' : 'partial'
        this.floatingSizes.set(resize.key, { mode, partial })
        this.host.requestUpdate()
    }

    private settleExpansion(offset: number, velocity: number): void {
        const anchors = this.host.visible.length === 2 ? this.getExpansionAnchors() : []
        if (!anchors.length) {
            this.applyWidths(this.widths)
            return
        }
        const maxWidth = this.availablePaneWidth
        const position = Math.min(maxWidth, Math.max(0, offset))
        const min = anchors.some(anchor => anchor.width === 0) ? 0 : this.minimumPaneWidth
        const max = anchors.some(anchor => anchor.width === maxWidth) ? maxWidth : maxWidth - this.minimumPaneWidth
        const startPosition = this.widths[0]
        const release = { position, velocity, maxWidth, startPosition, minPosition: min, maxPosition: max }
        const custom = this.host.expansionFling?.(release)
        if (custom && ![custom.position, custom.velocity].every(Number.isFinite)) {
            throw new Error('Pane expansion fling requires finite position and velocity')
        }
        const decay = custom ? resolveCustomFlingTrajectory(release, custom)
            : Math.abs(position - startPosition) <= 0.5 ? resolveFlingDecay(startPosition, velocity, min, max) : undefined
        const fling = decay ?? custom ?? { position, velocity: 0 }
        if (this.host.consumeDragDelta && decay && decay.duration > 0 && !this.host.reducedMotionMatches) {
            this.shareFling(release, decay, custom === undefined)
            return
        }
        const anchor = findExpansionReleaseAnchor(Math.min(maxWidth, Math.max(0, fling.position)), fling.velocity)(anchors)!
        void this.animateExpansion(anchor, fling.velocity, decay)
    }

    private remainingDragDelta(delta: number): number {
        const remaining = this.host.consumeDragDelta ? this.host.consumeDragDelta(delta) : delta
        if (!Number.isFinite(remaining)) throw new Error('Pane drag remainder must be finite')
        return remaining
    }

    private shareFling(release: IPaneExpansionFlingInput, decay: PaneFlingDecay, stopWhenConsumed: boolean): void {
        let frame = 0
        let startTime: number | undefined
        let previousTime = 0
        let previousPosition = release.startPosition
        let velocity = release.velocity
        const motion = {
            cancel: () => cancelAnimationFrame(frame),
            finish: () => {
                if (this.sharedFling !== motion) return
                motion.cancel()
                this.sharedFling = undefined
                const anchor = findExpansionReleaseAnchor(this.widths[0], velocity)(this.getExpansionAnchors())
                if (anchor) void this.animateExpansion(anchor, velocity)
                else this.applyWidths(this.widths)
            },
        }
        const step = (timestamp: number): void => {
            if (this.sharedFling !== motion) return
            startTime ??= timestamp
            const elapsed = Math.min(decay.duration, timestamp - startTime)
            try {
                const position = elapsed === decay.duration ? decay.position : decay.positionAt(elapsed)
                const delta = position - previousPosition
                const remaining = delta === 0 ? 0 : this.remainingDragDelta(delta)
                if (this.sharedFling !== motion) return
                const current = this.widths[0]
                const next = Math.min(release.maxPosition, Math.max(release.minPosition, current + remaining))
                if (next !== current) {
                    this.widths = [next, release.maxWidth - next]
                    this.host.requestUpdate()
                }
                if (elapsed > previousTime) velocity = delta * 1000 / (elapsed - previousTime)
                previousTime = elapsed
                previousPosition = position
                if (elapsed === decay.duration) {
                    velocity = decay.velocity
                    motion.finish()
                } else if (stopWhenConsumed && Math.abs(delta - (next - current)) > 0.5) {
                    motion.finish()
                } else {
                    frame = requestAnimationFrame(step)
                }
            } catch (error) {
                if (this.sharedFling === motion) {
                    this.stopExpansionMotion()
                    this.host.requestUpdate()
                }
                throw error
            }
        }
        this.sharedFling = motion
        frame = requestAnimationFrame(step)
    }

    private applyWidths(widths: number[]): void {
        this.widths = widths
        this.host.clearPanePreview()
        this.stopExpansionMotion()
        const key = this.expansionKey(this.host.visible)
        const expansion = this.paneExpansions.get(key)
        if (expansion && 'anchor' in expansion) {
            if (expansion.requested) this.paneExpansions.set(key, expansion.requested)
            else this.paneExpansions.delete(key)
        }
        this.proportions.set(key, widths.map(width => width / this.availablePaneWidth))
        this.host.requestUpdate()
    }

    private cycleExpansionAnchor(): boolean {
        if (this.host.visible.length !== 2) return false
        const anchors = this.getExpansionAnchors()
        const next = anchors.find(anchor => anchor.width > this.widths[0] + 0.5) ?? anchors[0]
        if (!next) return false
        this.snapToExpansionAnchor(next.id)
        return true
    }

    private setPaneExpansion(expansion: PaneScaffoldSavedExpansion): void {
        if ('type' in expansion) validateExpansion(expansion.type, expansion.value)
        else this.requireAdjustablePaneExpansion()
        this.stopDrag()
        this.host.clearPanePreview()
        this.stopExpansionMotion()
        const key = this.expansionRequestKey()
        this.proportions.delete(key)
        const previous = this.paneExpansions.get(key)
        const requested = previous && ('anchor' in previous ? previous.requested : previous)
        this.paneExpansions.set(key, 'anchor' in expansion && requested ? { ...expansion, requested } : expansion)
        this.host.requestUpdate()
    }

    private requireAdjustablePaneExpansion(): void {
        if (this.host.visible.length !== 2 || this.host.partitions || this.host.layoutUnavailable) {
            throw new Error('Pane expansion requires an adjustable two-pane layout')
        }
    }

    private renderedExpansionTracks(grid: HTMLElement): number[] {
        if (this.expansionMotion?.animation) {
            const parsed = getComputedStyle(grid).gridTemplateColumns.split(' ').map(track => Number.parseFloat(track))
            if (parsed.length >= 3 && parsed.every(Number.isFinite)) return parsed
        }
        return this.expansionTracks(this.widths)
    }

    private dragStartWidths(grid: HTMLElement): number[] {
        if (!this.expansionMotion?.animation) return this.widths
        const first = Math.min(this.availablePaneWidth, this.renderedExpansionTracks(grid)[0])
        return [first, this.availablePaneWidth - first]
    }
}
