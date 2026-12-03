/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { SliderSize, SliderType } from '../slider.interface'

export type ThumbId = 'start' | 'end'

export interface ISizeMetrics {
    stopInset  : number
    iconSize   : number
    iconLeading: number
}

export const SizeMetricsTable: Record<SliderSize, ISizeMetrics> = {
    'extra-small': { stopInset: 8, iconSize: 0, iconLeading: 0 },
    'small'      : { stopInset: 10, iconSize: 0, iconLeading: 0 },
    'medium'     : { stopInset: 12, iconSize: 24, iconLeading: 12 },
    'large'      : { stopInset: 16, iconSize: 24, iconLeading: 16 },
    'extra-large': { stopInset: 20, iconSize: 32, iconLeading: 24 },
}

export const RestHandleWidth = 4
export const PressedHandleWidth = 2
export const EdgeInset = RestHandleWidth / 2
export const ThumbTrackGap = 6
export const StopRadius = 2
export const TickRadius = 2
export const TouchTargetRadius = 24
export const DefaultNominalLength = 260
export const CoincidentUnlockPx = 2

export const getSizeMetrics = (size: SliderSize): ISizeMetrics =>
    SizeMetricsTable[size] ?? SizeMetricsTable[SliderSize.ExtraSmall]

export const thumbCenterPx = (vf: number, length: number): number => {
    const travel = Math.max(0, length - 2 * EdgeInset)
    return EdgeInset + vf * travel
}

export const formatGapStart = (vf: number, handleWidthVar: string): string =>
    `calc(var(--_edge-inset) + ${vf} * var(--_travel) - ${handleWidthVar} / 2 - var(--_thumb-track-gap))`

export const formatGapEnd = (vf: number, handleWidthVar: string): string =>
    `calc(var(--_edge-inset) + ${vf} * var(--_travel) + ${handleWidthVar} / 2 + var(--_thumb-track-gap))`

export interface ITrackSegmentDescriptor {
    role    : 'active' | 'inactive'
    capStart: 'outer' | 'inner' | 'flat'
    capEnd  : 'outer' | 'inner' | 'flat'
    segStart: string
    segEnd  : string
}

export interface ITrackLayout {
    segments      : ITrackSegmentDescriptor[]
    activeStartVf : number
    activeEndVf   : number
    showStartStop : boolean
    showEndStop   : boolean
    showCenterDot : boolean
}

export interface IComputeTrackLayoutOptions {
    type               : SliderType
    reversed           : boolean
    length             : number
    startVf            : number
    endVf              : number
    startHandleHalf    : number
    endHandleHalf      : number
    startHandleCenterPx: number
    endHandleCenterPx  : number
    stopInset          : number
}

export const computeTrackLayout = ({
    type,
    reversed,
    length,
    startVf,
    endVf,
    startHandleHalf,
    endHandleHalf,
    startHandleCenterPx,
    endHandleCenterPx,
    stopInset,
}: IComputeTrackLayoutOptions): ITrackLayout => {
    const stopThreshold = stopInset + StopRadius + 2

    if (type === SliderType.Range) {
        const minVf = Math.min(startVf, endVf)
        const maxVf = Math.max(startVf, endVf)
        const minHandleVar = startVf <= endVf ? 'var(--_start-handle-width)' : 'var(--_end-handle-width)'
        const maxHandleVar = startVf <= endVf ? 'var(--_end-handle-width)' : 'var(--_start-handle-width)'
        const minCenterPx = Math.min(startHandleCenterPx, endHandleCenterPx)
        const maxCenterPx = Math.max(startHandleCenterPx, endHandleCenterPx)
        const minHalf = startVf <= endVf ? startHandleHalf : endHandleHalf
        const maxHalf = startVf <= endVf ? endHandleHalf : startHandleHalf

        return {
            segments: [
                { role: 'inactive', capStart: 'outer', capEnd: 'inner', segStart: '0px', segEnd: formatGapStart(minVf, minHandleVar) },
                { role: 'active', capStart: 'inner', capEnd: 'inner', segStart: formatGapEnd(minVf, minHandleVar), segEnd: formatGapStart(maxVf, maxHandleVar) },
                { role: 'inactive', capStart: 'inner', capEnd: 'outer', segStart: formatGapEnd(maxVf, maxHandleVar), segEnd: '100%' },
            ],
            activeStartVf: minVf,
            activeEndVf: maxVf,
            showStartStop: minCenterPx - minHalf - ThumbTrackGap >= stopThreshold,
            showEndStop: length - (maxCenterPx + maxHalf + ThumbTrackGap) >= stopThreshold,
            showCenterDot: false,
        }
    }

    if (type === SliderType.Centered) {
        const handleVar = 'var(--_end-handle-width)'
        const segments: ITrackSegmentDescriptor[] = endVf >= 0.5
            ? [
                  { role: 'inactive', capStart: 'outer', capEnd: 'inner', segStart: '0px', segEnd: formatGapStart(endVf, handleVar) },
                  { role: 'active', capStart: 'inner', capEnd: 'inner', segStart: '50%', segEnd: formatGapStart(endVf, handleVar) },
                  { role: 'inactive', capStart: 'inner', capEnd: 'outer', segStart: formatGapEnd(endVf, handleVar), segEnd: '100%' },
              ]
            : [
                  { role: 'inactive', capStart: 'outer', capEnd: 'inner', segStart: '0px', segEnd: formatGapStart(endVf, handleVar) },
                  { role: 'inactive', capStart: 'inner', capEnd: 'outer', segStart: formatGapEnd(endVf, handleVar), segEnd: '100%' },
                  { role: 'active', capStart: 'inner', capEnd: 'inner', segStart: formatGapEnd(endVf, handleVar), segEnd: '50%' },
              ]

        return {
            segments,
            activeStartVf: endVf >= 0.5 ? 0.5 : endVf,
            activeEndVf: endVf >= 0.5 ? endVf : 0.5,
            showStartStop: endHandleCenterPx - endHandleHalf - ThumbTrackGap >= stopThreshold,
            showEndStop: length - (endHandleCenterPx + endHandleHalf + ThumbTrackGap) >= stopThreshold,
            showCenterDot: Math.abs(endHandleCenterPx - length / 2) > endHandleHalf + ThumbTrackGap + StopRadius,
        }
    }

    const handleVar = 'var(--_end-handle-width)'
    if (reversed) {
        return {
            segments: [
                { role: 'inactive', capStart: 'outer', capEnd: 'inner', segStart: '0px', segEnd: formatGapStart(endVf, handleVar) },
                { role: 'active', capStart: 'inner', capEnd: 'outer', segStart: formatGapEnd(endVf, handleVar), segEnd: '100%' },
            ],
            activeStartVf: endVf,
            activeEndVf: 1,
            showStartStop: endHandleCenterPx - endHandleHalf - ThumbTrackGap >= stopThreshold,
            showEndStop: false,
            showCenterDot: false,
        }
    }

    return {
        segments: [
            { role: 'active', capStart: 'outer', capEnd: 'inner', segStart: '0px', segEnd: formatGapStart(endVf, handleVar) },
            { role: 'inactive', capStart: 'inner', capEnd: 'outer', segStart: formatGapEnd(endVf, handleVar), segEnd: '100%' },
        ],
        activeStartVf: 0,
        activeEndVf: endVf,
        showStartStop: false,
        showEndStop: length - (endHandleCenterPx + endHandleHalf + ThumbTrackGap) >= stopThreshold,
        showCenterDot: false,
    }
}
