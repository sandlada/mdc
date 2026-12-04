/**
 * @license
 * Copyright 2020 The Android Open Source Project
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: Apache-2.0
 *
 * [Modified By Kai-Orion & Sandlada]
 */

/**
 * Spring physics parameters (mass is normalized to 1).
 */
export interface ISpringOptions {
    readonly dampingRatio?: number
    readonly stiffness?: number
    readonly initialVelocity?: number
}

/**
 * Validated and resolved spring parameters.
 */
export interface IResolvedSpring {
    readonly dampingRatio: number
    readonly stiffness: number
    readonly initialVelocity: number
}

/**
 * Spring displacement/value and velocity at a given point in time.
 */
export interface ISpringState {
    readonly value: number
    readonly velocity: number
}

/**
 * Options for estimating spring settling duration.
 */
export interface ISpringDurationOptions extends ISpringOptions {
    readonly initialDisplacement?: number
    readonly displacementThreshold?: number
    readonly velocityThreshold?: number
}

/**
 * Options for sampling spring keyframes.
 */
export interface ISpringFramesOptions extends ISpringDurationOptions {
    readonly samples?: number
}

/**
 * Single sampled frame of a spring trajectory.
 */
export interface ISpringFrame {
    readonly offset: number
    readonly value: number
    readonly velocity: number
}

/**
 * Sampled spring trajectory with total settling duration in milliseconds.
 */
export interface ISpringTrajectory {
    readonly duration: number
    readonly frames: readonly ISpringFrame[]
}

/**
 * WAAPI timing tuple (`duration` in ms + native CSS `linear(...)` easing).
 */
export interface ISpringTiming {
    readonly duration: number
    readonly easing: string
}

/**
 * WAAPI keyframes + duration produced from a spring trajectory.
 */
export interface ISpringKeyframes {
    readonly duration: number
    readonly frames: Keyframe[]
}

/**
 * AndroidX-compatible fling decay trajectory.
 */
export interface IFlingDecay {
    readonly duration: number
    readonly position: number
    readonly velocity: number
    readonly positionAt: (milliseconds: number) => number
}

export const DefaultSpringDampingRatio = 0.8
export const DefaultSpringStiffness = 380
export const DefaultSpringVelocity = 0
export const DefaultSpringSamples = 64

const CriticalDampingEpsilon = 1e-4
const DefaultDisplacementThreshold = 1e-3
const VelocityThresholdMultiplier = 10
const MinSamples = 2
const MaxBinarySearchIterations = 48

// Adapted from AndroidX SplineBasedDecay.kt. CSS pixels play the role of dp.
const FlingInflection = 0.35
const FlingDecelerationRate = Math.log(0.78) / Math.log(0.9)
const FlingFriction = 0.015 * 9.80665 * 39.37 * 160 * 0.84

/**
 * Evaluates a cubic bezier curve along one axis (`p0 = 0`, `p3 = 1`) at `t`.
 */
export const unitBezier = (first: number, second: number) => {
    if (!Number.isFinite(first) || !Number.isFinite(second)) {
        throw new Error('Bezier control points must be finite numbers')
    }
    return (t: number): number => {
        if (!Number.isFinite(t)) {
            throw new Error('Bezier parameter t must be a finite number')
        }
        const inverse = 1 - t
        return 3 * inverse * inverse * t * first + 3 * inverse * t * t * second + t ** 3
    }
}

/**
 * Numerically inverts a monotonic unit curve on `[0, 1]` via binary search.
 */
export const invertUnitCurve = (sample: (t: number) => number) => (value: number): number => {
    if (!Number.isFinite(value)) {
        throw new Error('Curve target value must be a finite number')
    }
    let low = 0
    let high = 1
    for (let step = 0; step < 18; step++) {
        const middle = (low + high) / 2
        if (sample(middle) < value) low = middle
        else high = middle
    }
    return (low + high) / 2
}

const FlingTimeAt = unitBezier(FlingInflection / 2, FlingInflection)
const FlingDistanceAt = unitBezier(0.5, 1)
const FlingParameterAtTime = invertUnitCurve(FlingTimeAt)
const FlingParameterAtDistance = invertUnitCurve(FlingDistanceAt)

/**
 * Validates and resolves spring parameters, throwing on invalid inputs.
 */
