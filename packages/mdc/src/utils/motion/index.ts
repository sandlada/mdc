/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
export {
    assertMotionScheme,
    MotionRole,
    MotionScheme,
    MotionSpeed,
    resolveElementMotionScheme,
    resolveMotionSpring,
    resolveMotionSpringTiming,
    resolveMotionToken,
    type IMotionToken,
} from './motion-scheme'
export {
    createSpringKeyframes,
    DefaultSpringDampingRatio,
    DefaultSpringSamples,
    DefaultSpringStiffness,
    DefaultSpringVelocity,
    estimateSpringDuration,
    invertUnitCurve,
    resolveFlingDecay,
    resolveSpring,
    sampleSpringFrames,
    springDisplacementAt,
    springStateAt,
    springTiming,
    springToLinearEasing,
    springValueAt,
    unitBezier,
    type IFlingDecay,
    type IResolvedSpring,
    type ISpringDurationOptions,
    type ISpringFrame,
    type ISpringFramesOptions,
    type ISpringKeyframes,
    type ISpringOptions,
    type ISpringState,
    type ISpringTiming,
    type ISpringTrajectory,
} from './spring'
export {
    cancelTrackedAnimations,
    capturePresenceSnapshot,
    hasRunningAnimation,
    isInvertibleTransform,
    isReducedMotion,
    runScaleFadeTransition,
    type IPresenceSnapshot,
    type IScaleFadeTransitionOptions,
} from './presence-motion'
export { MeasuredDimensionController, type MeasuredDimensionOptions } from './measured-dimension-controller'
export { OpacityTransitionController, type OpacityTransitionOptions } from './opacity-transition-controller'
export type { ContentExtractor, WatchInput, WatchSource } from './internal'
