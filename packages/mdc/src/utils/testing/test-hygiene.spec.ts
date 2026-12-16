/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const SrcRoot = resolve(import.meta.dirname, '../..')
const SelfRelativePath = 'utils/testing/test-hygiene.spec.ts'

const ManualSlotchangeTotalCap = 10
const ManualSlotchangeFileCap = 3
const ManualSlotchangeBaseline: Readonly<Record<string, number>> = {
    'components/menu/menu.dom.spec.ts': 2,
    'components/on-this-page/on-this-page.dom.spec.ts': 3,
    'components/tabs/tabs.dom.spec.ts': 5,
}

const TypeofFunctionTotalCap = 16
const TypeofFunctionFileCap = 5
const TypeofFunctionBaseline: Readonly<Record<string, number>> = {
    'components/date-picker/date-picker.spec.ts': 4,
    'components/icon/icon.spec.ts': 1,
    'components/snackbar/snackbar.spec.ts': 8,
    'components/time-picker/time-picker.spec.ts': 2,
    'utils/context-provider/default-props-controller.dom.spec.ts': 1,
}

const AsUnknownAsTotalCap = 537
const AsUnknownAsFileCap = 103
const AsUnknownAsBaseline: Readonly<Record<string, number>> = {
    'components/accordion/accordion.spec.ts': 1,
    'components/appbar/appbar.spec.ts': 8,
    'components/avatar/avatar.spec.ts': 1,
    'components/backdrop/backdrop.dom.spec.ts': 3,
    'components/badge/badge.spec.ts': 2,
    'components/banner/banner.spec.ts': 1,
    'components/bottom-appbar/bottom-appbar.spec.ts': 1,
    'components/bottom-sheet/bottom-sheet.dom.spec.ts': 9,
    'components/bottom-sheet/bottom-sheet.spec.ts': 1,
    'components/breadcrumbs/breadcrumbs.spec.ts': 1,
    'components/button-group/button-group.spec.ts': 12,
    'components/button/button.spec.ts': 2,
    'components/carousel/carousel.dom.spec.ts': 1,
    'components/carousel/carousel.spec.ts': 3,
    'components/checkbox/checkbox.spec.ts': 1,
    'components/chip/chip.spec.ts': 11,
    'components/combobox/combobox.spec.ts': 8,
    'components/context-menu/context-menu.dom.spec.ts': 2,
    'components/date-picker/date-picker.spec.ts': 20,
    'components/dialog/dialog.spec.ts': 1,
    'components/draggable-modal/draggable-modal.spec.ts': 2,
    'components/empty-state/empty-state.spec.ts': 1,
    'components/fab/fab.spec.ts': 1,
    'components/field/field.spec.ts': 1,
    'components/focus-ring/focus-ring.spec.ts': 1,
    'components/icon-button/icon-button.spec.ts': 2,
    'components/icon/icon.dom.spec.ts': 9,
    'components/icon/icon.spec.ts': 5,
    'components/legacy-menu/internal/base-legacy-menu-item.spec.ts': 13,
    'components/legacy-menu/internal/base-legacy-menu-submenu.spec.ts': 19,
    'components/legacy-menu/internal/base-legacy-menu.spec.ts': 96,
    'components/legacy-menu/legacy-menu.dom.spec.ts': 1,
    'components/legacy-slider/legacy-slider.spec.ts': 1,
    'components/list/list-haptic.dom.spec.ts': 5,
    'components/list/list.spec.ts': 15,
    'components/menu/internal/base-menu-item.spec.ts': 14,
    'components/menu/internal/base-menu-submenu.spec.ts': 24,
    'components/menu/internal/base-menu.spec.ts': 44,
    'components/navigation-rail/navigation-rail.dom.spec.ts': 2,
    'components/navigation-tab/navigation-tab.spec.ts': 3,
    'components/pane-scaffold/pane-scaffold.dom.spec.ts': 3,
    'components/pane-scaffold/pane-scaffold.spec.ts': 1,
    'components/pull-to-refresh/pull-to-refresh.spec.ts': 1,
    'components/radio-button/radio-button.spec.ts': 1,
    'components/ripple/ripple.spec.ts': 7,
    'components/scaffold/scaffold.dom.spec.ts': 4,
    'components/scaffold/scaffold.spec.ts': 2,
    'components/search/search.spec.ts': 5,
    'components/segmented-button/segmented-button.spec.ts': 2,
    'components/select/select.spec.ts': 16,
    'components/side-sheet/side-sheet.dom.spec.ts': 2,
    'components/skeleton/skeleton.spec.ts': 1,
    'components/slider/slider.spec.ts': 3,
    'components/split-button/split-button.spec.ts': 1,
    'components/stepper/stepper.spec.ts': 1,
    'components/surface/surface.spec.ts': 2,
    'components/swipe-to-dismiss/swipe-to-dismiss.dom.spec.ts': 3,
    'components/switch/switch.spec.ts': 1,
    'components/tabs/tabs.spec.ts': 8,
    'components/text-field/text-field.spec.ts': 2,
    'components/time-picker/time-picker.spec.ts': 4,
    'components/toolbar/toolbar.spec.ts': 2,
    'components/tree-view/tree-view.spec.ts': 1,
    'utils/adaptive/adaptive-info-controller.dom.spec.ts': 4,
    'utils/aria/directive.dom.spec.ts': 5,
    'utils/attachment/attachable-controller.dom.spec.ts': 5,
    'utils/attachment/attachable-controller.property.spec.ts': 1,
    'utils/attachment/attachable-controller.spec.ts': 1,
    'utils/behaviors/validators/text-field-validator.spec.ts': 2,
    'utils/compose-mixin/compose-mixin.spec.ts': 7,
    'utils/context-provider/default-props-controller.dom.spec.ts': 1,
    'utils/edge-slide/edge-slide-controller.property.spec.ts': 2,
    'utils/edge-slide/edge-slide-controller.scroll.spec.ts': 2,
    'utils/edge-slide/edge-slide-controller.server.spec.ts': 1,
    'utils/edge-slide/edge-slide-controller.spec.ts': 3,
    'utils/expansion/expansion-controller.spec.ts': 1,
    'utils/form/form-submitter.spec.ts': 1,
    'utils/i18n/i18n.dom.spec.ts': 1,
    'utils/menu/menu-keyboard-controller.dom.spec.ts': 1,
    'utils/menu/menu-roving-tabindex-controller.dom.spec.ts': 1,
    'utils/menu/menu-submenu-group-controller.dom.spec.ts': 1,
    'utils/menu/menu-typeahead-controller.spec.ts': 2,
    'utils/motion/motion-scheme.spec.ts': 3,
    'utils/motion/motion.dom.spec.ts': 6,
    'utils/motion/presence-motion.spec.ts': 11,
    'utils/navigation/internal/base-navigation-container.spec.ts': 7,
    'utils/navigation/internal/navigation-event-controller.spec.ts': 1,
    'utils/navigation/navigation-state-store.spec.ts': 1,
    'utils/navigation/navigation.spec.ts': 1,
    'utils/overlay/overlay-css-animation-controller.dom.spec.ts': 4,
    'utils/overlay/overlay-dismissal-controllers.dom.spec.ts': 1,
    'utils/overlay/overlay-focus-return-controller.dom.spec.ts': 1,
    'utils/overlay/overlay-positioning-controller.dom.spec.ts': 1,
    'utils/overlay/overlay-presence-controller.dom.spec.ts': 10,
    'utils/overlay/overlay-top-layer-controller.dom.spec.ts': 1,
    'utils/overlay/overlay-tree-controller.dom.spec.ts': 1,
    'utils/sheet/sheet-animation.spec.ts': 4,
    'utils/sheet/sheet-drag-tracker.spec.ts': 3,
    'utils/style/density-components.dom.spec.ts': 1,
    'utils/style/expand-margin.spec.ts': 5,
    'utils/style/expand-padding.spec.ts': 5,
    'utils/style/expand-shape.spec.ts': 3,
    'utils/style/expand-typescale.spec.ts': 4,
}

