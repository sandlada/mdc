/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach } from 'vitest'

const ValidityFlagKeys = [
    'badInput',
    'customError',
    'patternMismatch',
    'rangeOverflow',
    'rangeUnderflow',
    'stepMismatch',
    'tooLong',
    'tooShort',
    'typeMismatch',
    'valueMissing',
] as const

type ValidityFlagKey = (typeof ValidityFlagKeys)[number]

export interface StatefulValidityState extends ValidityState {
    badInput: boolean
    customError: boolean
    patternMismatch: boolean
    rangeOverflow: boolean
    rangeUnderflow: boolean
    stepMismatch: boolean
    tooLong: boolean
    tooShort: boolean
    typeMismatch: boolean
    valueMissing: boolean
    valid: boolean
}

export interface StatefulElementInternals extends ElementInternals {
    _formValue: File | string | FormData | null
    _formState: File | string | FormData | null
    _validity: StatefulValidityState
    _validationMessage: string
    _validityAnchor: HTMLElement | null
    readonly states: Set<string>
}

const CeGuardSymbol = Symbol.for('@sandlada/mdc/ce-create-element-guard')
const AttachedInternalsSymbol = Symbol.for('@sandlada/mdc/attached-internals-map')

type GlobalWithInternalsStore = typeof globalThis & {
    [AttachedInternalsSymbol]?: WeakMap<HTMLElement, StatefulElementInternals>
}

function getInternalsStore(): WeakMap<HTMLElement, StatefulElementInternals> {
    const storeHost = globalThis as GlobalWithInternalsStore
    if (!storeHost[AttachedInternalsSymbol]) {
        storeHost[AttachedInternalsSymbol] = new WeakMap<HTMLElement, StatefulElementInternals>()
    }
    return storeHost[AttachedInternalsSymbol]
}

/**
 * Returns the stateful fake `ElementInternals` attached to `element` if any,
 * without invoking `attachInternals()`.
 */
export function getAttachedInternals(element: HTMLElement): StatefulElementInternals | undefined {
    return getInternalsStore().get(element)
}

function createInitialValidity(): StatefulValidityState {
    return {
        badInput: false,
        customError: false,
        patternMismatch: false,
        rangeOverflow: false,
        rangeUnderflow: false,
        stepMismatch: false,
        tooLong: false,
        tooShort: false,
        typeMismatch: false,
        valueMissing: false,
        valid: true,
    }
}

function isElementFormAssociated(host: HTMLElement): boolean {
    const ctor = host.constructor as { formAssociated?: boolean }
    return ctor.formAssociated === true
}

function resolveAssociatedForm(host: HTMLElement): HTMLFormElement | null {
    if (!isElementFormAssociated(host)) {
        return null
    }
    const formAttr = host.getAttribute('form')
    if (formAttr !== null) {
        if (formAttr === '') return null
        const root = host.getRootNode()
        const candidate =
            root instanceof Document || root instanceof ShadowRoot
                ? root.getElementById(formAttr)
                : null
        return candidate instanceof HTMLFormElement ? candidate : null
    }
    return host.closest('form')
}

function isHostBarredFromValidation(host: HTMLElement): boolean {
    if (host.hasAttribute('disabled') || host.hasAttribute('readonly')) {
        return true
    }
    const disabledFieldset = host.closest('fieldset[disabled]')
    if (disabledFieldset) {
        const firstLegend = disabledFieldset.querySelector(':scope > legend')
        if (!firstLegend || !firstLegend.contains(host)) {
            return true
        }
    }
    const ctor = host.constructor as { formAssociated?: boolean }
    if ('formAssociated' in ctor) {
        return ctor.formAssociated !== true
    }
    return false
}

