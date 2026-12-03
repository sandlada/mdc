/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { nothing } from 'lit'
import {
    Directive,
    directive,
    PartType,
    type ElementPart,
    type PartInfo,
} from 'lit/directive.js'
import {
    AriaMetadataByProperty,
    type AriaMixinStrict,
    type AriaProperty,
} from './aria'

class DelegateAriaDirective extends Directive {
    constructor(partInfo: PartInfo) {
        super(partInfo)
        if (partInfo.type !== PartType.ELEMENT) {
            throw new Error(
                'delegateAria directive must be used on an element part',
            )
        }
    }

    render(
        _source: AriaMixinStrict,
        _properties: readonly AriaProperty[],
    ): typeof nothing {
        return nothing
    }

    override update(
        part: ElementPart,
        [source, properties]: [AriaMixinStrict, readonly AriaProperty[]],
    ): typeof nothing {
        const { element } = part
        for (const property of properties) {
            const meta = AriaMetadataByProperty.get(property)
            if (!meta) {
                throw new Error(`Unknown ARIA property: ${String(property)}`)
            }
            const value = source[property]
            if (value === null || value === undefined) {
                if (element.hasAttribute(meta.attribute)) {
                    element.removeAttribute(meta.attribute)
                }
            } else {
                const stringValue = String(value)
                if (element.getAttribute(meta.attribute) !== stringValue) {
                    element.setAttribute(meta.attribute, stringValue)
                }
            }
        }
        return nothing
    }
}

/**
 * Lit element directive that forwards non-null delegated ARIA attributes from
 * `source` onto the target element and removes null ones.
 *
 * @param source The host or object implementing `AriaMixinStrict`.
 * @param properties The list of ARIA properties to forward.
 */
export const delegateAria = directive(DelegateAriaDirective)

/**
 * Synchronizes `target.ariaLabelledByElements` with a `NodeList` of label
 * elements when no explicit label string is provided.
 *
 * @param target The target element whose `ariaLabelledByElements` is updated.
 * @param labels The label nodes (e.g. from `ElementInternals.labels`).
 * @param explicitLabel An explicit label (e.g. `ariaLabel`); when truthy, `ariaLabelledByElements` is cleared to `null`.
 */
export function syncAriaLabelledBy(
    target: Element | null,
    labels: NodeList | null | undefined,
    explicitLabel?: string | null,
): void {
    if (!target) {
        return
    }
    target.ariaLabelledByElements =
        !explicitLabel && labels?.length
            ? Array.from(labels).filter(
                  (label): label is Element => label instanceof Element,
              )
            : null
}
