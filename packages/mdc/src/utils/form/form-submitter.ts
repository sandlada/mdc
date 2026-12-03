/**
 * @license
 * Copyright 2023 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { isServer, LitElement } from 'lit'
import { property } from 'lit/decorators.js'
import { Internals, mixinElementInternals, type WithElementInternals } from '../behaviors/element-internals'
import { defineMixin, type MixinBase, type MixinReturn } from '../compose-mixin'
import { onAfterDispatch } from '../event'

/**
 * Form submission behavior types for a `FormSubmitter` element.
 */
export const FormSubmitterTypes = {
    Submit: 'submit',
    Reset: 'reset',
    Button: 'button',
} as const

/**
 * A string indicating the form submission behavior of the element.
 *
 * - submit: The element submits the form. This is the default value if the
 * attribute is not specified, or if it is dynamically changed to an empty or
 * invalid value.
 * - reset: The element resets the form.
 * - button: The element does nothing.
 */
export type FormSubmitterType = (typeof FormSubmitterTypes)[keyof typeof FormSubmitterTypes]

/**
 * An element that can submit or reset a `<form>`, similar to
 * `<button type="submit">`.
 */
export interface FormSubmitter {
    /**
     * The associated form element with which this element will interact.
     */
    readonly form: HTMLFormElement | null

    /**
     * The labels this element is associated with.
     */
    readonly labels: NodeList

    /**
     * The HTML name to use in form submission. When combined with a `value`, the
     * submitting button's name/value will be added to the form.
     */
    name: string

    /**
     * Whether or not the element is disabled.
     */
    disabled: boolean

    /**
     * A string indicating the form submission behavior of the element.
     *
     * - submit: The element submits the form. This is the default value if the
     * attribute is not specified, or if it is dynamically changed to an empty or
     * invalid value.
     * - reset: The element resets the form.
     * - button: The element does nothing.
     */
    type: FormSubmitterType

    /**
     * The value of the button. When combined with a `name`, the submitting
     * button's name/value will be added to the form.
     */
    value: string

    /**
     * A callback for when a form component should be disabled or enabled.
     *
     * @param disabled Whether or not the form control should be disabled.
     */
    formDisabledCallback(disabled: boolean): void
}

/**
 * The constructor of a `FormSubmitter` element.
 */
export interface FormSubmitterConstructor {
    /**
     * Indicates that an element is participating in form association.
     */
    readonly formAssociated: true
}

/**
 * Mixes in form submission and reset behavior for a class. Automatically
 * composes `mixinElementInternals` so consumers do not need to list it
 * separately.
 *
 * Attaches a synchronous post-bubbling click handler via `onAfterDispatch` to
 * submit or reset the associated `<form>` when not default-prevented or
 * disabled.
 *
 * @param base The class to mix functionality into.
 * @return The provided class with `FormSubmitter` mixed in.
 */
export const mixinFormSubmitter = defineMixin<
    LitElement,
    FormSubmitter & WithElementInternals,
    FormSubmitterConstructor
>(
    'FormSubmitter',
    <T extends MixinBase<LitElement>>(
        base: T,
    ): MixinReturn<T, FormSubmitter & WithElementInternals, FormSubmitterConstructor> => {
        const BaseWithInternals = mixinElementInternals(base)

        abstract class FormSubmitterElement
            extends BaseWithInternals
            implements FormSubmitter
        {
            /** @nocollapse */
            static readonly formAssociated = true

            constructor(...args: any[]) {
                super(...(args as ConstructorParameters<T>))
                if (!isServer) {
                    onAfterDispatch(this, 'click', (event) => {
                        if (
                            event.defaultPrevented ||
                            this.disabled ||
                            ('softDisabled' in this && this.softDisabled)
                        ) {
                            return
                        }

                        const { form } = this[Internals]
                        const { type } = this
                        if (!form || type === FormSubmitterTypes.Button) {
                            return
                        }

                        if (type === FormSubmitterTypes.Reset) {
                            form.reset()
                            return
                        }

                        // form.requestSubmit(submitter) does not work with form associated
                        // custom elements. This patches the dispatched submit event to add
                        // the correct `submitter`.
                        // See https://github.com/WICG/webcomponents/issues/814
                        const controller = new AbortController()
                        form.addEventListener(
                            'submit',
                            (submitEvent) => {
                                Object.defineProperty(submitEvent, 'submitter', {
                                    configurable: true,
                                    enumerable: true,
                                    get: () => this,
                                })
                            },
                            { capture: true, once: true, signal: controller.signal },
                        )

                        try {
                            this[Internals].setFormValue(this.value)
                            form.requestSubmit()
                        } finally {
                            controller.abort()
                            this[Internals].setFormValue(null)
                        }
                    })
                }
            }

            get form() {
                return this[Internals].form
            }

            get labels() {
                return this[Internals].labels
            }

            @property({ noAccessor: true })
            get name() {
                return this.getAttribute('name') ?? ''
            }
            set name(name: string) {
                this.setAttribute('name', name)
            }

            @property({ type: Boolean, noAccessor: true })
            get disabled() {
                return this.hasAttribute('disabled')
            }
            set disabled(disabled: boolean) {
                this.toggleAttribute('disabled', disabled)
            }

            @property()
            type: FormSubmitterType = FormSubmitterTypes.Submit

            @property()
            value = ''

            override attributeChangedCallback(
                name: string,
                old: string | null,
                value: string | null,
            ) {
                if (name === 'name' || name === 'disabled') {
                    const oldValue = name === 'disabled' ? old !== null : old
                    this.requestUpdate(name, oldValue)
                    return
                }

                super.attributeChangedCallback(name, old, value)
            }

            formDisabledCallback(disabled: boolean) {
                this.disabled = disabled
            }
        }

        return FormSubmitterElement as unknown as MixinReturn<
            T,
            FormSubmitter & WithElementInternals,
            FormSubmitterConstructor
        >
    },
)
