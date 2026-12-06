/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

// Load `custom-elements.json` via Vite's eager raw glob so missing manifests
// produce `{}` instead of a compile-time crash, and Vite watches updates in dev.
const CemRawModules = import.meta.glob('../../../mdc/custom-elements.json', {
    eager: true,
    query: '?raw',
    import: 'default',
}) as Record<string, string>

// Raw TypeScript interface/type sources used solely at build time to resolve
// union type aliases (e.g. `SplitButtonVariant`) into selectable enum options.
const InterfaceRawModules = import.meta.glob(
    [
        '../../../mdc/src/components/*/*.interface.ts',
        '../../../mdc/src/components/*/types.ts',
        '../../../mdc/src/utils/adaptive/*.ts',
    ],
    {
        eager: true,
        query: '?raw',
        import: 'default',
    },
) as Record<string, string>

export interface CemLoadStatus {
    available: boolean
    error?: string
    schemaVersion?: string
    tagCount: number
}

export interface CemPropertyDoc {
    name: string
    attribute?: string
    type: string
    rawType?: string
    enumValues?: string[]
    default?: string
    description?: string
    isMixin: boolean
    inheritedFrom?: string
}

export interface CemEventDoc {
    name: string
    type: string
    description?: string
}

export interface CemSlotDoc {
    name: string
    description?: string
}

export interface CemCssPartDoc {
    name: string
    description?: string
}

export interface CemCssPropertyDoc {
    name: string
    default?: string
    description?: string
}

export interface CemTagDoc {
    tagName: string
    className: string
    modulePath: string
    summary?: string
    description?: string
    isPrimary: boolean
    properties: CemPropertyDoc[]
    events: CemEventDoc[]
    slots: CemSlotDoc[]
    cssParts: CemCssPartDoc[]
    cssProperties: CemCssPropertyDoc[]
}

interface RawCemType {
    text?: string
}

interface RawCemReference {
    name?: string
    module?: string
}

interface RawCemMember {
    kind?: string
    name?: string
    type?: RawCemType
    privacy?: string
    static?: boolean
    description?: string
    default?: string
    attribute?: string
    inheritedFrom?: RawCemReference
}

interface RawCemAttribute {
    name?: string
    fieldName?: string
    type?: RawCemType
    default?: string
    description?: string
    inheritedFrom?: RawCemReference
}

interface RawCemEvent {
    name?: string
    type?: RawCemType
    description?: string
}

interface RawCemSlot {
    name?: string
    description?: string
}

interface RawCemCssPart {
    name?: string
    description?: string
}

interface RawCemCssProperty {
    name?: string
    default?: string
    description?: string
}

interface RawCemDeclaration {
    kind?: string
    name?: string
    tagName?: string
    customElement?: boolean
    summary?: string
    description?: string
    type?: RawCemType
    default?: string
    members?: RawCemMember[]
    attributes?: RawCemAttribute[]
    events?: RawCemEvent[]
    slots?: RawCemSlot[]
    cssParts?: RawCemCssPart[]
    cssProperties?: RawCemCssProperty[]
}

interface RawCemModule {
    path?: string
    declarations?: RawCemDeclaration[]
}

interface RawCemManifest {
    schemaVersion?: string
    modules?: RawCemModule[]
}

const PrimaryTagOverrides: Record<string, string> = {
    dialog: 'mdc-basic-dialog',
    search: 'mdc-search-bar',
    toolbar: 'mdc-docked-toolbar',
}

const MixinPropNames = new Set([
    'ignoreGlobalConfig',
    'disableRipple',
    'disableRippleHoverStateLayer',
    'disableRippleFocusStateLayer',
    'disableRipplePressStateLayer',
    'rippleElement',
    'rippleHtmlFor',
    'rippleControl',
    'disableElevation',
    'focusRingShapeInherit',
    'focusRingInward',
    'focusRingDisabled',
    'focusRingAnimationDisabled',
    'focusRingPersistent',
    'focusRingElement',
    'focusRingHtmlFor',
    'focusRingControl',
])

const ComponentFolderRe = /^src\/components\/([^/]+)\//

function readRawCemText(): string | undefined {
    const entries = Object.values(CemRawModules)
    if (entries.length > 0 && entries[0]) {
        return entries[0]
    }
    return undefined
}

