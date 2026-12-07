/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, LitElement, type TemplateResult } from 'lit'
import { property, query, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import {
    createSpringKeyframes,
    isReducedMotion,
    MotionRole,
    MotionSpeed,
    resolveElementMotionScheme,
    resolveMotionSpring,
    type MotionScheme,
} from '../../../utils/motion'
import {
    clampProgress,
    computeVelocity,
    SheetDragTracker,
    type ISheetDragEndContext,
    type ISheetDragMoveContext,
} from '../../../utils/sheet/sheet-drag-tracker'
import {
    SwipeToDismissValue,
    type IMDCSwipeToDismiss,
    type ISwipeToDismissEventDetail,
    type ISwipeToDismissProgressDetail,
    type ISwipeToDismissStartDetail,
    type SwipeToDismissDirection,
} from '../swipe-to-dismiss.interface'
import { SwipeToDismissStyles } from '../swipe-to-dismiss.style'
import {
    clampSwipeOffset,
    resolveExitOffset,
    resolveLogicalDirection,
    shouldCommitSwipe,
} from './swipe-geometry'

const DefaultTrueBooleanConverter = {
    fromAttribute(value: string | null): boolean {
        if (value === null) return true
        return value !== 'false'
    },
    toAttribute(value: boolean): string | null {
        return value ? null : 'false'
    },
}

const ignoreAbortError = (error: unknown): void => {
    if ((error as DOMException | null)?.name !== 'AbortError') {
        throw error
    }
}

export abstract class BaseSwipeToDismiss extends LitElement implements IMDCSwipeToDismiss {
    static override styles = [...SwipeToDismissStyles]

    @property({ type: String, reflect: true })
    public value: SwipeToDismissValue = SwipeToDismissValue.Settled

    @property({ attribute: 'enable-start-to-end', converter: DefaultTrueBooleanConverter })
    public enableStartToEnd: boolean = true

    @property({ attribute: 'enable-end-to-start', converter: DefaultTrueBooleanConverter })
    public enableEndToStart: boolean = true

    @property({ type: Number, attribute: 'dismiss-threshold' })
    public dismissThreshold: number = 0.4

    @property({ type: Number, attribute: 'velocity-threshold' })
    public velocityThreshold: number = 0.5

    @property({ attribute: 'collapse-on-dismiss', converter: DefaultTrueBooleanConverter })
    public collapseOnDismiss: boolean = true

    @property({ type: Boolean, reflect: true })
    public disabled: boolean = false

    @property({ type: Boolean, reflect: true })
    public quick: boolean = false

    @property({ type: String, attribute: 'motion-scheme' })
    public motionScheme?: MotionScheme

    @state()
    protected isDragging: boolean = false

    @state()
    protected activeDirection: SwipeToDismissDirection | null = null

    @state()
    protected thresholdReached: boolean = false

    @query('.container')
    protected readonly containerElement!: HTMLElement | null

    @query('.foreground')
    protected readonly foregroundElement!: HTMLElement | null

    private readonly dragTracker: SheetDragTracker
    private activeAnimations: Animation[] = []
    private animationGeneration = 0
    private currentOffset = 0
    private dragWidth = 0
    private lastMoveTime = 0
    private lastOffset = 0
    private pointerDownX = 0
    private velocityPxPerMs = 0
    private isCollapsed = false
    private isDismissing = false
    private escapeAbortController: AbortController | null = null

    public constructor() {
        super()
        this.dragTracker = new SheetDragTracker({
            axis: 'x',
            captureTarget: () => this.foregroundElement,
            onEngage: (event) => this.handleDragEngage(event),
            onMove: (context) => this.handleDragMove(context),
            onEnd: (context) => this.handleDragEnd(context),
            onCancel: () => this.handleDragCancel(),
        })
    }

    public override disconnectedCallback(): void {
        super.disconnectedCallback()
        this.detachEscapeListener()
        this.dragTracker.reset()
        this.cancelActiveAnimations()
    }

    public async dismiss(direction: SwipeToDismissDirection): Promise<boolean> {
        // Fail-fast validation of direction even if already dismissed.
        resolveExitOffset(this.isRtl(), 1)(direction)

        if (this.value !== SwipeToDismissValue.Settled || this.isDismissing) {
            return false
        }

        this.detachEscapeListener()
        this.dragTracker.reset()
        this.isDragging = false
        this.activeDirection = direction
        this.thresholdReached = true
        return this.commitDismiss(direction, 0)
    }

    public async reset(): Promise<void> {
        const generation = ++this.animationGeneration
        this.detachEscapeListener()
        this.dragTracker.reset()
        this.cancelActiveAnimations()
        this.isDragging = false
        this.isDismissing = false

        const wasCollapsed = this.isCollapsed
        this.isCollapsed = false
        if (wasCollapsed) {
            await this.expandHeight(generation)
            if (generation !== this.animationGeneration) return
        } else {
            this.style.removeProperty('height')
            this.style.removeProperty('min-height')
        }

        this.value = SwipeToDismissValue.Settled

        if (this.currentOffset !== 0) {
            await this.animateOffsetTo(0, 0, generation)
            if (generation !== this.animationGeneration) return
        }

        this.applyOffset(0, 0)
        this.activeDirection = null
        this.thresholdReached = false

        this.dispatchEvent(
            new CustomEvent<Record<string, never>>('swipe-reset', {
                detail: {},
                bubbles: true,
                composed: true,
            }),
        )
    }

    protected getRenderClasses(): Record<string, boolean> {
        return {
            'container': true,
            'dragging': this.isDragging,
            'threshold-reached': this.thresholdReached,
            'disabled': this.disabled,
        }
    }

    protected override render(): TemplateResult {
        const isStartActive = this.activeDirection === SwipeToDismissValue.StartToEnd
        const isEndActive = this.activeDirection === SwipeToDismissValue.EndToStart

        return html`
            <div
                class=${classMap(this.getRenderClasses())}
                part="container"
                data-direction=${this.activeDirection ?? ''}
            >
                <div
                    class=${classMap({
                        'background': true,
                        'start-background': true,
                        'active': isStartActive,
                        'threshold-reached': isStartActive && this.thresholdReached,
                    })}
                    part="background start-background"
                    ?hidden=${!isStartActive}
                >
                    <slot name="start-background"></slot>
                </div>
                <div
                    class=${classMap({
                        'background': true,
                        'end-background': true,
                        'active': isEndActive,
                        'threshold-reached': isEndActive && this.thresholdReached,
                    })}
                    part="background end-background"
                    ?hidden=${!isEndActive}
                >
                    <slot name="end-background"></slot>
                </div>
                <div
                    class="foreground"
                    part="foreground"
                    @pointerdown=${this.handlePointerDown}
                >
                    <slot></slot>
                </div>
            </div>
        `
    }

    private isRtl(): boolean {
        if (this.dir === 'rtl') return true
        if (this.dir === 'ltr') return false
        if (typeof getComputedStyle === 'function') {
            return getComputedStyle(this).direction === 'rtl'
        }
        return false
    }

    private measureWidth(): number {
        const rectWidth = this.containerElement?.getBoundingClientRect().width ?? 0
        if (rectWidth > 0) return rectWidth
        const hostWidth = this.getBoundingClientRect().width
        if (hostWidth > 0) return hostWidth
        return this.offsetWidth
    }

    private measureHeight(): number {
        const hostHeight = this.getBoundingClientRect().height
        if (hostHeight > 0) return hostHeight
        return this.offsetHeight
    }

    private applyOffset(offset: number, progress: number): void {
        this.currentOffset = offset
        this.style.setProperty('--_swipe-offset', `${offset}px`)
        this.style.setProperty('--_swipe-progress', String(progress))
    }

    private handlePointerDown(event: PointerEvent): void {
        if (this.disabled || this.isDismissing || this.value !== SwipeToDismissValue.Settled) return
        if (event.button !== 0) return
        this.pointerDownX = event.clientX
        this.dragTracker.start(event)
    }

    private handleDragEngage(event: PointerEvent): void {
        this.animationGeneration++
        this.cancelActiveAnimations()
        this.isDragging = true
        this.dragWidth = this.measureWidth()
        this.lastMoveTime = performance.now()
        this.lastOffset = this.currentOffset
        this.velocityPxPerMs = 0
        this.attachEscapeListener()

        const isRtl = this.isRtl()
        const rawDeltaX = event.clientX - this.pointerDownX
        const width = this.dragWidth > 0 ? this.dragWidth : Math.abs(rawDeltaX)
        const clampedInitial = clampSwipeOffset({
            enableStartToEnd: this.enableStartToEnd,
            enableEndToStart: this.enableEndToStart,
            isRtl,
            maxOffset: width,
        })(rawDeltaX)
        const initialDirection = resolveLogicalDirection(isRtl)(clampedInitial)
        this.activeDirection = initialDirection

        this.dispatchEvent(
            new CustomEvent<ISwipeToDismissStartDetail>('swipe-start', {
                detail: { direction: initialDirection },
                bubbles: true,
                composed: true,
            }),
        )
    }

    private handleDragMove(context: ISheetDragMoveContext): void {
        const isRtl = this.isRtl()
        const width = this.dragWidth > 0 ? this.dragWidth : this.measureWidth()
        const maxOffset = width > 0 ? width : Math.abs(context.deltaX)

        const offset = clampSwipeOffset({
            enableStartToEnd: this.enableStartToEnd,
            enableEndToStart: this.enableEndToStart,
            isRtl,
            maxOffset,
        })(context.deltaX)

        const now = performance.now()
        this.velocityPxPerMs = computeVelocity(
            this.lastMoveTime,
            this.lastOffset,
            now,
            offset,
            this.velocityPxPerMs,
        )
        this.lastMoveTime = now
        this.lastOffset = offset

        const direction = resolveLogicalDirection(isRtl)(offset)
        const progress = width > 0 ? clampProgress(width)(Math.abs(offset)) : 0
        const thresholdReached = progress >= this.dismissThreshold

        this.activeDirection = direction
        this.thresholdReached = thresholdReached
        this.applyOffset(offset, progress)

        this.dispatchEvent(
            new CustomEvent<ISwipeToDismissProgressDetail>('swipe-progress', {
                detail: { direction, offset, progress, thresholdReached },
                bubbles: true,
                composed: true,
            }),
        )
    }

    private handleDragEnd(context: ISheetDragEndContext): void {
        this.detachEscapeListener()
        this.isDragging = false

        const direction = this.activeDirection
        const width = this.dragWidth > 0 ? this.dragWidth : this.measureWidth()

        if (
            context.canceled ||
            !direction ||
            !shouldCommitSwipe({
                width,
                dismissThreshold: this.dismissThreshold,
                velocityThreshold: this.velocityThreshold,
            })(this.currentOffset, this.velocityPxPerMs)
        ) {
            const generation = ++this.animationGeneration
            void this.springBackToSettled(this.velocityPxPerMs, generation)
            return
        }

        void this.commitDismiss(direction, this.velocityPxPerMs)
    }

    private handleDragCancel(): void {
        this.detachEscapeListener()
        this.isDragging = false
        const generation = ++this.animationGeneration
        void this.springBackToSettled(0, generation)
    }

    private attachEscapeListener(): void {
        this.detachEscapeListener()
        const controller = new AbortController()
        this.escapeAbortController = controller
        window.addEventListener(
            'keydown',
            (event: KeyboardEvent) => {
                if (event.key === 'Escape' && this.dragTracker.isEngaged) {
                    event.preventDefault()
                    this.dragTracker.cancel()
                }
            },
            { signal: controller.signal },
        )
    }

    private detachEscapeListener(): void {
        this.escapeAbortController?.abort()
        this.escapeAbortController = null
    }

    private async commitDismiss(
        direction: SwipeToDismissDirection,
        velocityPxPerMs: number,
    ): Promise<boolean> {
        if (this.isDismissing) {
            return false
        }
        this.isDismissing = true
        const generation = ++this.animationGeneration

        try {
            const detail: ISwipeToDismissEventDetail = { direction, value: direction }
            const dismissEvent = new CustomEvent<ISwipeToDismissEventDetail>('swipe-dismiss', {
                detail,
                bubbles: true,
                composed: true,
                cancelable: true,
            })
            this.dispatchEvent(dismissEvent)

            if (dismissEvent.defaultPrevented) {
                this.isDismissing = false
                await this.springBackToSettled(0, generation)
                return false
            }

            const width = this.dragWidth > 0 ? this.dragWidth : this.measureWidth()
            const exitOffset = resolveExitOffset(this.isRtl(), width)(direction)

            await this.animateOffsetTo(exitOffset, velocityPxPerMs, generation)
            if (generation !== this.animationGeneration) return false

            this.value = direction

            if (this.collapseOnDismiss) {
                this.isCollapsed = true
                await this.collapseHeight(generation)
                if (generation !== this.animationGeneration) return false
            }

            this.dispatchEvent(
                new CustomEvent<ISwipeToDismissEventDetail>('swipe-dismissed', {
                    detail,
                    bubbles: true,
                    composed: true,
                }),
            )
            return true
        } finally {
            if (generation === this.animationGeneration) {
                this.isDismissing = false
            }
        }
    }

    private async springBackToSettled(velocityPxPerMs: number, generation: number): Promise<void> {
        await this.animateOffsetTo(0, velocityPxPerMs, generation)
        if (generation !== this.animationGeneration) return
        this.applyOffset(0, 0)
        this.activeDirection = null
        this.thresholdReached = false
    }

    private async animateOffsetTo(
        targetOffset: number,
        velocityPxPerMs: number,
        generation: number,
    ): Promise<void> {
        const el = this.foregroundElement
        const from = this.currentOffset
        const width = this.dragWidth > 0 ? this.dragWidth : this.measureWidth()
        const targetProgress = width > 0 ? clampProgress(width)(Math.abs(targetOffset)) : 0

        if (
            !el ||
            from === targetOffset ||
            this.quick ||
            isReducedMotion(this) ||
            typeof el.animate !== 'function'
        ) {
            this.applyOffset(targetOffset, targetProgress)
            return
        }

        const scheme = resolveElementMotionScheme(this, this.motionScheme)
        const spring = resolveMotionSpring(scheme)(MotionRole.Spatial)(MotionSpeed.Fast)
        const { duration, frames } = createSpringKeyframes({
            ...spring,
            initialVelocity: velocityPxPerMs * 1000,
        })((value) => ({ transform: `translate3d(${value}px, 0, 0)` }))(from, targetOffset)

        if (duration <= 0) {
            this.applyOffset(targetOffset, targetProgress)
            return
        }

        const animation = el.animate(frames, {
            duration,
            easing: 'linear',
            fill: 'forwards',
        })
        this.trackAnimation(animation)

        try {
            await animation.finished.catch(ignoreAbortError)
        } finally {
            this.untrackAnimation(animation)
            if (generation === this.animationGeneration) {
                this.applyOffset(targetOffset, targetProgress)
            }
            animation.cancel()
        }
    }

    private async collapseHeight(generation: number): Promise<void> {
        const measuredHeight = this.measureHeight()

        if (
            measuredHeight <= 0 ||
            this.quick ||
            isReducedMotion(this) ||
            typeof this.animate !== 'function'
        ) {
            this.style.height = '0px'
            this.style.minHeight = '0px'
            return
        }

        const scheme = resolveElementMotionScheme(this, this.motionScheme)
        const spring = resolveMotionSpring(scheme)(MotionRole.Spatial)(MotionSpeed.Fast)
        const { duration, frames } = createSpringKeyframes(spring)((value) => {
            const clamped = Math.max(0, value)
            return { height: `${clamped}px`, minHeight: `${clamped}px` }
        })(measuredHeight, 0)

        if (duration <= 0) {
            this.style.height = '0px'
            this.style.minHeight = '0px'
            return
        }

        const animation = this.animate(frames, {
            duration,
            easing: 'linear',
            fill: 'forwards',
        })
        this.trackAnimation(animation)

        try {
            await animation.finished.catch(ignoreAbortError)
        } finally {
            this.untrackAnimation(animation)
            if (generation === this.animationGeneration) {
                this.style.height = '0px'
                this.style.minHeight = '0px'
            }
            animation.cancel()
        }
    }

    private async expandHeight(generation: number): Promise<void> {
        this.style.removeProperty('height')
        this.style.removeProperty('min-height')
        const targetHeight = this.measureHeight()

        if (
            targetHeight <= 0 ||
            this.quick ||
            isReducedMotion(this) ||
            typeof this.animate !== 'function'
        ) {
            return
        }

        const scheme = resolveElementMotionScheme(this, this.motionScheme)
        const spring = resolveMotionSpring(scheme)(MotionRole.Spatial)(MotionSpeed.Fast)
        const { duration, frames } = createSpringKeyframes(spring)((value) => {
            const clamped = Math.max(0, value)
            return { height: `${clamped}px`, minHeight: `${clamped}px` }
        })(0, targetHeight)

        if (duration <= 0) return

        const animation = this.animate(frames, {
            duration,
            easing: 'linear',
            fill: 'forwards',
        })
        this.trackAnimation(animation)

        try {
            await animation.finished.catch(ignoreAbortError)
        } finally {
            this.untrackAnimation(animation)
            if (generation === this.animationGeneration) {
                this.style.removeProperty('height')
                this.style.removeProperty('min-height')
            }
            animation.cancel()
        }
    }

    private trackAnimation(animation: Animation): void {
        this.activeAnimations.push(animation)
    }

    private untrackAnimation(animation: Animation): void {
        const idx = this.activeAnimations.indexOf(animation)
        if (idx !== -1) {
            this.activeAnimations.splice(idx, 1)
        }
    }

    private cancelActiveAnimations(): void {
        for (const anim of this.activeAnimations) {
            anim.cancel()
        }
        this.activeAnimations = []
    }
}
