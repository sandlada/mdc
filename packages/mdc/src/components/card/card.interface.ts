/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { LitElement } from 'lit'
import type { IMixinDisabledCursorAttributes, IMixinSoftDisabledAttributes } from '../../utils/behaviors'

export const CardVariant = {
    Elevated: 'elevated',
    Filled: 'filled',
    Outlined: 'outlined',
} as const
export type CardVariant = (typeof CardVariant)[keyof typeof CardVariant]

export const CardShape = {
    Round: 'round',
    Square: 'square',
} as const
export type CardShape = (typeof CardShape)[keyof typeof CardShape]

export interface IMDCCardAttributes extends IMixinSoftDisabledAttributes, IMixinDisabledCursorAttributes {
    variant: CardVariant
    interactive: boolean
    disabled: boolean
    horizontal: boolean
    shape: CardShape
    href: string
    target: string
    cardTabIndex: number
}

export interface IMDCCardEvents { }

export interface IMDCCard extends LitElement, IMDCCardAttributes {
    readonly isInteractive: boolean
}
