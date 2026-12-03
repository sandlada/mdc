/**
 * @license
 * Copyright 2025 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, expectTypeOf, it } from 'vitest'
import {
    AriaAttributes,
    AriaMetadataByAttribute,
    AriaMetadataByProperty,
    AriaProperties,
    AriaPropertyList,
    AriaRoleList,
    AriaRoles,
    ariaPropertyToAttribute,
    isAriaAttribute,
    isAriaProperty,
    isAriaRole,
    type AriaAttribute,
    type AriaMixinStrict,
    type AriaProperty,
    type AriaRole,
} from './aria'

// Independently derived from WAI-ARIA 1.2/1.3 / ARIAMixin (not from the implementation).
const Expected: Record<string, string> = {
    ariaAtomic: 'aria-atomic',
    ariaAutoComplete: 'aria-autocomplete',
    ariaBrailleLabel: 'aria-braillelabel',
    ariaBrailleRoleDescription: 'aria-brailleroledescription',
    ariaBusy: 'aria-busy',
    ariaChecked: 'aria-checked',
    ariaColCount: 'aria-colcount',
    ariaColIndex: 'aria-colindex',
    ariaColIndexText: 'aria-colindextext',
    ariaColSpan: 'aria-colspan',
    ariaCurrent: 'aria-current',
    ariaDescription: 'aria-description',
    ariaDisabled: 'aria-disabled',
    ariaExpanded: 'aria-expanded',
    ariaHasPopup: 'aria-haspopup',
    ariaHidden: 'aria-hidden',
    ariaInvalid: 'aria-invalid',
    ariaKeyShortcuts: 'aria-keyshortcuts',
    ariaLabel: 'aria-label',
    ariaLevel: 'aria-level',
    ariaLive: 'aria-live',
    ariaModal: 'aria-modal',
    ariaMultiLine: 'aria-multiline',
    ariaMultiSelectable: 'aria-multiselectable',
    ariaOrientation: 'aria-orientation',
    ariaPlaceholder: 'aria-placeholder',
    ariaPosInSet: 'aria-posinset',
    ariaPressed: 'aria-pressed',
    ariaReadOnly: 'aria-readonly',
    ariaRelevant: 'aria-relevant',
    ariaRequired: 'aria-required',
    ariaRoleDescription: 'aria-roledescription',
    ariaRowCount: 'aria-rowcount',
    ariaRowIndex: 'aria-rowindex',
    ariaRowIndexText: 'aria-rowindextext',
    ariaRowSpan: 'aria-rowspan',
    ariaSelected: 'aria-selected',
    ariaSetSize: 'aria-setsize',
    ariaSort: 'aria-sort',
    ariaValueMax: 'aria-valuemax',
    ariaValueMin: 'aria-valuemin',
    ariaValueNow: 'aria-valuenow',
    ariaValueText: 'aria-valuetext',
    role: 'role',
}

const ExpectedAria12Roles = [
    'blockquote',
    'caption',
    'code',
    'deletion',
    'emphasis',
    'generic',
    'insertion',
    'mark',
    'meter',
    'paragraph',
    'strong',
    'subscript',
    'suggestion',
    'superscript',
    'time',
] as const

describe('aria', () => {
    it('AriaPropertyList and AriaProperties cover exactly the expected properties', () => {
        expect([...AriaPropertyList].sort()).toEqual(Object.keys(Expected).sort())
        expect([...AriaProperties].sort()).toEqual(Object.keys(Expected).sort())
        expect(AriaProperties.size).toBe(AriaPropertyList.length)
    })

    it.each(Object.entries(Expected))('%s -> %s', (prop, attr) => {
        expect(ariaPropertyToAttribute(prop as AriaProperty)).toBe(attr)
    })

    it('ariaPropertyToAttribute throws on unknown or prototype-chain keys', () => {
        for (const bad of ['', 'ariaFoo', 'toString', 'constructor']) {
            expect(() => ariaPropertyToAttribute(bad as AriaProperty)).toThrow(
                /Unknown ARIA property/,
            )
        }
    })

    it('AriaAttributes has one attribute per property (no collisions)', () => {
        expect(AriaAttributes.size).toBe(AriaProperties.size)
        expect([...AriaAttributes].sort()).toEqual(Object.values(Expected).sort())
    })

    it('AriaMetadataByAttribute and AriaMetadataByProperty store precomputed metadata', () => {
        expect(AriaMetadataByAttribute.size).toBe(AriaPropertyList.length)
        expect(AriaMetadataByProperty.size).toBe(AriaPropertyList.length)

        expect(AriaMetadataByProperty.get('ariaHasPopup')).toEqual({
            property: 'ariaHasPopup',
            attribute: 'aria-haspopup',
            dataAttribute: 'data-aria-haspopup',
            dataProperty: 'ariaHaspopup',
        })
        expect(AriaMetadataByAttribute.get('aria-roledescription')).toEqual({
            property: 'ariaRoleDescription',
            attribute: 'aria-roledescription',
            dataAttribute: 'data-aria-roledescription',
            dataProperty: 'ariaRoledescription',
        })
        expect(AriaMetadataByProperty.get('role')).toEqual({
            property: 'role',
            attribute: 'role',
            dataAttribute: 'data-role',
            dataProperty: 'role',
        })
    })

    it('AriaRoleList is deduplicated and includes ARIA 1.2/1.3 roles', () => {
        expect(AriaRoles.size).toBe(AriaRoleList.length)
        expect(AriaRoleList.filter((r) => r === 'region')).toHaveLength(1)
        for (const role of ExpectedAria12Roles) {
            expect(AriaRoles.has(role)).toBe(true)
        }
    })

    it('isAriaAttribute accepts known attributes and rejects invalid ones', () => {
        for (const attr of Object.values(Expected)) {
            expect(isAriaAttribute(attr)).toBe(true)
        }
        for (const bad of [
            '',
            'aria-',
            'aria-foo',
            'ARIA-LABEL',
            'ariaLabel',
            'data-aria-label',
            'tabindex',
            'toString',
            'constructor',
        ]) {
            expect(isAriaAttribute(bad)).toBe(false)
        }
    })

    it('isAriaProperty accepts known properties and rejects invalid ones', () => {
        for (const prop of Object.keys(Expected)) {
            expect(isAriaProperty(prop)).toBe(true)
        }
        for (const bad of [
            '',
            'aria-label',
            'ariaFoo',
            'arialabel',
            'toString',
            'constructor',
        ]) {
            expect(isAriaProperty(bad)).toBe(false)
        }
    })

    it('isAriaRole accepts known roles and rejects invalid ones', () => {
        for (const role of [...ExpectedAria12Roles, 'button', 'region', 'doc-toc']) {
            expect(isAriaRole(role)).toBe(true)
        }
        for (const bad of ['', 'BUTTON', 'unknown-role', 'toString', 'constructor']) {
            expect(isAriaRole(bad)).toBe(false)
        }
    })

    it('AriaMixinStrict enforces strict ARIA 1.2/1.3 value types', () => {
        expectTypeOf<AriaMixinStrict['ariaChecked']>().toEqualTypeOf<
            'true' | 'false' | 'mixed' | null
        >()
        expectTypeOf<AriaMixinStrict['ariaPressed']>().toEqualTypeOf<
            'true' | 'false' | 'mixed' | null
        >()
        expectTypeOf<AriaMixinStrict['ariaInvalid']>().toEqualTypeOf<
            'true' | 'false' | 'grammar' | 'spelling' | null
        >()
        expectTypeOf<AriaMixinStrict['ariaBrailleLabel']>().toEqualTypeOf<string | null>()
        expectTypeOf<AriaMixinStrict['ariaBrailleRoleDescription']>().toEqualTypeOf<
            string | null
        >()
        expectTypeOf<AriaMixinStrict['ariaColIndexText']>().toEqualTypeOf<string | null>()
        expectTypeOf<AriaMixinStrict['ariaDescription']>().toEqualTypeOf<string | null>()
        expectTypeOf<AriaMixinStrict['ariaRelevant']>().toEqualTypeOf<string | null>()
        expectTypeOf<AriaMixinStrict['ariaRowIndexText']>().toEqualTypeOf<string | null>()
        expectTypeOf<AriaMixinStrict['role']>().toEqualTypeOf<AriaRole | null>()
        expectTypeOf<AriaAttribute>().toMatchTypeOf<string>()
    })
})
