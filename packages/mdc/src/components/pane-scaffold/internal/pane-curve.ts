/**
 * @license
 * Copyright 2020 The Android Open Source Project
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: Apache-2.0
 */
import { invertUnitCurve, unitBezier } from '../../../utils/motion'

export { invertUnitCurve, unitBezier }

const BackGestureParameter = invertUnitCurve(unitBezier(0.1, 0))
const BackGesturePosition = unitBezier(0.1, 1)

export const backGestureProgress = (expandedPanes: number) => (progress: number): number => {
    if (!Number.isFinite(progress) || progress < 0 || progress > 1) throw new Error('Back gesture progress must be between 0 and 1')
    const limit = expandedPanes === 1 ? 0.1 : expandedPanes === 2 ? 0.15 : 0.2
    const eased = progress === 0 || progress === 1 ? progress : BackGesturePosition(BackGestureParameter(progress))
    return eased * limit
}