function buildTypeResolutionMaps(manifest: RawCemManifest): {
    cemVariables: Map<string, string>
    interfaceAliases: Map<string, string[]>
} {
    const cemVariables = new Map<string, string>()
    for (const mod of manifest.modules ?? []) {
        for (const decl of mod.declarations ?? []) {
            if (decl.kind === 'variable' && decl.name && decl.type?.text) {
                cemVariables.set(decl.name, decl.type.text)
            }
        }
    }

    const interfaceAliases = new Map<string, string[]>()
    const arrayMap = new Map<string, string[]>()

    for (const source of Object.values(InterfaceRawModules)) {
        // 1. `export const FooVariants = ['a', 'b'] as const`
        const constArrayRe = /export\s+const\s+([A-Za-z0-9_]+)\s*=\s*\[([\s\S]*?)\]\s*as\s+const/g
        for (const match of source.matchAll(constArrayRe)) {
            const values = extractQuotedLiterals(match[2])
            if (values.length > 0) {
                arrayMap.set(match[1], values)
            }
        }

        // 2. `export type FooVariant = (typeof FooVariants)[number]`
        const typeofIndexRe = /export\s+type\s+([A-Za-z0-9_]+)\s*=\s*\(typeof\s+([A-Za-z0-9_]+)\)\[number\]/g
        for (const match of source.matchAll(typeofIndexRe)) {
            const values = arrayMap.get(match[2])
            if (values) {
                interfaceAliases.set(match[1], values)
            }
        }

        // 3. `export const FooMode = { A: 'a', B: 'b' } as const`
        const constObjRe = /export\s+const\s+([A-Za-z0-9_]+)\s*=\s*\{([\s\S]*?)\}\s*(?:as\s+const)?/g
        for (const match of source.matchAll(constObjRe)) {
            const values = extractQuotedLiterals(match[2])
            if (values.length > 0) {
                interfaceAliases.set(match[1], values)
            }
        }

        // 4. `export type FooVariant = 'a' | 'b' | ...`
        const typeUnionRe = /export\s+type\s+([A-Za-z0-9_]+)\s*=\s*([^;\n]+)/g
        for (const match of source.matchAll(typeUnionRe)) {
            const rhs = match[2].trim()
            if (rhs.includes('|') || /^['"`]/.test(rhs)) {
                const values = extractUnionStringLiterals(rhs)
                if (values.length > 0) {
                    interfaceAliases.set(match[1], values)
                }
            }
        }
    }

    return { cemVariables, interfaceAliases }
}

function extractQuotedLiterals(text: string): string[] {
    const values: string[] = []
    const re = /['"]([^'"\n]+)['"]/g
    for (const match of text.matchAll(re)) {
        if (!values.includes(match[1])) {
            values.push(match[1])
        }
    }
    return values
}

function extractUnionStringLiterals(text: string): string[] {
    const parts = text.split('|').map((part) => part.trim())
    const values: string[] = []
    for (const part of parts) {
        const quoted = /^['"]([^'"]*)['"]$/.exec(part)
        if (quoted && quoted[1].length > 0 && !values.includes(quoted[1])) {
            values.push(quoted[1])
        }
    }
    return values
}

function resolveEnumValues(
    typeText: string | undefined,
    description: string | undefined,
    attributeName: string | undefined,
    cemVariables: Map<string, string>,
    interfaceAliases: Map<string, string[]>,
): { displayType: string; rawType?: string; enumValues?: string[] } {
    const trimmed = typeText?.trim() ?? ''

    // Case 1: Inline union of string literals e.g. `'filled' | 'outlined'`
    if (trimmed.includes('|') && /['"]/.test(trimmed)) {
        const literals = extractUnionStringLiterals(trimmed)
        if (literals.length >= 2) {
            return { displayType: trimmed, enumValues: literals }
        }
    }

    // Case 2: CEM field typed as `string` whose description lists the union literals
    if ((!trimmed || trimmed === 'string') && description && description.includes('|') && /'[^']+'/.test(description)) {
        const literals = extractUnionStringLiterals(description)
        if (literals.length >= 2) {
            return { displayType: literals.map((v) => `'${v}'`).join(' | '), enumValues: literals }
        }
    }

    // Strip `| undefined` / `| null` when resolving named alias e.g. `TabVariant | undefined`
    const baseIdentifier = trimmed
        .split('|')
        .map((s) => s.trim())
        .find((s) => s !== 'undefined' && s !== 'null' && /^[A-Z][A-Za-z0-9_]*$/.test(s))

    if (baseIdentifier) {
        const cemVarText = cemVariables.get(baseIdentifier)
        if (cemVarText) {
            const values = extractQuotedLiterals(cemVarText)
            if (values.length >= 2) {
                return {
                    displayType: values.map((v) => `'${v}'`).join(' | '),
                    rawType: trimmed,
                    enumValues: values,
                }
            }
        }
        const aliasValues = interfaceAliases.get(baseIdentifier)
        if (aliasValues && aliasValues.length >= 2) {
            return {
                displayType: aliasValues.map((v) => `'${v}'`).join(' | '),
                rawType: trimmed,
                enumValues: aliasValues,
            }
        }
    }

    const fallbackBoolean =
        !trimmed &&
        Boolean(
            attributeName &&
                (attributeName === 'disabled' ||
                    attributeName === 'ignore-global-config' ||
                    attributeName === 'focus-ring-disabled' ||
                    attributeName.startsWith('disable-')),
        )

    return { displayType: trimmed || (fallbackBoolean ? 'boolean' : 'unknown') }
}

function isMixinMember(memberName: string, inheritedFrom?: RawCemReference): boolean {
    if (MixinPropNames.has(memberName)) return true
    const mod = inheritedFrom?.module ?? ''
    return (
        mod.includes('/ripple/') ||
        mod.includes('/focus-ring/') ||
        mod.includes('/elevation/')
    )
}

function extractProperties(
    decl: RawCemDeclaration,
    cemVariables: Map<string, string>,
    interfaceAliases: Map<string, string[]>,
): CemPropertyDoc[] {
    const attrsByField = new Map<string, RawCemAttribute>()
    const attrsByName = new Map<string, RawCemAttribute>()
    for (const attr of decl.attributes ?? []) {
        if (attr.fieldName) attrsByField.set(attr.fieldName, attr)
        if (attr.name) attrsByName.set(attr.name, attr)
    }

    const byName = new Map<string, CemPropertyDoc>()

    for (const member of decl.members ?? []) {
        if (member.kind !== 'field' || member.static) continue
        const name = member.name?.trim()
        if (!name || name.startsWith('_') || name.startsWith('#')) continue
        if (member.privacy === 'private' || member.privacy === 'protected') continue

        const attr = attrsByField.get(name) ?? (member.attribute ? attrsByName.get(member.attribute) : undefined)
        const attrName = member.attribute ?? attr?.name
        const rawType = attr?.type?.text || member.type?.text
        const description = member.description || attr?.description
        const defaultValue = member.default ?? attr?.default
        const inheritedFrom = member.inheritedFrom ?? attr?.inheritedFrom
        const resolved = resolveEnumValues(rawType, description, attrName, cemVariables, interfaceAliases)

        byName.set(name, {
            name,
            attribute: attrName,
            type: resolved.displayType,
            rawType: resolved.rawType,
            enumValues: resolved.enumValues,
            default: defaultValue,
            description,
            isMixin: isMixinMember(name, inheritedFrom),
            inheritedFrom: inheritedFrom?.name,
        })
    }

    // Include any attribute whose backing field wasn't listed on `members`.
    for (const attr of decl.attributes ?? []) {
        const attrName = attr.name?.trim()
        if (!attrName) continue
        const propName = attr.fieldName?.trim() || attrName
        if (byName.has(propName)) continue
        const resolved = resolveEnumValues(attr.type?.text, attr.description, attrName, cemVariables, interfaceAliases)
        byName.set(propName, {
            name: propName,
            attribute: attrName,
            type: resolved.displayType,
            rawType: resolved.rawType,
            enumValues: resolved.enumValues,
            default: attr.default,
            description: attr.description,
            isMixin: isMixinMember(propName, attr.inheritedFrom),
            inheritedFrom: attr.inheritedFrom?.name,
        })
    }

    return [...byName.values()]
}

function normalizeEventKey(name: string): string {
    return name.toLowerCase().replace(/event$/, '').replace(/[^a-z0-9]/g, '')
}

function extractEvents(decl: RawCemDeclaration): CemEventDoc[] {
    const rawEvents = (decl.events ?? []).filter((ev): ev is RawCemEvent & { name: string } => Boolean(ev.name?.trim()))
    const lowercaseKeys = new Set(
        rawEvents
            .filter((ev) => !/^[A-Z][A-Za-z0-9]*Event$/.test(ev.name))
            .map((ev) => normalizeEventKey(ev.name)),
    )

    const seen = new Map<string, CemEventDoc>()
    for (const ev of rawEvents) {
        const name = ev.name.trim()
        // Drop redundant PascalCase `*Event` class entries when a kebab/lowercase event exists for it.
        if (/^[A-Z][A-Za-z0-9]*Event$/.test(name) && lowercaseKeys.has(normalizeEventKey(name))) {
            continue
        }
        const existing = seen.get(name)
        const type = ev.type?.text?.trim() || 'Event'
        if (!existing || (!existing.description && ev.description)) {
            seen.set(name, {
                name,
                type,
                description: ev.description?.trim() || existing?.description,
            })
        }
    }

    return [...seen.values()]
}

function extractSlots(decl: RawCemDeclaration): CemSlotDoc[] {
    const seen = new Map<string, CemSlotDoc>()
    for (const slot of decl.slots ?? []) {
        const name = slot.name ?? ''
        const existing = seen.get(name)
        if (!existing || (!existing.description && slot.description)) {
            seen.set(name, {
                name,
                description: slot.description?.trim() || existing?.description,
            })
        }
    }
    return [...seen.values()].sort((a, b) => {
        if (a.name === '' && b.name !== '') return -1
        if (a.name !== '' && b.name === '') return 1
        return a.name.localeCompare(b.name)
    })
}

function extractCssParts(decl: RawCemDeclaration): CemCssPartDoc[] {
    const seen = new Map<string, CemCssPartDoc>()
    for (const part of decl.cssParts ?? []) {
        const name = part.name?.trim()
        if (!name) continue
        const existing = seen.get(name)
        if (!existing || (!existing.description && part.description)) {
            seen.set(name, {
                name,
                description: part.description?.trim() || existing?.description,
            })
        }
    }
    return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))
}