export const resolveSpring = (options: ISpringOptions = {}): IResolvedSpring => {
    const {
        dampingRatio = DefaultSpringDampingRatio,
        stiffness = DefaultSpringStiffness,
        initialVelocity = DefaultSpringVelocity,
    } = options

    if (!Number.isFinite(dampingRatio) || dampingRatio <= 0) {
        throw new Error(`Spring dampingRatio must be a positive finite number, received ${dampingRatio}`)
    }
    if (!Number.isFinite(stiffness) || stiffness <= 0) {
        throw new Error(`Spring stiffness must be a positive finite number, received ${stiffness}`)
    }
    if (!Number.isFinite(initialVelocity)) {
        throw new Error(`Spring initialVelocity must be a finite number, received ${initialVelocity}`)
    }

    return { dampingRatio, stiffness, initialVelocity }
}

const assertFiniteNumber = (name: string, value: number): void => {
    if (!Number.isFinite(value)) {
        throw new Error(`${name} must be a finite number, received ${value}`)
    }
}

const assertPositiveFiniteNumber = (name: string, value: number): void => {
    if (!Number.isFinite(value) || value <= 0) {
        throw new Error(`${name} must be a positive finite number, received ${value}`)
    }
}

const assertSampleCount = (samples: number): number => {
    if (!Number.isInteger(samples) || samples < MinSamples) {
        throw new Error(`Spring sample count must be an integer >= ${MinSamples}, received ${samples}`)
    }
    return samples
}

const createDisplacementEvaluator = (
    initialDisplacement: number,
    velocity: number,
    spring: IResolvedSpring,
): ((seconds: number) => ISpringState) => {
    const frequency = Math.sqrt(spring.stiffness)
    const decay = spring.dampingRatio * frequency
    const adjustedVelocity = velocity + decay * initialDisplacement

    if (Math.abs(spring.dampingRatio - 1) < CriticalDampingEpsilon) {
        return (seconds: number): ISpringState => {
            assertFiniteNumber('seconds', seconds)
            if (seconds <= 0) return { value: initialDisplacement, velocity }
            const exp = Math.exp(-decay * seconds)
            const displacement = exp * (initialDisplacement + adjustedVelocity * seconds)
            const currentVelocity = exp * (adjustedVelocity - decay * (initialDisplacement + adjustedVelocity * seconds))
            return { value: displacement, velocity: currentVelocity }
        }
    }

    if (spring.dampingRatio < 1) {
        const oscillation = Math.sqrt(spring.stiffness - decay ** 2)
        const sinCoeff = adjustedVelocity / oscillation
        return (seconds: number): ISpringState => {
            assertFiniteNumber('seconds', seconds)
            if (seconds <= 0) return { value: initialDisplacement, velocity }
            const exp = Math.exp(-decay * seconds)
            const angle = oscillation * seconds
            const cos = Math.cos(angle)
            const sin = Math.sin(angle)
            const displacement = exp * (initialDisplacement * cos + sinCoeff * sin)
            const currentVelocity = -decay * displacement + exp * (
                -oscillation * initialDisplacement * sin + adjustedVelocity * cos
            )
            return { value: displacement, velocity: currentVelocity }
        }
    }

    const separation = frequency * Math.sqrt(spring.dampingRatio ** 2 - 1)
    const fast = -decay - separation
    const slow = spring.stiffness / fast
    const coefficient = (velocity - fast * initialDisplacement) / (slow - fast)
    const fastCoeff = initialDisplacement - coefficient

    return (seconds: number): ISpringState => {
        assertFiniteNumber('seconds', seconds)
        if (seconds <= 0) return { value: initialDisplacement, velocity }
        const slowExp = coefficient * Math.exp(slow * seconds)
        const fastExp = fastCoeff * Math.exp(fast * seconds)
        return {
            value: slowExp + fastExp,
            velocity: slow * slowExp + fast * fastExp,
        }
    }
}

/**
 * Analytic spring displacement evaluator relative to target (`0`).
 * Preserves the exact `(displacement, velocity, spring) => (seconds) => number`
 * signature expected by `pane-scaffold`.
 */
