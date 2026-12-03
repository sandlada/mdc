/**
 * @license
 * Copyright 2023 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { isServer, LitElement, type PropertyDeclaration } from 'lit'
import { property } from 'lit/decorators.js'
import { Internals, mixinElementInternals, type WithElementInternals } from '../behaviors/element-internals'
import { defineMixin, type MixinBase, type MixinReturn } from '../compose-mixin'

/**
 * A form-associated element.
 *
 * IMPORTANT: Requires declares for lit-analyzer
 * @example
 * ```ts
 * const base = mixinFormAssociated(LitElement)
 * class MyControl extends base {
 *   // Writable mixin properties for lit-html binding, needed for lit-analyzer
 *   declare disabled: boolean
 *   declare name: string
 * }
 * ```
 */
export interface FormAssociated {
    /**
     * The associated form element with which this element's value will submit.
     */
    readonly form: HTMLFormElement | null

    /**
     * The labels this element is associated with.
     */
    readonly labels: NodeList

    /**
     * The HTML name to use in form submission.
     */
    name: string

    /**
     * Whether or not the element is disabled.
     */
    disabled: boolean

    /**
     * Gets the current form value of a component.
     *
     * @return The current form value.
     */
    [GetFormValue](): FormValue | null

    /**
     * Gets the current form state of a component. Defaults to the component's
     * `[GetFormValue]`.
     *
     * Use this when the state of an element is different from its value, such as
     * checkboxes (internal boolean state and a user string value).
     *
     * @return The current form state, defaults to the form value.
     */
    [GetFormState](): FormValue | null

    /**
     * A callback for when a form component should be disabled or enabled. This
     * can be called in a variety of situations, such as disabled `<fieldset>`s.
     *
     * @param disabled Whether or not the form control should be disabled.
     */
    formDisabledCallback(disabled: boolean): void

    /**
     * A callback for when the form requests to reset its value. Typically, the
     * default value that is reset is represented in the attribute of an element.
     *
     * This means the attribute used for the value should not update as the value
     * changes. For example, a checkbox should not change its default `checked`
     * attribute when selected. Ensure form values do not reflect.
     */
    formResetCallback(): void

    /**
     * A callback for when the form restores the state of a component. For
     * example, when a page is reloaded or forms are autofilled.
     *
     * @param state The state to restore, or null to reset the form control's
     *     value.
     * @param reason The reason state was restored, either `'restore'` or
     *   `'autocomplete'`.
     */
    formStateRestoreCallback(
        state: FormRestoreState | null,
        reason: FormRestoreReason,
    ): void

    /**
     * An optional callback for when the associated form changes.
     *
     * @param form The new associated form, or `null` if there is none.
     */
    formAssociatedCallback?(form: HTMLFormElement | null): void
}

/**
 * The constructor of a `FormAssociated` element.
 */
export interface FormAssociatedConstructor {
    /**
     * Indicates that an element is participating in form association.
     */
    readonly formAssociated: true
}

/**
 * A symbol property to retrieve the form value for an element.
 */
export const GetFormValue = Symbol('getFormValue')

/**
 * A symbol property to retrieve the form state for an element.
 */
export const GetFormState = Symbol('getFormState')

/**
 * Reasons a form component's state can be restored.
 */
export const FormRestoreReasons = {
    Restore: 'restore',
    Autocomplete: 'autocomplete',
} as const

/**
 * The reason a form component is being restored for, either `'restore'` for
 * browser restoration or `'autocomplete'` for restoring user values.
 */
export type FormRestoreReason = (typeof FormRestoreReasons)[keyof typeof FormRestoreReasons]

/**
 * Mixes in form-associated behavior for a class. Automatically composes
 * `mixinElementInternals` so consumers do not need to list it separately.
 *
 * Implementing classes should provide a `[GetFormValue]` to return the current
 * value of the element, as well as reset and restore callbacks.
 *
 * @example
 * ```ts
 * const base = mixinFormAssociated(LitElement)
 *
 * class MyControl extends base {
 *   \@property()
 *   value = ''
 *
 *   override [GetFormValue]() {
 *     return this.value
 *   }
 *
 *   override formResetCallback() {
 *     const defaultValue = this.getAttribute('value') ?? ''
 *     this.value = defaultValue
 *   }
 *
 *   override formStateRestoreCallback(state: string) {
 *     this.value = state
 *   }
 * }
 * ```
 *
 * @param base The class to mix functionality into.
 * @return The provided class with `FormAssociated` mixed in.
 */
