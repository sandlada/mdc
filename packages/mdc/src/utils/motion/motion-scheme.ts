/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { ContextEvent } from '@lit/context'
import { Duration, Easing } from '@sandlada/mdk'
import { GlobalMDCContext, GlobalMDCContextProvider } from '../context-provider'
import { resolveSpring, springTiming, type IResolvedSpring, type ISpringTiming } from './spring'

/**
 * Material Design 3 Expressive motion scheme.
 */
export const MotionScheme = {
    Expressive: 'expressive',
    Standard: 'standard',
} as const
export type MotionScheme = (typeof MotionScheme)[keyof typeof MotionScheme]

/**
 * Semantic motion role:
 * - `'spatial'`: movement, bounds, scale, and layout transitions (spring overshoot allowed).
 * - `'effects'`: opacity, color, and non-spatial visual property transitions (critically damped).
 */
export const MotionRole = {
    Spatial: 'spatial',
    Effects: 'effects',
} as const
export type MotionRole = (typeof MotionRole)[keyof typeof MotionRole]

/**
 * Motion speed tier.
 */
export const MotionSpeed = {
    Fast: 'fast',
    Default: 'default',
    Slow: 'slow',
} as const
export type MotionSpeed = (typeof MotionSpeed)[keyof typeof MotionSpeed]

/**
 * Pair of `@sandlada/mdk` `Duration` and `Easing` tokens resolved from a
 * `(scheme, role, speed)` tuple.
 */
export interface IMotionToken {
    readonly duration: Duration<string, number, string>
    readonly easing: Easing<string, readonly [number, number, number, number]>
}

const MotionTokenTable = {
    [MotionScheme.Expressive]: {
        [MotionRole.Spatial]: {
            [MotionSpeed.Fast]: {
                duration: Duration.ExpressiveFastSpatial,
                easing: Easing.ExpressiveFastSpatial,
            },
            [MotionSpeed.Default]: {
                duration: Duration.ExpressiveDefaultSpatial,
                easing: Easing.ExpressiveDefaultSpatial,
            },
            [MotionSpeed.Slow]: {
                duration: Duration.ExpressiveSlowSpatial,
                easing: Easing.ExpressiveSlowSpatial,
            },
        },
        [MotionRole.Effects]: {
            [MotionSpeed.Fast]: {
                duration: Duration.ExpressiveFastEffects,
                easing: Easing.ExpressiveFastEffects,
            },
            [MotionSpeed.Default]: {
                duration: Duration.ExpressiveDefaultEffects,
                easing: Easing.ExpressiveDefaultEffects,
            },
            [MotionSpeed.Slow]: {
                duration: Duration.ExpressiveSlowEffects,
                easing: Easing.ExpressiveSlowEffects,
            },
        },
    },
    [MotionScheme.Standard]: {
        [MotionRole.Spatial]: {
            [MotionSpeed.Fast]: {
                duration: Duration.StandardFastSpatial,
                easing: Easing.StandardFastSpatial,
            },
            [MotionSpeed.Default]: {
                duration: Duration.StandardDefaultSpatial,
                easing: Easing.StandardDefaultSpatial,
            },
            [MotionSpeed.Slow]: {
                duration: Duration.StandardSlowSpatial,
                easing: Easing.StandardSlowSpatial,
            },
        },
        [MotionRole.Effects]: {
            [MotionSpeed.Fast]: {
                duration: Duration.StandardFastEffects,
                easing: Easing.StandardFastEffects,
            },
            [MotionSpeed.Default]: {
                duration: Duration.StandardDefaultEffects,
                easing: Easing.StandardDefaultEffects,
            },
            [MotionSpeed.Slow]: {
                duration: Duration.StandardSlowEffects,
                easing: Easing.StandardSlowEffects,
            },
        },
    },
} as const

/**
 * Exact Material 3 `MotionScheme` spring parameters matching AndroidX Compose
 * `ExpressiveMotionTokens` and `StandardMotionTokens`.
 */
const MotionSpringTable = {
    [MotionScheme.Expressive]: {
        [MotionRole.Spatial]: {
            [MotionSpeed.Fast]: resolveSpring({ stiffness: 800, dampingRatio: 0.6 }),
            [MotionSpeed.Default]: resolveSpring({ stiffness: 380, dampingRatio: 0.8 }),
            [MotionSpeed.Slow]: resolveSpring({ stiffness: 200, dampingRatio: 0.8 }),
        },
        [MotionRole.Effects]: {
            [MotionSpeed.Fast]: resolveSpring({ stiffness: 3800, dampingRatio: 1.0 }),
            [MotionSpeed.Default]: resolveSpring({ stiffness: 1600, dampingRatio: 1.0 }),
            [MotionSpeed.Slow]: resolveSpring({ stiffness: 800, dampingRatio: 1.0 }),
        },
    },
    [MotionScheme.Standard]: {
        [MotionRole.Spatial]: {
            [MotionSpeed.Fast]: resolveSpring({ stiffness: 1400, dampingRatio: 0.9 }),
            [MotionSpeed.Default]: resolveSpring({ stiffness: 700, dampingRatio: 0.9 }),
            [MotionSpeed.Slow]: resolveSpring({ stiffness: 300, dampingRatio: 0.9 }),
        },
        [MotionRole.Effects]: {
            [MotionSpeed.Fast]: resolveSpring({ stiffness: 3800, dampingRatio: 1.0 }),
            [MotionSpeed.Default]: resolveSpring({ stiffness: 1600, dampingRatio: 1.0 }),
            [MotionSpeed.Slow]: resolveSpring({ stiffness: 800, dampingRatio: 1.0 }),
        },
    },
} as const

