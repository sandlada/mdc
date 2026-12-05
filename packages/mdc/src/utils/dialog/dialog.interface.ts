/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

/** Shared options for imperative dialog helpers. */
export interface DialogHelperOptions {
    /** Visible dialog heading. */
    title?: string
    /** BCP-47 locale override passed to the dialog and its controls. */
    locale?: string
    /** Skips opening and closing animations. */
    quick?: boolean
}

/** Options for {@link alert}. */
export interface AlertDialogOptions extends DialogHelperOptions {
    /** Accessible acknowledgement button label. */
    okLabel?: string
}

/** Options for {@link confirm}. */
export interface ConfirmDialogOptions extends DialogHelperOptions {
    /** Accessible confirmation button label. */
    confirmLabel?: string
    /** Accessible cancellation button label. */
    cancelLabel?: string
}

/** Options for {@link prompt}. */
export interface PromptDialogOptions extends DialogHelperOptions {
    /** Initial value of the text field. */
    defaultValue?: string
    /** Persistent text field label. */
    label?: string
    /** Temporary text field hint. */
    placeholder?: string
    /** Accessible confirmation button label. */
    confirmLabel?: string
    /** Accessible cancellation button label. */
    cancelLabel?: string
}