export const springDisplacementAt = (
    displacement: number,
    velocity: number,
    spring: ISpringOptions,
): ((seconds: number) => number) => {
    assertFiniteNumber('displacement', displacement)
    assertFiniteNumber('velocity', velocity)
    const resolved = resolveSpring({ ...spring, initialVelocity: velocity })
    const evaluate = createDisplacementEvaluator(displacement, velocity, resolved)
    return (seconds: number): number => evaluate(seconds).value
}

/**
 * Pure curried spring state solver evaluating `{ value, velocity }` at `seconds`
 * along a transition from `from` to `to`.
 */
export const springStateAt = (options: ISpringOptions = {}) => {
    const resolved = resolveSpring(options)
    return (from: number, to: number) => {
        assertFiniteNumber('from', from)
        assertFiniteNumber('to', to)
        const evaluator = createDisplacementEvaluator(from - to, resolved.initialVelocity, resolved)
        return (seconds: number): ISpringState => {
            const state = evaluator(seconds)
            return {
                value: to + state.value,
                velocity: state.velocity,
            }
        }
    }
}

/**
 * Pure curried spring value solver returning the interpolated value at `seconds`
 * from `from` to `to`.
 */
export const springValueAt = (options: ISpringOptions = {}) => {
    const stateSolver = springStateAt(options)
    return (from: number, to: number) => {
        const atTime = stateSolver(from, to)
        return (seconds: number): number => atTime(seconds).value
    }
}

const findMonotonicLastExtremumSeconds = (
    displacement: number,
    velocity: number,
    spring: IResolvedSpring,
): number => {
    const frequency = Math.sqrt(spring.stiffness)
    const decay = spring.dampingRatio * frequency

    if (Math.abs(spring.dampingRatio - 1) < CriticalDampingEpsilon) {
        const adjusted = velocity + decay * displacement
        if (Math.abs(adjusted) <= 1e-12) return 0
        // Displacement extremum: d/dt [e^(-d*t)(x0 + a*t)] = e^(-d*t)(a - d*(x0 + a*t)) = 0
        const tDisp = (adjusted - decay * displacement) / (decay * adjusted)
        // Velocity extremum: d/dt [v(t)] = 0 -> d^2*(x0 + a*t) - 2*d*a = 0
        const tVel = (2 * adjusted - decay * displacement) / (decay * adjusted)
        return Math.max(0, Number.isFinite(tDisp) ? tDisp : 0, Number.isFinite(tVel) ? tVel : 0)
    }

    const separation = frequency * Math.sqrt(spring.dampingRatio ** 2 - 1)
    const fast = -decay - separation
    const slow = spring.stiffness / fast
    const coeffSlow = (velocity - fast * displacement) / (slow - fast)
    const coeffFast = displacement - coeffSlow

    if (Math.abs(coeffSlow) <= 1e-12 || Math.abs(coeffFast) <= 1e-12) {
        return 0
    }

    let tPeak = 0
    // Displacement extremum: coeffSlow * slow * e^(slow*t) + coeffFast * fast * e^(fast*t) = 0
    const dispRatio = -(coeffFast * fast) / (coeffSlow * slow)
    if (dispRatio > 0) {
        tPeak = Math.max(tPeak, Math.log(dispRatio) / (slow - fast))
    }
    // Velocity extremum: coeffSlow * slow^2 * e^(slow*t) + coeffFast * fast^2 * e^(fast*t) = 0
    const velRatio = -(coeffFast * fast * fast) / (coeffSlow * slow * slow)
    if (velRatio > 0) {
        tPeak = Math.max(tPeak, Math.log(velRatio) / (slow - fast))
    }
    return tPeak
}

/**
 * Estimates the settling duration in milliseconds until both displacement and
 * velocity remain within their thresholds.
 */