function extractCssProperties(decl: RawCemDeclaration): CemCssPropertyDoc[] {
    const seen = new Map<string, CemCssPropertyDoc>()
    for (const prop of decl.cssProperties ?? []) {
        const name = prop.name?.trim()
        if (!name) continue
        if (!seen.has(name)) {
            seen.set(name, {
                name,
                default: prop.default?.trim(),
                description: prop.description?.trim(),
            })
        }
    }
    return [...seen.values()]
}

interface ParsedCemIndex {
    status: CemLoadStatus
    byFolder: Map<string, CemTagDoc[]>
}

function parseCemIndex(): ParsedCemIndex {
    const rawText = readRawCemText()
    if (!rawText) {
        const message =
            'packages/mdc/custom-elements.json was not found. Run `pnpm run build:cem` before building docs to populate API Reference tables and Playground controls.'
        console.warn(`[mdc-docs] ${message}`)
        return {
            status: { available: false, error: message, tagCount: 0 },
            byFolder: new Map(),
        }
    }

    let manifest: RawCemManifest
    try {
        manifest = JSON.parse(rawText) as RawCemManifest
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error)
        const message = `Failed to parse packages/mdc/custom-elements.json (${reason}). Re-run \`pnpm run build:cem\`.`
        console.warn(`[mdc-docs] ${message}`)
        return {
            status: { available: false, error: message, tagCount: 0 },
            byFolder: new Map(),
        }
    }

    const { cemVariables, interfaceAliases } = buildTypeResolutionMaps(manifest)
    const byFolder = new Map<string, CemTagDoc[]>()
    let tagCount = 0

    for (const mod of manifest.modules ?? []) {
        const modPath = mod.path ?? ''
        const folderMatch = ComponentFolderRe.exec(modPath)
        if (!folderMatch) continue
        const folder = folderMatch[1]
        const primaryTag = PrimaryTagOverrides[folder] ?? `mdc-${folder}`

        for (const decl of mod.declarations ?? []) {
            if (!decl.customElement || !decl.tagName) continue
            const tagName = decl.tagName.trim()
            if (!tagName) continue

            const tagDoc: CemTagDoc = {
                tagName,
                className: decl.name ?? tagName,
                modulePath: modPath,
                summary: decl.summary?.trim(),
                description: decl.description?.trim(),
                isPrimary: tagName === primaryTag,
                properties: extractProperties(decl, cemVariables, interfaceAliases),
                events: extractEvents(decl),
                slots: extractSlots(decl),
                cssParts: extractCssParts(decl),
                cssProperties: extractCssProperties(decl),
            }

            let bucket = byFolder.get(folder)
            if (!bucket) {
                bucket = []
                byFolder.set(folder, bucket)
            }
            bucket.push(tagDoc)
            tagCount += 1
        }
    }

    // Sort tags within each component folder so the primary tag comes first,
    // followed by related sub-tags in deterministic alphabetical order.
    for (const [folder, tags] of byFolder.entries()) {
        tags.sort((a, b) => {
            if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1
            return a.tagName.localeCompare(b.tagName)
        })
        if (tags.length > 0 && !tags.some((t) => t.isPrimary)) {
            tags[0].isPrimary = true
        }
        byFolder.set(folder, tags)
    }

    return {
        status: {
            available: true,
            schemaVersion: manifest.schemaVersion,
            tagCount,
        },
        byFolder,
    }
}

const CemIndex = parseCemIndex()

export function getCemStatus(): CemLoadStatus {
    return CemIndex.status
}

export function getCemTags(componentName: string): CemTagDoc[] {
    return CemIndex.byFolder.get(componentName) ?? []
}
