/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveControllerHost } from 'lit'
import {
    WatchedMotionController,
    type ContentExtractor,
    type WatchInput,
} from './internal'
import { isReducedMotion } from './presence-motion'

/**
 * Configuration options for {@link MeasuredDimensionController}.
 */
export interface MeasuredDimensionOptions<THost extends object = object> {
    /**
     * Returns the target element whose natural size is observed and animated.
     * May return `null` before the element has been rendered.
     */
    target: () => HTMLElement | null

    /**
     * The CSS dimension to animate.
     * @default 'width'
     */
    dimension?: 'width' | 'height'

    /**
     * Optional watch source(s) evaluated across updates. Accepts a getter
     * function (returning a value or tuple), a host property name, or a mixed
     * array of both.
     *
     * When provided, measurement and animation only run when a watched value
     * changes (or when {@link observeContent} is also `true` and `target`'s
     * content changes), avoiding unnecessary layout reads on unrelated updates.
     *
     * When omitted, measurement runs on host updates and content changes,
     * animating whenever the measured dimension changes by at least 1px.
     */
    watch?: WatchInput<THost>

    /**
     * When {@link watch} is provided, whether to also trigger measurement when
     * `target`'s rendered content changes.
     *
     * @default false when `watch` is provided
     */
    observeContent?: boolean

    /**
     * Optional custom content extractor used when {@link observeContent} is enabled.
     */
    readContent?: ContentExtractor

    /**
     * Optional attribute names to observe on the host subtree.
     */
    attributeFilter?: readonly string[]

    /**
     * Animation duration in milliseconds.
     * @default 300
     */
    duration?: number

    /**
     * CSS easing function for the animation.
     * @default 'cubic-bezier(0.2, 0, 0.2, 1)'
     */
    easing?: string
}

type ResolvedMeasuredDimensionOptions<THost extends object> = MeasuredDimensionOptions<THost> & {
    dimension: 'width' | 'height'
    duration: number
    easing: string
}

/**
 * A `ReactiveController` that animates a single CSS dimension (width or
 * height) of a target element whenever its natural measured size changes.
 *
 * ### Trigger sources
 * - **Light DOM mutations** (e.g. slotted text content changes, slot child
 *   additions / removals): detected via a `MutationObserver` on the host.
 *   Measurement is deferred to the next animation frame so that any concurrent
 *   Lit re-renders (e.g. `slotchange` → `hasIcon`) complete before we read
 *   the natural size.
 * - **Lit re-renders** (e.g. `size`, `hasIcon`, `hasLabel` class changes):
 *   detected via `hostUpdated()`. Skipped when a mutation rAF is already
 *   pending to avoid animating twice for the same visual change.
 * - **Optional `watch` / `observeContent`**: narrows measurement to specific
 *   reactive fields or target content changes.
 *
 * ### Animation
 * Uses the Web Animations API (`element.animate()`) instead of inline CSS
 * transitions, which allows mid-flight interruption without jank: when a new
 * change arrives while an animation is running, the controller reads the
 * current compositor position via `getBoundingClientRect()`, cancels the
 * old animation (so the natural size becomes reliable again), then starts a
 * new animation from that visual position to the new natural size.
 *
 * @example
 * ```ts
 * private readonly sizeController = new MeasuredDimensionController(this, {
 *     target: () => this.labelElement,
 *     dimension: 'width',
 *     duration: 250,
 * })
 * ```
 */
export class MeasuredDimensionController<
    THost extends ReactiveControllerHost & Element = ReactiveControllerHost & Element,
> extends WatchedMotionController<THost, ResolvedMeasuredDimensionOptions<THost>> {
    private element: HTMLElement | null = null
    private naturalSize = 0
    private restoreTextOverflow: (() => void) | null = null

    public constructor(
        host: THost,
        options: MeasuredDimensionOptions<THost>,
    ) {
        super(host, {
            dimension: 'width',
            duration: 300,
            easing: 'cubic-bezier(0.2, 0, 0.2, 1)',
            ...options,
        })
    }

    protected override onConnected(): void {
        const fonts = this.host.ownerDocument.fonts
        if (fonts && fonts.status !== 'loaded') {
            void fonts.ready.then(() => {
                if (this.content && this.element && !this.motion.active) {
                    this.naturalSize = this.readNaturalSize(this.element)
                }
            })
        }
    }

    protected override onDisconnected(): void {
        this.element = null
    }

    protected override onContentMutation(): void {
        if (this.element) this.syncTarget(false)
    }

    protected override onHostUpdated(pending: boolean): void {
        this.syncTarget(pending)
    }

    protected override clearMotion(): void {
        super.clearMotion()
        this.restoreTextOverflow?.()
        this.restoreTextOverflow = null
    }

    private syncTarget(defer: boolean): void {
        const target = this.options.target()
        if (target !== this.element) {
            this.clearMotion()
            this.element = target
            if (target) {
                this.naturalSize = this.readNaturalSize(target)
                this.captureSnapshot(target)
            } else {
                this.resetSnapshot()
            }
            return
        }
        if (target && !defer && this.shouldMeasure(target)) {
            this.measure(target)
        }
    }

    private shouldMeasure(target: HTMLElement): boolean {
        const hasFilter = this.options.watch !== undefined || this.options.observeContent !== undefined
        if (!hasFilter) return true
        return this.hasSnapshotChanged(target)
    }

    private measure(target: HTMLElement): void {
        if (isReducedMotion(target)) {
            this.clearMotion()
            this.naturalSize = this.readNaturalSize(target)
            return
        }

        const { dimension, duration, easing } = this.options
        let fromSize = this.naturalSize
        if (this.motion.active) {
            fromSize = target.getBoundingClientRect()[dimension]
            this.clearMotion()
        }

        const toSize = this.readNaturalSize(target)
        this.naturalSize = toSize
        if (Math.abs(fromSize - toSize) < 1) return

        const keyframes: Keyframe[] = [
            { [dimension]: `${fromSize}px`, offset: 0 },
            { [dimension]: `${fromSize}px`, offset: 0.15 },
            { [dimension]: `${toSize}px`, offset: 1 },
        ]
        const animationOptions: KeyframeAnimationOptions = { duration, easing, fill: 'none' }

        if (dimension === 'width') {
            const prevTextOverflow = target.style.textOverflow
            target.style.textOverflow = 'clip'
            const restore = () => {
                if (this.restoreTextOverflow === restore) {
                    target.style.textOverflow = prevTextOverflow
                    this.restoreTextOverflow = null
                }
            }
            this.restoreTextOverflow = restore
            const animation = this.motion.play(target, keyframes, animationOptions)
            void animation.finished.then(restore, restore)
            return
        }

        this.motion.play(target, keyframes, animationOptions)
    }

    private readNaturalSize(target: HTMLElement): number {
        return target.getBoundingClientRect()[this.options.dimension]
    }
}
