/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import {
    MotionRole,
    MotionScheme,
    MotionSpeed,
    resolveElementMotionScheme,
    resolveMotionToken,
} from './motion-scheme'

export interface IPresenceSnapshot {
    opacity  : string
    transform: string
}

export interface IScaleFadeTransitionOptions {
    startOpacity?  : number
    startScale?    : number
    exitScale?     : number
    motionScheme?  : MotionScheme
    onExitComplete?: () => void
}

export function isReducedMotion(target?: Element | Window | null): boolean {
    const view = target == null
        ? (typeof window !== 'undefined' ? window : null)
        : ('matchMedia' in target && typeof target.matchMedia === 'function'
            ? target
            : (target as Element).ownerDocument?.defaultView
                ?? (typeof window !== 'undefined' ? window : null))
    return (
        typeof view?.matchMedia === 'function'
        && view.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
}

export function hasRunningAnimation(el: HTMLElement | null): boolean {
    if (!el || typeof el.getAnimations !== 'function') return false
    return el.getAnimations().some((anim) => anim.playState === 'running')
}

const det4 = (m: number[]): number => {
    const [
        a00, a01, a02, a03,
        a10, a11, a12, a13,
        a20, a21, a22, a23,
        a30, a31, a32, a33,
    ] = m
    const b00 = a00 * a11 - a01 * a10
    const b01 = a00 * a12 - a02 * a10
    const b02 = a00 * a13 - a03 * a10
    const b03 = a01 * a12 - a02 * a11
    const b04 = a01 * a13 - a03 * a11
    const b05 = a02 * a13 - a03 * a12
    const b06 = a20 * a31 - a21 * a30
    const b07 = a20 * a32 - a22 * a30
    const b08 = a20 * a33 - a23 * a30
    const b09 = a21 * a32 - a22 * a31
    const b10 = a21 * a33 - a23 * a31
    const b11 = a22 * a33 - a23 * a32
    return b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06
}

export function isInvertibleTransform(transform: string): boolean {
    if (!transform || transform === 'none') return false
    const match2d = transform.match(/^matrix\(([^)]+)\)$/)
    if (match2d) {
        const parts = match2d[1].split(',').map((v) => Number.parseFloat(v.trim()))
        if (parts.length !== 6 || parts.some((v) => !Number.isFinite(v))) return false
        const [a, b, c, d] = parts
        return Math.abs(a * d - b * c) > 1e-4
    }
    const match3d = transform.match(/^matrix3d\(([^)]+)\)$/)
    if (match3d) {
        const parts = match3d[1].split(',').map((v) => Number.parseFloat(v.trim()))
        if (parts.length !== 16 || parts.some((v) => !Number.isFinite(v))) return false
        return Math.abs(det4(parts)) > 1e-4
    }
    return true
}

export function cancelTrackedAnimations(
    tracker: Set<Animation>,
    targets?: Array<HTMLElement | null>,
): void {
    if (!targets) {
        for (const anim of tracker) {
            anim.cancel()
        }
        tracker.clear()
        return
    }

    const targetSet = new Set(targets.filter((el): el is HTMLElement => el !== null))
    for (const anim of tracker) {
        const effectTarget = (anim.effect as KeyframeEffect | null)?.target as HTMLElement | null
        if (effectTarget && targetSet.has(effectTarget)) {
            anim.cancel()
            tracker.delete(anim)
        }
    }
}

export function capturePresenceSnapshot(
    el: HTMLElement | null,
    wasVisible: boolean,
): IPresenceSnapshot {
    const running = hasRunningAnimation(el)
    const style = running && el && typeof getComputedStyle === 'function' ? getComputedStyle(el) : null
    const rawTransform = style?.transform ?? ''

    return {
        opacity  : running && style ? style.opacity : (wasVisible ? '1' : '0'),
        transform: running && isInvertibleTransform(rawTransform) ? rawTransform : '',
    }
}

export function runScaleFadeTransition(
    tracker: Set<Animation>,
    el: HTMLElement | null,
    visible: boolean,
    snapshot: IPresenceSnapshot,
    options: IScaleFadeTransitionOptions = {},
): void {
    const {
        startOpacity: customStartOpacity = 0,
        startScale = 0.6,
        exitScale = 0.6,
        motionScheme,
        onExitComplete,
    } = options

    if (isReducedMotion(el)) {
        if (!visible) onExitComplete?.()
        return
    }

    if (!el || typeof el.animate !== 'function') {
        if (!visible) onExitComplete?.()
        return
    }

    const scheme = resolveElementMotionScheme(el, motionScheme)
    const tokenResolver = resolveMotionToken(scheme)

    cancelTrackedAnimations(tracker, [el])

    const parsedOpacity = Number.parseFloat(snapshot.opacity)

    if (!visible) {
        const startOpacity = Number.isFinite(parsedOpacity) ? parsedOpacity : 1
        const startTransform = snapshot.transform || 'scale(1)'
        const exitToken = tokenResolver(MotionRole.Effects)(MotionSpeed.Fast)

        const anim = el.animate(
            [
                { opacity: startOpacity, transform: startTransform },
                { opacity: 0, transform: `scale(${exitScale})` },
            ],
            {
                duration: exitToken.duration.Value,
                easing  : exitToken.easing.ToCSSValue(),
                fill    : 'forwards',
            },
        )
        tracker.add(anim)
        let exitCompleted = false
        const completeExit = () => {
            if (exitCompleted) return
            exitCompleted = true
            onExitComplete?.()
            anim.cancel()
            tracker.delete(anim)
        }
        if (typeof anim.addEventListener === 'function') {
            anim.addEventListener('finish', completeExit, { once: true })
        }
        void (async () => {
            try {
                await anim.finished
                completeExit()
            } catch (error: unknown) {
                if ((error as DOMException | null)?.name !== 'AbortError') {
                    throw error
                }
            } finally {
                tracker.delete(anim)
            }
        })()
        return
    }

    const hasRunningTransform = Boolean(snapshot.transform)
    const startOpacity = hasRunningTransform && Number.isFinite(parsedOpacity) ? parsedOpacity : customStartOpacity
    const startTransform = snapshot.transform || `scale(${startScale})`
    const enterToken = tokenResolver(MotionRole.Spatial)(MotionSpeed.Fast)

    const anim = el.animate(
        [
            { opacity: startOpacity, transform: startTransform },
            { opacity: 1, transform: 'scale(1)' },
        ],
        {
            duration: enterToken.duration.Value,
            easing  : enterToken.easing.ToCSSValue(),
            fill    : 'none',
        },
    )
    tracker.add(anim)
    void (async () => {
        try {
            await anim.finished
        } catch (error: unknown) {
            if ((error as DOMException | null)?.name !== 'AbortError') {
                throw error
            }
        } finally {
            tracker.delete(anim)
        }
    })()
}
