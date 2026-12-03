/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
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