interface SpecFileContent {
    readonly relPath: string
    readonly content: string
}

function collectSpecFiles(dir: string): SpecFileContent[] {
    const collected: SpecFileContent[] = []
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const fullPath = join(dir, entry.name)
        if (entry.isDirectory()) {
            collected.push(...collectSpecFiles(fullPath))
            continue
        }
        if (!entry.name.endsWith('.spec.ts')) {
            continue
        }
        const relPath = relative(SrcRoot, fullPath).replace(/\\/g, '/')
        if (relPath === SelfRelativePath) {
            continue
        }
        collected.push({
            relPath,
            content: readFileSync(fullPath, 'utf8'),
        })
    }
    return collected.sort((a, b) => a.relPath.localeCompare(b.relPath))
}

function measurePattern(
    files: ReadonlyArray<SpecFileContent>,
    pattern: RegExp,
): { total: number; perFile: Record<string, number> } {
    let total = 0
    const perFile: Record<string, number> = {}
    for (const file of files) {
        const matches = file.content.match(pattern)
        if (matches && matches.length > 0) {
            perFile[file.relPath] = matches.length
            total += matches.length
        }
    }
    return { total, perFile }
}

function assertRatchet(
    label: string,
    measured: { total: number; perFile: Record<string, number> },
    totalCap: number,
    fileCap: number,
    baseline: Readonly<Record<string, number>>,
): void {
    const newOffenders = Object.entries(measured.perFile)
        .filter(([file]) => !(file in baseline))
        .map(([file, count]) => `${file} (${count})`)

    expect(
        newOffenders,
        `${label}: new files are forbidden from introducing occurrences: ${newOffenders.join(', ')}`,
    ).toEqual([])

    const regressions = Object.entries(measured.perFile)
        .filter(([file, count]) => file in baseline && count > baseline[file])
        .map(([file, count]) => `${file}: ${count} > baseline ${baseline[file]}`)

    expect(
        regressions,
        `${label}: existing files exceeded baseline cap: ${regressions.join(', ')}`,
    ).toEqual([])

    expect(
        Object.keys(measured.perFile).length,
        `${label}: offending file count must not exceed ${fileCap}`,
    ).toBeLessThanOrEqual(fileCap)

    expect(
        measured.total,
        `${label}: total occurrences must not exceed ${totalCap}`,
    ).toBeLessThanOrEqual(totalCap)
}