export const mixinFormAssociated = defineMixin<
    LitElement,
    FormAssociated & WithElementInternals,
    FormAssociatedConstructor
>(
    'FormAssociated',
    <T extends MixinBase<LitElement>>(
        base: T,
    ): MixinReturn<T, FormAssociated & WithElementInternals, FormAssociatedConstructor> => {
        const BaseWithInternals = mixinElementInternals(base)

        abstract class FormAssociatedElement
            extends BaseWithInternals
            implements FormAssociated
        {
            /** @nocollapse */
            static readonly formAssociated = true

            get form() {
                return this[Internals].form
            }

            get labels() {
                return this[Internals].labels
            }

            // Use @property for the `name` and `disabled` properties to add them to the
            // `observedAttributes` array and trigger `attributeChangedCallback()`.
            //
            // We don't use Lit's default getter/setter (`noAccessor: true`) because
            // the attributes need to be updated synchronously to work with synchronous
            // form APIs, and Lit updates attributes async by default.
            @property({ noAccessor: true })
            get name() {
                return this.getAttribute('name') ?? ''
            }
            set name(name: string) {
                // Note: setting name to null or empty does not remove the attribute.
                this.setAttribute('name', name)
                // We don't need to call `requestUpdate()` since it's called synchronously
                // in `attributeChangedCallback()`.
            }

            @property({ type: Boolean, noAccessor: true })
            get disabled() {
                return this.hasAttribute('disabled')
            }
            set disabled(disabled: boolean) {
                this.toggleAttribute('disabled', disabled)
                // We don't need to call `requestUpdate()` since it's called synchronously
                // in `attributeChangedCallback()`.
            }

            override attributeChangedCallback(
                name: string,
                old: string | null,
                value: string | null,
            ) {
                // Manually `requestUpdate()` for `name` and `disabled` when their
                // attribute or property changes.
                // The properties update their attributes, so this callback is invoked
                // immediately when the properties are set. We call `requestUpdate()` here
                // instead of letting Lit set the properties from the attribute change.
                // That would cause the properties to re-set the attribute and invoke this
                // callback again in a loop. This leads to stale state when Lit tries to
                // determine if a property changed or not.
                if (name === 'name' || name === 'disabled') {
                    // Disabled's value is only false if the attribute is missing and null.
                    const oldValue = name === 'disabled' ? old !== null : old
                    // Trigger a lit update when the attribute changes.
                    this.requestUpdate(name, oldValue)
                    return
                }

                super.attributeChangedCallback(name, old, value)
            }

            override requestUpdate(
                name?: PropertyKey,
                oldValue?: unknown,
                options?: PropertyDeclaration,
            ) {
                super.requestUpdate(name, oldValue, options)
                // If any properties change, update the form value, which may have changed
                // as well.
                // Update the form value synchronously in `requestUpdate()` rather than
                // `update()` or `updated()`, which are async. This is necessary to ensure
                // that form data is updated in time for synchronous event listeners.
                if (!isServer) {
                    this[Internals].setFormValue(this[GetFormValue](), this[GetFormState]())
                }
            }

            [GetFormValue](): FormValue | null {
                // Closure does not allow abstract symbol members, so a default
                // implementation is needed.
                throw new Error('Implement [GetFormValue]()')
            }

            [GetFormState](): FormValue | null {
                return this[GetFormValue]()
            }

            formDisabledCallback(disabled: boolean) {
                this.disabled = disabled
            }

            abstract formResetCallback(): void

            abstract formStateRestoreCallback(
                state: FormRestoreState | null,
                reason: FormRestoreReason,
            ): void
        }

        return FormAssociatedElement as unknown as MixinReturn<
            T,
            FormAssociated & WithElementInternals,
            FormAssociatedConstructor
        >
    },
)

/**
 * A value that can be provided for form submission and state.
 */
export type FormValue = File | string | FormData

/**
 * A value to be restored for a component's form value. If a component's form
 * state is a `FormData` object, its entry list of name and values will be
 * provided.
 */
export type FormRestoreState =
    | File
    | string
    | Array<[string, FormDataEntryValue]>
