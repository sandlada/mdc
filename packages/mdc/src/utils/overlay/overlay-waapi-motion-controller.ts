/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import {
    isReducedMotion as checkReducedMotion,
    MotionRole,
    MotionScheme,
    MotionSpeed,
    resolveElementMotionScheme,
    resolveMotionToken,
} from '../motion'
import { getPlacementSlideOffset } from './internal'
import { OverlayPlacements, type IOverlayAnimatorCollaborator } from './overlay-types'

const SlideDistancePx = 8

type Resolvable<T> = T | (() => T)

const resolveOption = <T>(value: Resolvable<T> | undefined, fallback: T): T => {
    if (value === undefined) {
        return fallback
    }
    return typeof value === 'function' ? (value as () => T)() : value
}

export interface IOverlayWaapiMotionControllerOptions {
    /** Returns the floating surface element to animate. */
    readonly getSurfaceElement: () => HTMLElement | null | undefined
    /** Preferred placement fallback when `surface.dataset.placement` is unset. */
    readonly getPlacement: () => OverlayPlacements
    /** Skips WAAPI animations when `true`. */
    readonly quick?: Resolvable<boolean>
    /** Optional MotionScheme override (`'expressive' | 'standard'`). */
    readonly motionScheme?: Resolvable<MotionScheme | undefined>
    /** Optional reduced-motion override. Defaults to `isReducedMotion(surface ?? host)`. */
    readonly isReducedMotion?: () => boolean
}

export class OverlayWaapiMotionController implements ReactiveController, IOverlayAnimatorCollaborator {
    private readonly host: ReactiveControllerHost & HTMLElement
    private readonly options: IOverlayWaapiMotionControllerOptions

    private activeAnimation: Animation | null = null

    public constructor(
        host: ReactiveControllerHost & HTMLElement,
        options: IOverlayWaapiMotionControllerOptions,
    ) {
        this.host = host
        this.options = options
        host.addController(this)
    }

    public hostDisconnected(): void {
        this.stop()
    }

    public shouldAnimate(): boolean {
        if (resolveOption(this.options.quick, false)) {
            return false
        }
        const surface = this.options.getSurfaceElement()
        const reduced = this.options.isReducedMotion
            ? this.options.isReducedMotion()
            : checkReducedMotion(surface ?? this.host)
        return !reduced
    }

    public stop(): void {
        const animation = this.activeAnimation
        this.activeAnimation = null
        animation?.cancel()
    }

    public async animate(mode: 'open' | 'close'): Promise<void> {
        if (!this.shouldAnimate()) {
            return
        }
        const surface = this.options.getSurfaceElement()
        if (!surface || typeof surface.animate !== 'function') {
            return
        }

        this.stop()
        const resolvedPlacement = (surface.dataset?.['placement'] as OverlayPlacements | undefined)
            ?? this.options.getPlacement()
        const { x, y } = getPlacementSlideOffset(SlideDistancePx)(resolvedPlacement)
        const translate = `translate3d(${x}px, ${y}px, 0)`

        const schemeOverride = resolveOption(this.options.motionScheme, undefined)
        const scheme = resolveElementMotionScheme(surface, schemeOverride)
        const token = mode === 'open'
            ? resolveMotionToken(scheme)(MotionRole.Spatial)(MotionSpeed.Fast)
            : resolveMotionToken(scheme)(MotionRole.Effects)(MotionSpeed.Fast)

        const keyframes: Keyframe[] = mode === 'open'
            ? [
                { opacity: 0, transform: `${translate} scale(0.94)` },
                { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
            ]
            : [
                { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
                { opacity: 0, transform: `${translate} scale(0.96)` },
            ]

        const animation = surface.animate(keyframes, {
            duration: token.duration.Value,
            easing: token.easing.ToCSSValue(),
        })
        this.activeAnimation = animation

        try {
            await animation.finished
        } catch (error) {
            if ((error as DOMException | null)?.name !== 'AbortError') {
                throw error
            }
        } finally {
            if (this.activeAnimation === animation) {
                this.activeAnimation = null
            }
        }
    }
}