export const estimateSpringDuration = (options: ISpringDurationOptions = {}): number => {
    const resolved = resolveSpring(options)
    const initialDisplacement = options.initialDisplacement ?? 1
    const displacementThreshold = options.displacementThreshold ?? DefaultDisplacementThreshold
    const velocityThreshold = options.velocityThreshold ?? displacementThreshold * VelocityThresholdMultiplier

    assertFiniteNumber('initialDisplacement', initialDisplacement)
    assertPositiveFiniteNumber('displacementThreshold', displacementThreshold)
    assertPositiveFiniteNumber('velocityThreshold', velocityThreshold)

    if (initialDisplacement === 0 && resolved.initialVelocity === 0) {
        return 0
    }

    const frequency = Math.sqrt(resolved.stiffness)
    const decay = resolved.dampingRatio * frequency

    if (resolved.dampingRatio < 1 - CriticalDampingEpsilon) {
        const oscillation = Math.sqrt(resolved.stiffness - decay ** 2)
        const sinCoeff = (resolved.initialVelocity + decay * initialDisplacement) / oscillation
        const dispAmplitude = Math.hypot(initialDisplacement, sinCoeff)
        const velAmplitude = Math.hypot(
            resolved.initialVelocity,
            (decay * resolved.initialVelocity + resolved.stiffness * initialDisplacement) / oscillation,
        )
        const tDisp = dispAmplitude > displacementThreshold ? Math.log(dispAmplitude / displacementThreshold) / decay : 0
        const tVel = velAmplitude > velocityThreshold ? Math.log(velAmplitude / velocityThreshold) / decay : 0
        return Math.max(0, tDisp, tVel) * 1000
    }

    const evaluator = createDisplacementEvaluator(initialDisplacement, resolved.initialVelocity, resolved)
    const settledAt = (seconds: number): boolean => {
        const state = evaluator(seconds)
        return Math.abs(state.value) <= displacementThreshold && Math.abs(state.velocity) <= velocityThreshold
    }

    const tStart = findMonotonicLastExtremumSeconds(initialDisplacement, resolved.initialVelocity, resolved)
    if (settledAt(tStart)) {
        // Also ensure initial start wasn't already settled only if tStart === 0
        if (tStart === 0) return 0
    }

    let low = tStart
    let high = Math.max(tStart + 1 / frequency, 0.01)
    while (!settledAt(high)) {
        low = high
        high *= 2
        if (high > 1e6) {
            throw new Error('Spring failed to settle within finite bounds')
        }
    }

    for (let i = 0; i < MaxBinarySearchIterations; i++) {
        const mid = (low + high) / 2
        if (settledAt(mid)) high = mid
        else low = mid
    }

    return high * 1000
}

/**
 * Generates a native CSS `linear(...)` easing function string (Baseline 2026)
 * matching the spring's normalized `0 -> 1` response.
 */
export const springToLinearEasing = (
    options: ISpringOptions & { readonly displacementThreshold?: number; readonly velocityThreshold?: number } = {},
) => {
    const resolved = resolveSpring(options)
    return (samples: number = DefaultSpringSamples): string => {
        const count = assertSampleCount(samples)
        const durationMs = estimateSpringDuration({
            ...resolved,
            initialDisplacement: -1,
            displacementThreshold: options.displacementThreshold,
            velocityThreshold: options.velocityThreshold,
        })

        if (durationMs <= 0) {
            return 'linear(0, 1)'
        }

        const valueAt = springValueAt(resolved)(0, 1)
        const durationSeconds = durationMs / 1000
        const stops: string[] = new Array<string>(count)

        for (let i = 0; i < count; i++) {
            if (i === 0) {
                stops[i] = '0'
                continue
            }
            if (i === count - 1) {
                stops[i] = '1'
                continue
            }
            const t = (i / (count - 1)) * durationSeconds
            const raw = valueAt(t)
            const rounded = Math.abs(raw) < 5e-5 ? 0 : Number(raw.toFixed(4))
            stops[i] = String(rounded)
        }

        return `linear(${stops.join(', ')})`
    }
}

/**
 * Returns WAAPI-ready `{ duration, easing }` using settling duration (ms)
 * and a native CSS `linear(...)` easing string.
 */
export const springTiming = (options: ISpringDurationOptions = {}) => {
    const resolved = resolveSpring(options)
    const toLinear = springToLinearEasing({
        ...resolved,
        displacementThreshold: options.displacementThreshold,
        velocityThreshold: options.velocityThreshold,
    })
    return (samples: number = DefaultSpringSamples): ISpringTiming => {
        const duration = estimateSpringDuration({
            ...resolved,
            initialDisplacement: options.initialDisplacement ?? -1,
            displacementThreshold: options.displacementThreshold,
            velocityThreshold: options.velocityThreshold,
        })
        return {
            duration: Math.max(0, Math.round(duration)),
            easing: toLinear(samples),
        }
    }
}

