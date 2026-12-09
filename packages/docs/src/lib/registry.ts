/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { marked } from 'marked'
import { getCemStatus, getCemTags, type CemLoadStatus, type CemTagDoc } from './cem'
import { buildPlaygroundConfig, type PlaygroundConfig } from './playground-presets'

// Live registries derived from the library source. Vite re-transforms these
// modules when a matching file is added/removed, so new demos and components
// show up without editing anything here.
const ReadmeModules = import.meta.glob('../../../mdc/src/components/*/README.md', {
    query: '?raw',
    eager: true,
    import: 'default',
}) as Record<string, string>

const DemoModules = import.meta.glob('../../../mdc/src/components/*/demo/*.demo.html', {
    query: '?raw',
    eager: true,
    import: 'default',
}) as Record<string, string>

const ComponentDemoRe = /\/components\/([^/]+)\/demo\/([^/]+)$/
const ComponentReadmeRe = /\/components\/([^/]+)\/README\.md$/

export type { CemLoadStatus, CemTagDoc } from './cem'
export type { PlaygroundConfig, PlaygroundControl } from './playground-presets'
export { getCemStatus }

export interface ComponentEntry {
    /** kebab-case folder name, e.g. `button`. */
    name: string
    /** human-readable label, e.g. `Button`. */
    label: string
    /** rendered README HTML (empty when the component has no README). */
    readmeHtml: string
    /** Custom Elements Manifest declarations associated with this component. */
    tags: CemTagDoc[]
    /** Primary tag name (e.g. `mdc-button` or `mdc-basic-dialog`). */
    primaryTag: string
    /** CEM-derived interactive playground metadata & preset. */
    playgroundConfig: PlaygroundConfig | null
}

const DemosByComponent = new Map<string, Record<string, string>>()
for (const [key, html] of Object.entries(DemoModules)) {
    const match = ComponentDemoRe.exec(key)
    if (!match) continue
    const component = match[1]
    const file = match[2]
    let bucket = DemosByComponent.get(component)
    if (!bucket) {
        bucket = {}
        DemosByComponent.set(component, bucket)
    }
    bucket[file] = html
}

const ReadmesByComponent = new Map<string, string>()
for (const [key, markdown] of Object.entries(ReadmeModules)) {
    const name = ComponentReadmeRe.exec(key)?.[1]
    if (name) ReadmesByComponent.set(name, markdown)
}

function titleCase(value: string): string {
    return value
        .split('-')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')
}

/** `badge.interval.demo.html` -> `Interval`. */
export function demoLabel(file: string): string {
    const base = file.replace(/\.demo\.html$/, '').replace(/^[^.]+\./, '')
    return base
        .split(/[.-]/)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')
}

function renderMarkdown(markdown: string): string {
    // Drop the leading `# Title` heading - the page already renders the title.
    const body = markdown.replace(/^#\s+.*\r?\n/, '')
    return marked.parse(body, { async: false }) as string
}

export const BaseComponentOrder = [
    'divider',
    'elevation',
    'focus-ring',
    'ripple',
    'badge',
    'icon',
    'typography',
] as const

export const XrComponentOrder = [
    'spatial-panel',
] as const

const AllComponents: ComponentEntry[] = [...DemosByComponent.keys()]
    .sort()
    .map((name) => {
        const label = titleCase(name)
        const markdown = ReadmesByComponent.get(name) ?? ''
        const tags = getCemTags(name)
        const primaryTag = tags.find((t) => t.isPrimary)?.tagName ?? tags[0]?.tagName ?? `mdc-${name}`
        const demoHtmls = Object.values(DemosByComponent.get(name) ?? {})
        return {
            name,
            label,
            readmeHtml: markdown ? renderMarkdown(markdown) : '',
            tags,
            primaryTag,
            playgroundConfig: buildPlaygroundConfig(name, label, tags, demoHtmls),
        }
    })

const ByName = new Map(AllComponents.map((entry) => [entry.name, entry]))
const BaseSet = new Set<string>(BaseComponentOrder)
const XrSet = new Set<string>(XrComponentOrder)

export const Components = AllComponents

export const BaseComponents = BaseComponentOrder
    .map((name) => ByName.get(name))
    .filter((entry): entry is ComponentEntry => entry !== undefined)

export const XrComponents = XrComponentOrder
    .map((name) => ByName.get(name))
    .filter((entry): entry is ComponentEntry => entry !== undefined)

export const RegularComponents = AllComponents.filter((entry) => !BaseSet.has(entry.name) && !XrSet.has(entry.name))

const ComponentFamilies = [
    { Id: 'navigation', Label: 'Navigation', Members: ['navigation-bar', 'navigation-drawer', 'navigation-rail', 'navigation-suite', 'navigation-tab'] },
    { Id: 'app-bars', Label: 'App Bars', Members: ['appbar', 'bottom-appbar'] },
    { Id: 'buttons', Label: 'Buttons', Members: ['button', 'button-group', 'icon-button', 'segmented-button', 'split-button'] },
    { Id: 'fabs', Label: 'FABs', Members: ['fab', 'fab-menu'] },
    { Id: 'menus', Label: 'Menus', Members: ['context-menu', 'legacy-menu', 'menu'] },
    { Id: 'sheets', Label: 'Sheets', Members: ['bottom-sheet', 'side-sheet'] },
    { Id: 'scaffolds', Label: 'Scaffolds', Members: ['pane-scaffold', 'scaffold'] },
    { Id: 'sliders', Label: 'Sliders', Members: ['legacy-slider', 'slider'] },
    { Id: 'progress-indicators', Label: 'Progress Indicators', Members: ['expressive-progress-indicator', 'progress-indicator', 'wavy-progress-indicator'] },
    { Id: 'tooltips', Label: 'Tooltips', Members: ['tooltip', 'tooltip-box'] },
] as const

export interface ComponentGroup {
    id: string
    label: string
    entries: ComponentEntry[]
}

const Groups = ComponentFamilies.map(({ Id, Label, Members }) => {
    const members = new Set<string>(Members)
    return { id: Id, label: Label, entries: RegularComponents.filter((entry) => members.has(entry.name)) }
}).filter(({ entries }) => entries.length > 1)

export const ComponentGroupByName = new Map(
    Groups.flatMap((group) => group.entries.map((entry) => [entry.name, group] as const)),
)

export const ComponentNavigation = RegularComponents.flatMap<ComponentEntry | ComponentGroup>((entry) => {
    const group = ComponentGroupByName.get(entry.name)
    if (group === undefined) return [entry]
    return group.entries[0] === entry ? [group] : []
})

export function getComponent(name: string): ComponentEntry | undefined {
    return ByName.get(name)
}

export function listDemos(component: string): string[] {
    const bucket = DemosByComponent.get(component)
    return bucket ? Object.keys(bucket).sort() : []
}

export function getDemo(component: string, file: string): string {
    return DemosByComponent.get(component)?.[file] ?? ''
}
