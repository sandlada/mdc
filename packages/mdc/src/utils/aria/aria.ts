/**
 * @license
 * Copyright 2023 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

export const AriaPropertyList = [
    'ariaAtomic',
    'ariaAutoComplete',
    'ariaBrailleLabel',
    'ariaBrailleRoleDescription',
    'ariaBusy',
    'ariaChecked',
    'ariaColCount',
    'ariaColIndex',
    'ariaColIndexText',
    'ariaColSpan',
    'ariaCurrent',
    'ariaDescription',
    'ariaDisabled',
    'ariaExpanded',
    'ariaHasPopup',
    'ariaHidden',
    'ariaInvalid',
    'ariaKeyShortcuts',
    'ariaLabel',
    'ariaLevel',
    'ariaLive',
    'ariaModal',
    'ariaMultiLine',
    'ariaMultiSelectable',
    'ariaOrientation',
    'ariaPlaceholder',
    'ariaPosInSet',
    'ariaPressed',
    'ariaReadOnly',
    'ariaRelevant',
    'ariaRequired',
    'ariaRoleDescription',
    'ariaRowCount',
    'ariaRowIndex',
    'ariaRowIndexText',
    'ariaRowSpan',
    'ariaSelected',
    'ariaSetSize',
    'ariaSort',
    'ariaValueMax',
    'ariaValueMin',
    'ariaValueNow',
    'ariaValueText',
    'role',
] as const

export type AriaProperty = (typeof AriaPropertyList)[number]

// Converts an `ariaFoo` string type to an `aria-foo` string type.
type AriaPropertyToAttribute<K extends string> =
    K extends `aria${infer Suffix}`
        ? `aria-${Lowercase<Suffix>}`
        : K

export type AriaAttribute = AriaPropertyToAttribute<AriaProperty>

export interface AriaPropertyMeta {
    readonly property: AriaProperty
    readonly attribute: AriaAttribute
    readonly dataAttribute: `data-${AriaAttribute}`
    readonly dataProperty: string
}

function propertyToAttribute(property: AriaProperty): AriaAttribute {
    if (property === 'role') {
        return 'role'
    }
    return `aria-${property.slice(4).toLowerCase()}` as AriaAttribute
}

function attributeToDataProperty(attribute: AriaAttribute): string {
    if (attribute === 'role') {
        return 'role'
    }
    const suffix = attribute.slice(5)
    return `aria${suffix[0].toUpperCase()}${suffix.slice(1)}`
}

const MetadataEntries: readonly AriaPropertyMeta[] = AriaPropertyList.map((property) => {
    const attribute = propertyToAttribute(property)
    const dataAttribute = `data-${attribute}` as `data-${AriaAttribute}`
    const dataProperty = attributeToDataProperty(attribute)
    return {
        property,
        attribute,
        dataAttribute,
        dataProperty,
    }
})

export const AriaMetadataByAttribute: ReadonlyMap<AriaAttribute, AriaPropertyMeta> = new Map(
    MetadataEntries.map((meta) => [meta.attribute, meta]),
)

export const AriaMetadataByProperty: ReadonlyMap<AriaProperty, AriaPropertyMeta> = new Map(
    MetadataEntries.map((meta) => [meta.property, meta]),
)

export const AriaProperties: ReadonlySet<AriaProperty> = new Set(AriaPropertyList)

export const AriaAttributes: ReadonlySet<AriaAttribute> = new Set(
    AriaMetadataByAttribute.keys(),
)

export const AriaRoleList = [
    // Widget roles
    'alert',
    'alertdialog',
    'button',
    'checkbox',
    'dialog',
    'gridcell',
    'link',
    'log',
    'marquee',
    'menuitem',
    'menuitemcheckbox',
    'menuitemradio',
    'option',
    'progressbar',
    'radio',
    'scrollbar',
    'searchbox',
    'slider',
    'spinbutton',
    'status',
    'switch',
    'tab',
    'tabpanel',
    'textbox',
    'timer',
    'tooltip',
    'treeitem',
    // Composite widget roles
    'combobox',
    'grid',
    'listbox',
    'menu',
    'menubar',
    'radiogroup',
    'tablist',
    'tree',
    'treegrid',
    // Document structure roles
    'application',
    'article',
    'blockquote',
    'caption',
    'cell',
    'code',
    'columnheader',
    'definition',
    'deletion',
    'directory',
    'document',
    'emphasis',
    'feed',
    'figure',
    'generic',
    'group',
    'heading',
    'img',
    'insertion',
    'list',
    'listitem',
    'mark',
    'math',
    'meter',
    'none',
    'note',
    'paragraph',
    'presentation',
    'region',
    'row',
    'rowgroup',
    'rowheader',
    'separator',
    'strong',
    'subscript',
    'suggestion',
    'superscript',
    'table',
    'term',
    'text',
    'time',
    'toolbar',
    // Landmark roles
    'banner',
    'complementary',
    'contentinfo',
    'form',
    'main',
    'navigation',
    'search',
    // DPUB-ARIA roles
    'doc-abstract',
    'doc-acknowledgments',
    'doc-afterword',
    'doc-appendix',
    'doc-backlink',
    'doc-biblioentry',
    'doc-bibliography',
    'doc-biblioref',
    'doc-chapter',
    'doc-colophon',
    'doc-conclusion',
    'doc-cover',
    'doc-credit',
    'doc-credits',
    'doc-dedication',
    'doc-endnote',
    'doc-endnotes',
    'doc-epigraph',
    'doc-epilogue',
    'doc-errata',
    'doc-example',
    'doc-footnote',
    'doc-foreword',
    'doc-glossary',
    'doc-glossref',
    'doc-index',
    'doc-introduction',
    'doc-noteref',
    'doc-notice',
    'doc-pagebreak',
    'doc-pagelist',
    'doc-part',
    'doc-preface',
    'doc-prologue',
    'doc-pullquote',
    'doc-qna',
    'doc-subtitle',
    'doc-tip',
    'doc-toc',
] as const

export type AriaRole = (typeof AriaRoleList)[number]

export const AriaRoles: ReadonlySet<AriaRole> = new Set(AriaRoleList)

export function isAriaAttribute(value: string): value is AriaAttribute {
    return AriaAttributes.has(value as AriaAttribute)
}

export function isAriaProperty(value: string): value is AriaProperty {
    return AriaProperties.has(value as AriaProperty)
}

export function isAriaRole(value: string): value is AriaRole {
    return AriaRoles.has(value as AriaRole)
}

export function ariaPropertyToAttribute<K extends AriaProperty>(
    property: K,
): AriaPropertyToAttribute<K> {
    const meta = AriaMetadataByProperty.get(property)
    if (!meta) {
        throw new Error(`Unknown ARIA property: ${String(property)}`)
    }
    return meta.attribute as AriaPropertyToAttribute<K>
}

/**
 * An extension of `ARIAMixin` that enforces strict value types for aria
 * properties.
 *
 * This is needed for correct typing in render functions with lit analyzer.
 *
 * @example
 * render() {
 *   const {ariaLabel} = this as AriaMixinStrict;
 *   return html`
 *     <button aria-label=${ariaLabel || nothing}>
 *       <slot></slot>
 *     </button>
 *   `;
 * }
 */