describe('test-hygiene anti-cheating ratchet', () => {
    const specFiles = collectSpecFiles(SrcRoot)

    it('discovers spec files under src/', () => {
        expect(specFiles.length).toBeGreaterThan(100)
    })

    it('ratchets manual dispatchEvent(new Event("slotchange"))', () => {
        const measured = measurePattern(
            specFiles,
            /dispatchEvent\(\s*new\s+Event\(\s*['"]slotchange['"]\s*\)\s*\)/g,
        )
        assertRatchet(
            'manual slotchange dispatch',
            measured,
            ManualSlotchangeTotalCap,
            ManualSlotchangeFileCap,
            ManualSlotchangeBaseline,
        )
    })

    it('ratchets expect(typeof ...).toBe("function") tautological assertions', () => {
        const measured = measurePattern(
            specFiles,
            /expect\(\s*typeof\s+[^\n]+?\)\.toBe\(\s*['"]function['"]\s*\)/g,
        )
        assertRatchet(
            'expect(typeof ...).toBe("function")',
            measured,
            TypeofFunctionTotalCap,
            TypeofFunctionFileCap,
            TypeofFunctionBaseline,
        )
    })

    it('ratchets "as unknown as" double-casts with zero new offending files and per-file caps', () => {
        const measured = measurePattern(specFiles, /\bas\s+unknown\s+as\b/g)
        assertRatchet(
            'as unknown as',
            measured,
            AsUnknownAsTotalCap,
            AsUnknownAsFileCap,
            AsUnknownAsBaseline,
        )
    })
})
