/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { LitElement } from 'lit'

export const PopupDirections = {
    Top: 'top',
    Bottom: 'bottom',
    Left: 'left',
    Right: 'right',
} as const
export type PopupDirection = (typeof PopupDirections)[keyof typeof PopupDirections]

export const PopupPlacements = {
    Top: 'top',
    TopStart: 'top-start',
    TopEnd: 'top-end',
    Bottom: 'bottom',
    BottomStart: 'bottom-start',
    BottomEnd: 'bottom-end',
    Left: 'left',
    LeftStart: 'left-start',
    LeftEnd: 'left-end',
    Right: 'right',
    RightStart: 'right-start',
    RightEnd: 'right-end',
} as const
export type PopupPlacement = (typeof PopupPlacements)[keyof typeof PopupPlacements]

export interface IPopupControllerAnimationConfig {
    keyframes: Array<Keyframe>
    options: KeyframeAnimationOptions
}

export type PopupControllerAnimation =
    | IPopupControllerAnimationConfig
    | ((placement: PopupPlacement) => IPopupControllerAnimationConfig)

export interface IPopupControllerCustomAnimations {
    open?: PopupControllerAnimation
    close?: PopupControllerAnimation
}

export interface IMDCPopupControllerAttributes {
    open: boolean
    quick: boolean
    placement: PopupPlacement
    disableFlip: boolean
    customAnimations?: IPopupControllerCustomAnimations
}

export interface IMDCPopupControllerEvents {
    'mdc-popup-opened': CustomEvent<void>
    'mdc-popup-closed': CustomEvent<void>
}

export interface IMDCPopupController extends LitElement, IMDCPopupControllerAttributes {
    show(): Promise<void>
    hide(): Promise<void>
}