const assertValidKey = <T extends Record<string, unknown>>(
    table: T,
    key: unknown,
    label: string,
): keyof T & string => {
    if (typeof key !== 'string' || !Object.hasOwn(table, key)) {
        throw new Error(`Invalid ${label}: "${String(key)}". Expected one of: ${Object.keys(table).join(', ')}`)
    }
    return key as keyof T & string
}

/**
 * Validates a `MotionScheme` value, throwing an explicit `Error` on invalid input.
 */
export const assertMotionScheme = (scheme: unknown): MotionScheme =>
    assertValidKey(MotionTokenTable, scheme, 'MotionScheme') as MotionScheme

/**
 * Curried resolver returning the `@sandlada/mdk` `Duration` and `Easing` tokens
 * for a `(scheme)(role)(speed)` combination.
 */
export const resolveMotionToken = (scheme: MotionScheme) => {
    const validScheme = assertMotionScheme(scheme)
    const schemeRoles = MotionTokenTable[validScheme]
    return (role: MotionRole) => {
        const validRole = assertValidKey(schemeRoles, role, 'MotionRole') as MotionRole
        const roleSpeeds = schemeRoles[validRole]
        return (speed: MotionSpeed): IMotionToken => {
            const validSpeed = assertValidKey(roleSpeeds, speed, 'MotionSpeed') as MotionSpeed
            return roleSpeeds[validSpeed]
        }
    }
}

/**
 * Curried resolver returning the physical spring parameters (`stiffness`,
 * `dampingRatio`, `initialVelocity`) for a `(scheme)(role)(speed)` combination.
 */
export const resolveMotionSpring = (scheme: MotionScheme) => {
    const validScheme = assertMotionScheme(scheme)
    const schemeRoles = MotionSpringTable[validScheme]
    return (role: MotionRole) => {
        const validRole = assertValidKey(schemeRoles, role, 'MotionRole') as MotionRole
        const roleSpeeds = schemeRoles[validRole]
        return (speed: MotionSpeed): IResolvedSpring => {
            const validSpeed = assertValidKey(roleSpeeds, speed, 'MotionSpeed') as MotionSpeed
            return roleSpeeds[validSpeed]
        }
    }
}

/**
 * Curried resolver returning WAAPI-ready `{ duration, easing }` using native
 * CSS `linear(...)` spring easing for `(scheme)(role)(speed)`.
 */
export const resolveMotionSpringTiming = (scheme: MotionScheme) => {
    const resolveRole = resolveMotionSpring(scheme)
    return (role: MotionRole) => {
        const resolveSpeed = resolveRole(role)
        return (speed: MotionSpeed) =>
            (samples?: number): ISpringTiming =>
                springTiming(resolveSpeed(speed))(samples)
    }
}

interface IMotionContextShape {
    readonly motion?: { readonly scheme?: unknown }
    readonly motionScheme?: unknown
}

const extractSchemeFromContext = (config: unknown): MotionScheme | undefined => {
    if (!config || typeof config !== 'object') return undefined
    const shaped = config as IMotionContextShape
    const candidate = shaped.motion?.scheme ?? shaped.motionScheme
    if (candidate === undefined || candidate === null) return undefined
    return assertMotionScheme(candidate)
}

const readContextFromElement = (target: Element): unknown => {
    if (typeof target.dispatchEvent !== 'function') return undefined
    let contextValue: unknown
    target.dispatchEvent(
        new ContextEvent(
            GlobalMDCContext,
            target,
            (value) => {
                contextValue = value
            },
            false,
        ),
    )
    return contextValue
}

const readGlobalContextScheme = (): MotionScheme | undefined => {
    if (typeof document !== 'undefined') {
        const probeTarget = document.body ?? document.documentElement
        if (probeTarget) {
            const fromRoot = extractSchemeFromContext(readContextFromElement(probeTarget))
            if (fromRoot !== undefined) return fromRoot
        }
    }
    if (GlobalMDCContextProvider.isAttached) {
        return extractSchemeFromContext(GlobalMDCContextProvider.getConfig())
    }
    return undefined
}

/**
 * Resolves the effective `MotionScheme` for an element:
 * 1. Explicit `override` (if provided and valid).
 * 2. Element's `motion-scheme` attribute (if set).
 * 3. `GlobalMDCContext` (via DOM `ContextEvent` or attached `GlobalMDCContextProvider`,
 *    unless `ignore-global-config` is present on `el`).
 * 4. Defaults to `'expressive'`.
 */
export const resolveElementMotionScheme = (
    el?: Element | null,
    override?: MotionScheme,
): MotionScheme => {
    if (override !== undefined) {
        return assertMotionScheme(override)
    }

    if (el) {
        const attr = typeof el.getAttribute === 'function' ? el.getAttribute('motion-scheme') : null
        if (attr !== null) {
            return assertMotionScheme(attr)
        }

        const ignoreGlobal = typeof el.hasAttribute === 'function' && el.hasAttribute('ignore-global-config')
        if (!ignoreGlobal) {
            const fromEvent = extractSchemeFromContext(readContextFromElement(el))
            if (fromEvent !== undefined) return fromEvent

            const fromGlobal = readGlobalContextScheme()
            if (fromGlobal !== undefined) return fromGlobal
        }

        return MotionScheme.Expressive
    }

    return readGlobalContextScheme() ?? MotionScheme.Expressive
}
