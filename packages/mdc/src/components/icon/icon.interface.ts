/**
 * @license
 * Copyright 2025 Sandlada & Kai Orion
 * SPDX-License-Identifier: MIT
 */
import type { LitElement } from 'lit'

export const IconLoadEvent = 'load'
export const IconErrorEvent = 'error'

/**
 * Detail payload for the `'error'` event dispatched by `<mdc-icon>`.
 */
export interface IMDCIconErrorEventDetail {
    error: Error
}

/**
 * Maps an icon name within a registered library to an SVG URL (or `data:image/svg+xml` URL).
 */
export type IconLibraryResolver = (name: string) => string

/**
 * Optional callback invoked on a cloned, sanitized `<svg>` element before rendering.
 */
export type IconLibraryMutator = (svg: SVGElement) => void

/**
 * Configuration for a registered icon library.
 */
export interface IMDCIconLibrary {
    resolver: IconLibraryResolver
    mutator?: IconLibraryMutator
}

/**
 * MDC Icon Attributes
 */
export interface IMDCIconAttributes {
    name       : string | undefined
    src        : string | undefined
    library    : string | undefined
    autoMirror : boolean
    filled     : boolean
    weight     : number
    grade      : number
    opticalSize: number
}

/**
 * MDC Icon Events Map
 *
 * Both `'load'` and `'error'` match standard media element (`<img>`) semantics:
 * dispatched directly on the `<mdc-icon>` host element with
 * `{ bubbles: false, composed: false, cancelable: false }`.
 */
export interface IMDCIconEvents {
    'load' : Event
    'error': CustomEvent<IMDCIconErrorEventDetail>
}

/**
 * MDC Icon Element Interface
 */
export interface IMDCIcon extends LitElement, IMDCIconAttributes {}