export interface AriaMixinStrict extends ARIAMixin {
    ariaAtomic: 'true' | 'false' | null
    ariaAutoComplete: 'none' | 'inline' | 'list' | 'both' | null
    ariaBrailleLabel: string | null
    ariaBrailleRoleDescription: string | null
    ariaBusy: 'true' | 'false' | null
    ariaChecked: 'true' | 'false' | 'mixed' | null
    ariaColCount: `${number}` | null
    ariaColIndex: `${number}` | null
    ariaColIndexText: string | null
    ariaColSpan: `${number}` | null
    ariaCurrent:
        | 'page'
        | 'step'
        | 'location'
        | 'date'
        | 'time'
        | 'true'
        | 'false'
        | null
    ariaDescription: string | null
    ariaDisabled: 'true' | 'false' | null
    ariaExpanded: 'true' | 'false' | null
    ariaHasPopup:
        | 'false'
        | 'true'
        | 'menu'
        | 'listbox'
        | 'tree'
        | 'grid'
        | 'dialog'
        | null
    ariaHidden: 'true' | 'false' | null
    ariaInvalid: 'true' | 'false' | 'grammar' | 'spelling' | null
    ariaKeyShortcuts: string | null
    ariaLabel: string | null
    ariaLevel: `${number}` | null
    ariaLive: 'assertive' | 'off' | 'polite' | null
    ariaModal: 'true' | 'false' | null
    ariaMultiLine: 'true' | 'false' | null
    ariaMultiSelectable: 'true' | 'false' | null
    ariaOrientation: 'horizontal' | 'vertical' | 'undefined' | null
    ariaPlaceholder: string | null
    ariaPosInSet: `${number}` | null
    ariaPressed: 'true' | 'false' | 'mixed' | null
    ariaReadOnly: 'true' | 'false' | null
    ariaRelevant: string | null
    ariaRequired: 'true' | 'false' | null
    ariaRoleDescription: string | null
    ariaRowCount: `${number}` | null
    ariaRowIndex: `${number}` | null
    ariaRowIndexText: string | null
    ariaRowSpan: `${number}` | null
    ariaSelected: 'true' | 'false' | null
    ariaSetSize: `${number}` | null
    ariaSort: 'ascending' | 'descending' | 'none' | 'other' | null
    ariaValueMax: `${number}` | null
    ariaValueMin: `${number}` | null
    ariaValueNow: `${number}` | null
    ariaValueText: string | null
    role: AriaRole | null
}
