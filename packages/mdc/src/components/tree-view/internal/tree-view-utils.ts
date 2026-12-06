/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

export interface ITreeRecord {
    readonly key: string
    readonly parentKey: string | null
    readonly level: number
    readonly hasChildren: boolean
    readonly expanded: boolean
}

export interface ITreeSelectionOptions {
    readonly selectionMode: 'none' | 'single' | 'multiple'
    readonly selectionRequired: boolean
}

const getByKey = (records: readonly ITreeRecord[]) =>
    (key: string | null): ITreeRecord | undefined =>
        key === null ? undefined : records.find((record) => record.key === key)

/**
 * Returns records whose entire ancestor chain is expanded.
 */
export const getVisibleTreeRecords = (
    records: readonly ITreeRecord[],
): ITreeRecord[] => {
    const find = getByKey(records)
    return records.filter((record) => {
        let parent = find(record.parentKey)
        while (parent) {
            if (!parent.expanded) return false
            parent = find(parent.parentKey)
        }
        return true
    })
}

/**
 * Finds the next visible record index by direction, wrapping at both ends.
 */
export const findVisibleTreeIndex =
    (records: readonly ITreeRecord[]) =>
    (currentIndex: number, direction: 1 | -1): number => {
        const visibleRecords = getVisibleTreeRecords(records)
        if (visibleRecords.length === 0) return -1
        const safeIndex = Math.max(0, Math.min(visibleRecords.length - 1, currentIndex))
        return (safeIndex + direction + visibleRecords.length) % visibleRecords.length
    }

/**
 * Toggles a tree item key according to selection mode and required-selection rules.
 */
export const toggleTreeSelection =
    ({ selectionMode, selectionRequired }: ITreeSelectionOptions) =>
    (key: string, selectedKeys: readonly string[]): string[] => {
        if (selectionMode === 'none') return [...selectedKeys]
        if (selectionMode === 'single') {
            if (selectedKeys.includes(key)) {
                return selectionRequired ? [...selectedKeys] : []
            }
            return [key]
        }

        const next = selectedKeys.includes(key)
            ? selectedKeys.filter((selectedKey) => selectedKey !== key)
            : [...selectedKeys, key]
        return next.length === 0 && selectionRequired ? [...selectedKeys] : next
    }

/**
 * Returns the set of item keys that should remain visible for a filter:
 * every match, its ancestors, and its descendants.
 */
export const filterTreeKeys =
    (records: readonly ITreeRecord[]) =>
    (matches: (record: ITreeRecord) => boolean): Set<string> => {
        const find = getByKey(records)
        const visible = new Set<string>()
        const addAncestors = (record: ITreeRecord): void => {
            visible.add(record.key)
            const parent = find(record.parentKey)
            if (parent) addAncestors(parent)
        }
        const addDescendants = (parentKey: string): void => {
            for (const record of records) {
                if (record.parentKey !== parentKey) continue
                visible.add(record.key)
                addDescendants(record.key)
            }
        }

        for (const record of records) {
            if (!matches(record)) continue
            addAncestors(record)
            addDescendants(record.key)
        }
        return visible
    }
