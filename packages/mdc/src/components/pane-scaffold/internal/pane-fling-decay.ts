/**
 * @license
 * Copyright 2020 The Android Open Source Project
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: Apache-2.0
 */
import { resolveFlingDecay, type IFlingDecay } from '../../../utils/motion'
import type { IPaneExpansionMotion, IPaneExpansionTrajectory } from '../pane-scaffold.interface'

export type PaneFlingDecay = IPaneExpansionMotion & IPaneExpansionTrajectory & IFlingDecay

export { resolveFlingDecay }
