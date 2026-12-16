/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from 'vitest'
import { MDCButtonGroup } from './button-group'
import {
    ButtonGroupVariants,
    ButtonGroupSizes,
    ButtonGroupShapes,
    ButtonGroupOrientations,
    ButtonGroupSelectionModes,
} from './button-group.interface'
import {
    ConnectedButtonGroupDefinition,
    StandardButtonGroupDefinition,
} from './button-group.definition'

describe('MDCButtonGroup', () => {
    it('instantiates with defaults', () => {
        const group = new MDCButtonGroup()
        expect(group.variant).toBe('connected')
        expect(group.selectionMode).toBe('none')
        expect(group.selectionRequired).toBe(false)
        expect(group.size).toBe('small')
        expect(group.shape).toBe('round')
        expect(group.orientation).toBe('horizontal')
        expect(group.disableMorph).toBe(false)
        expect(group.expandOnActive).toBe(false)
        expect(group.disabled).toBe(false)
    })

    it('exports standard M3 Expressive option constants', () => {
        expect(ButtonGroupVariants).toEqual(['connected', 'standard'])
        expect(ButtonGroupSelectionModes).toEqual(['none', 'single', 'multiple'])
        expect(ButtonGroupSizes).toEqual(['extra-small', 'small', 'medium', 'large', 'extra-large'])
        expect(ButtonGroupShapes).toEqual(['round', 'square'])
        expect(ButtonGroupOrientations).toEqual(['horizontal', 'vertical'])
    })

    it('defines M3 Expressive spacing and shape tokens', () => {
        expect(StandardButtonGroupDefinition['enabled-extra-small-space-between']).toBe('18px')
        expect(StandardButtonGroupDefinition['enabled-small-space-between']).toBe('12px')
        expect(StandardButtonGroupDefinition['enabled-medium-space-between']).toBe('8px')
        expect(ConnectedButtonGroupDefinition['enabled-space-between']).toBe('2px')
        expect(ConnectedButtonGroupDefinition['enabled-extra-small-min-width']).toBe('48px')
        expect(ConnectedButtonGroupDefinition['enabled-small-min-width']).toBe('48px')
        expect(ConnectedButtonGroupDefinition['enabled-large-inner-shape-start-start']).toBe('16px')
        expect(ConnectedButtonGroupDefinition['enabled-extra-large-inner-shape-start-start']).toBe('20px')
    })
})
