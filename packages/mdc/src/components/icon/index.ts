/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

export * from './icon'
export * from './icon.interface'
export * from './icon.definition'
export {
    registerIconLibrary,
    unregisterIconLibrary,
    getIconLibrary,
} from './internal/icon-registry'
