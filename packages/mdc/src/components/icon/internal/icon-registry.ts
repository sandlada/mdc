/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { IMDCIconLibrary } from '../icon.interface'

export interface IconRegistryObserver {
    onIconLibraryChange(libraryName: string): void
}

const IconRegistry = new Map<string, IMDCIconLibrary>()
const RegistryObservers = new Set<IconRegistryObserver>()

function assertValidLibraryName(name: string): string {
    if (typeof name !== 'string' || name.trim().length === 0) {
        throw new Error('[mdc-icon] Icon library name must be a non-empty string.')
    }
    return name
}

function notifyRegistryObservers(libraryName: string): void {
    for (const observer of RegistryObservers) {
        observer.onIconLibraryChange(libraryName)
    }
}

/**
 * Registers an icon observer notified when libraries are added or removed.
 */
export function observeIconRegistry(observer: IconRegistryObserver): () => void {
    RegistryObservers.add(observer)
    return () => {
        RegistryObservers.delete(observer)
    }
}

/**
 * Registers a named icon library with a URL resolver and optional SVG mutator.
 *
 * Throws immediately if `name` is empty or `library.resolver` / `library.mutator`
 * have invalid types.
 */
export function registerIconLibrary(name: string, library: IMDCIconLibrary): void {
    const validName = assertValidLibraryName(name)

    if (!library || typeof library !== 'object') {
        throw new Error('[mdc-icon] Icon library definition must be a non-null object.')
    }
    if (typeof library.resolver !== 'function') {
        throw new Error('[mdc-icon] Icon library resolver must be a function.')
    }
    if (library.mutator !== undefined && typeof library.mutator !== 'function') {
        throw new Error('[mdc-icon] Icon library mutator must be a function when provided.')
    }

    IconRegistry.set(validName, Object.freeze({
        resolver: library.resolver,
        mutator: library.mutator,
    }))
    notifyRegistryObservers(validName)
}

/**
 * Removes a previously registered icon library by name.
 */
export function unregisterIconLibrary(name: string): boolean {
    const validName = assertValidLibraryName(name)
    const deleted = IconRegistry.delete(validName)
    if (deleted) {
        notifyRegistryObservers(validName)
    }
    return deleted
}

/**
 * Retrieves a registered icon library by name, or `undefined` if not registered.
 */
export function getIconLibrary(name: string): IMDCIconLibrary | undefined {
    const validName = assertValidLibraryName(name)
    return IconRegistry.get(validName)
}
