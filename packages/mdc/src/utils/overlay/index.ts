/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

export { getDirectionFromPlacement, isBlockEndAnchored, mirrorPlacementForRtl } from './internal'
export { findNearestAncestorOverlayId, isOutsideComposedPath, OverlayIdAttribute } from './overlay-boundary'
export {
    OverlayCssAnimationController,
    type IOverlayCssAnimationControllerOptions,
} from './overlay-css-animation-controller'
export {
    OverlayEscapeController,
    type IOverlayEscapeControllerOptions,
} from './overlay-escape-controller'
export {
    OverlayFocusOutController,
    type IOverlayFocusOutControllerOptions,
} from './overlay-focus-out-controller'
export {
    OverlayFocusReturnController,
    type IOverlayFocusReturnControllerOptions,
} from './overlay-focus-return-controller'
export {
    OverlayOutsideClickController,
    type IOverlayOutsideClickControllerOptions,
} from './overlay-outside-click-controller'
export {
    OverlayPositioningController,
    type IOverlayPositioningControllerOptions,
    type OverlayFlip,
    type OverlayOffset,
    type OverlayShift,
} from './overlay-positioning-controller'
export {
    OverlayPresenceController,
    type IOverlayPresenceControllerOptions,
} from './overlay-presence-controller'
export {
    OverlayScrollDismissController,
    type IOverlayScrollDismissControllerOptions,
} from './overlay-scroll-dismiss-controller'
export {
    OverlayTopLayerController,
    type IOverlayTopLayerControllerOptions,
} from './overlay-top-layer-controller'
export { getOverlayTree, OverlayTreeManager, type IOverlayTreeNode, type OverlayTreeMap } from './overlay-tree'
export {
    OverlayTreeController,
    type IOverlayTreeControllerOptions,
} from './overlay-tree-controller'
export {
    OverlayDismissReasons,
    OverlayPlacements,
    OverlayPresencePhases,
    type IOverlayAnimateContext,
    type IOverlayAnimatorCollaborator,
    type IOverlayDismissalCollaborator,
    type IOverlayFocusReturnCollaborator,
    type IOverlayPositioningCollaborator,
    type IOverlayTopLayerCollaborator,
    type IOverlayTreeCollaborator,
    type OverlayDirection,
} from './overlay-types'
export {
    OverlayWaapiMotionController,
    type IOverlayWaapiMotionControllerOptions,
} from './overlay-waapi-motion-controller'
