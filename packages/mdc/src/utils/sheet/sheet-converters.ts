/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ComplexAttributeConverter } from 'lit'

/**
 * String-aware boolean attribute converter so `attr="false"` is honoured
 * (Lit's default boolean converter treats any present attribute as `true`).
 */
export const SheetBooleanAttributeConverter: ComplexAttributeConverter<boolean> = {
    fromAttribute: (value: string | null): boolean =>
        value !== null && value !== 'false',
    toAttribute: (value: boolean): string => (value ? '' : 'false'),
}