/**
 * Samples a spring transition from `from` to `to` into normalized offsets,
 * values, and velocities along with the total settling duration (ms).
 */
export const sampleSpringFrames = (options: ISpringFramesOptions = {}) => {
    const resolved = resolveSpring(options)
    const count = assertSampleCount(options.samples ?? DefaultSpringSamples)
    return (from: number, to: number): ISpringTrajectory => {
        assertFiniteNumber('from', from)
        assertFiniteNumber('to', to)

        const duration = Math.max(
            0,
            Math.round(
                estimateSpringDuration({
                    ...resolved,
                    initialDisplacement: options.initialDisplacement ?? (from - to),
                    displacementThreshold: options.displacementThreshold,
                    velocityThreshold: options.velocityThreshold,
                }),
            ),
        )

        if (duration === 0) {
            return {
                duration: 0,
                frames: [
                    { offset: 0, value: from, velocity: resolved.initialVelocity },
                    { offset: 1, value: to, velocity: 0 },
                ],
            }
        }

        const stateAt = springStateAt(resolved)(from, to)
        const durationSeconds = duration / 1000
        const frames: ISpringFrame[] = new Array<ISpringFrame>(count)

        for (let i = 0; i < count; i++) {
            const offset = i / (count - 1)
            if (i === count - 1) {
                frames[i] = { offset: 1, value: to, velocity: 0 }
                continue
            }
            const state = stateAt(offset * durationSeconds)
            frames[i] = {
                offset,
                value: state.value,
                velocity: state.velocity,
            }
        }

        return { duration, frames }
    }
}

/**
 * Generates WAAPI `Keyframe[]` and settling `duration` from a spring trajectory
 * using a pure frame formatter callback.
 */
export const createSpringKeyframes = (options: ISpringFramesOptions = {}) => {
    const sampler = sampleSpringFrames(options)
    return (formatKeyframe: (value: number, frame: ISpringFrame) => Keyframe) =>
        (from: number, to: number): ISpringKeyframes => {
            const trajectory = sampler(from, to)
            return {
                duration: trajectory.duration,
                frames: trajectory.frames.map((frame) => ({
                    ...formatKeyframe(frame.value, frame),
                    offset: frame.offset,
                })),
            }
        }
}

/**
 * AndroidX `SplineBasedDecay` fling curve solver. Returns `undefined` when the
 * initial speed is negligible (`<= 1`).
 */
export const resolveFlingDecay = (
    position: number,
    velocity: number,
    min: number,
    max: number,
): IFlingDecay | undefined => {
    assertFiniteNumber('position', position)
    assertFiniteNumber('velocity', velocity)
    assertFiniteNumber('min', min)
    assertFiniteNumber('max', max)
    if (min > max) {
        throw new Error(`Fling bounds require min (${min}) <= max (${max})`)
    }

    const speed = Math.abs(velocity)
    if (speed <= 1) return undefined

    const timeScale = (FlingInflection * speed / FlingFriction) ** (1 / (FlingDecelerationRate - 1))
    const duration = timeScale * 1000
    const distance = FlingInflection * velocity * timeScale
    const bound = velocity < 0 ? min : max
    const fraction = Math.max(0, (bound - position) / distance)
    const clipped = fraction < 1
    const stop = clipped ? FlingParameterAtDistance(fraction) : 1
    const stopTime = duration * FlingTimeAt(stop)
    const end = clipped ? bound : position + distance
    const inverse = 1 - stop
    const distanceSlope = 1.5 * inverse ** 2 + 3 * inverse * stop
    const timeSlope =
        1.5 * FlingInflection * inverse ** 2 +
        3 * FlingInflection * inverse * stop +
        3 * (1 - FlingInflection) * stop ** 2

    return {
        duration: fraction === 0 ? 0 : stopTime,
        position: end,
        velocity: distance / timeScale * distanceSlope / timeSlope,
        positionAt: (milliseconds: number): number => {
            assertFiniteNumber('milliseconds', milliseconds)
            if (milliseconds <= 0) return position
            if (milliseconds >= stopTime) return end
            return position + distance * FlingDistanceAt(FlingParameterAtTime(milliseconds / duration))
        },
    }
}