function createStatefulInternals(host: HTMLElement): StatefulElementInternals {
    const states = new Set<string>()
    const labels = [] as unknown as NodeListOf<HTMLLabelElement>
    const validity = createInitialValidity()

    const internals: StatefulElementInternals = {
        _formValue: null,
        _formState: null,
        _validity: validity,
        _validationMessage: '',
        _validityAnchor: null,
        get shadowRoot(): ShadowRoot | null {
            return host.shadowRoot
        },
        get form(): HTMLFormElement | null {
            return resolveAssociatedForm(host)
        },
        states: states as unknown as CustomStateSet & Set<string>,
        get validity(): StatefulValidityState {
            return internals._validity
        },
        get validationMessage(): string {
            return internals.willValidate ? internals._validationMessage : ''
        },
        get willValidate(): boolean {
            return !isHostBarredFromValidation(host)
        },
        labels,
        role: null,
        ariaAtomic: null,
        ariaAutoComplete: null,
        ariaBrailleLabel: null,
        ariaBrailleRoleDescription: null,
        ariaBusy: null,
        ariaChecked: null,
        ariaColCount: null,
        ariaColIndex: null,
        ariaColIndexText: null,
        ariaColSpan: null,
        ariaCurrent: null,
        ariaDescription: null,
        ariaDisabled: null,
        ariaExpanded: null,
        ariaHasPopup: null,
        ariaHidden: null,
        ariaInvalid: null,
        ariaKeyShortcuts: null,
        ariaLabel: null,
        ariaLevel: null,
        ariaLive: null,
        ariaModal: null,
        ariaMultiLine: null,
        ariaMultiSelectable: null,
        ariaOrientation: null,
        ariaOwnsElements: null,
        ariaPlaceholder: null,
        ariaPosInSet: null,
        ariaPressed: null,
        ariaReadOnly: null,
        ariaRelevant: null,
        ariaRequired: null,
        ariaRoleDescription: null,
        ariaRowCount: null,
        ariaRowIndex: null,
        ariaRowIndexText: null,
        ariaRowSpan: null,
        ariaSelected: null,
        ariaSetSize: null,
        ariaSort: null,
        ariaValueMax: null,
        ariaValueMin: null,
        ariaValueNow: null,
        ariaValueText: null,
        ariaActiveDescendantElement: null,
        ariaControlsElements: null,
        ariaDescribedByElements: null,
        ariaDetailsElements: null,
        ariaErrorMessageElements: null,
        ariaFlowToElements: null,
        ariaLabelledByElements: null,
        setFormValue(
            value: File | string | FormData | null,
            state?: File | string | FormData | null,
        ): void {
            internals._formValue = value ?? null
            internals._formState = state !== undefined ? (state ?? null) : (value ?? null)
        },
        setValidity(
            flags: ValidityStateFlags = {},
            message?: string,
            anchor?: HTMLElement,
        ): void {
            let hasError = false
            for (const key of ValidityFlagKeys) {
                const active = Boolean(flags[key as ValidityFlagKey])
                internals._validity[key] = active
                if (active) {
                    hasError = true
                }
            }
            internals._validity.valid = !hasError
            internals._validationMessage = hasError ? (message ?? '') : ''
            internals._validityAnchor = anchor ?? null
        },
        checkValidity(): boolean {
            if (!internals.willValidate || internals._validity.valid) {
                return true
            }
            host.dispatchEvent(new Event('invalid', { cancelable: true, bubbles: false }))
            return false
        },
        reportValidity(): boolean {
            if (!internals.willValidate || internals._validity.valid) {
                return true
            }
            host.dispatchEvent(new Event('invalid', { cancelable: true, bubbles: false }))
            return false
        },
    } as StatefulElementInternals

    return internals
}

if (typeof document !== 'undefined' && typeof customElements !== 'undefined') {
    const docRecord = document as Document & { [CeGuardSymbol]?: boolean }
    if (!docRecord[CeGuardSymbol]) {
        const originalCreateElement = document.createElement
        const guardedCreateElement = function (
            this: Document,
            tagName: string,
            options?: ElementCreationOptions,
        ): HTMLElement {
            const el = originalCreateElement.call(this, tagName, options)
            if (typeof tagName === 'string') {
                const normalizedTag = tagName.toLowerCase()
                if (normalizedTag.startsWith('mdc-') && customElements.get(normalizedTag)) {
                    if (el.attributes.length !== 0 || el.childNodes.length !== 0) {
                        throw new DOMException(
                            `Failed to construct 'HTMLElement': The result must not have attributes or children on '${tagName}'`,
                            'NotSupportedError',
                        )
                    }
                }
            }
            return el
        }
        document.createElement = guardedCreateElement as typeof document.createElement
        docRecord[CeGuardSymbol] = true
    }
}

if (typeof HTMLElement !== 'undefined' && !HTMLElement.prototype.attachInternals) {
    HTMLElement.prototype.attachInternals = function (this: HTMLElement): ElementInternals {
        const store = getInternalsStore()
        if (store.has(this)) {
            throw new DOMException(
                'ElementInternals for the specified element was already attached.',
                'NotSupportedError',
            )
        }
        const internals = createStatefulInternals(this)
        store.set(this, internals)
        return internals
    }
}

afterEach(() => {
    if (typeof document !== 'undefined') {
        document.body.innerHTML = ''
    }
})
