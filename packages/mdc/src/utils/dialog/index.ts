/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { isServer } from 'lit'
import '../../components/button/button'
import '../../components/dialog/basic-dialog'
import '../../components/text-field/text-field'
import type { BasicDialog } from '../../components/dialog/basic-dialog'
import { GlobalMDCContextProvider } from '../context-provider'
import { resolveComponentMessage } from '../i18n'
import type {
    AlertDialogOptions,
    ConfirmDialogOptions,
    DialogHelperOptions,
    PromptDialogOptions,
} from './dialog.interface'

export * from './dialog.interface'

const DefaultTitles = {
    Alert: 'Alert',
    Confirm: 'Confirm',
    Prompt: 'Prompt',
} as const

const assertBrowser = (): void => {
    if (isServer || typeof document === 'undefined' || !document.body) {
        throw new Error('Imperative dialog helpers require a browser document')
    }
}

const getDeepActiveElement = (): HTMLElement | null => {
    let active: Element | null = document.activeElement
    while (active?.shadowRoot?.activeElement) {
        active = active.shadowRoot.activeElement
    }
    return active instanceof HTMLElement ? active : null
}

const resolveCommonLabel = (key: 'ok' | 'cancel', explicit?: string): string => {
    const messages = GlobalMDCContextProvider.getConfig().messages
    return resolveComponentMessage('common', key)(messages)(explicit)
}

const mountDialog = (options: DialogHelperOptions) => {
    assertBrowser()
    const opener = getDeepActiveElement()
    const dialog = document.createElement('mdc-basic-dialog') as BasicDialog
    dialog.quick = options.quick ?? false
    dialog.locale = options.locale ?? ''
    return { dialog, opener }
}

const presentDialog = (dialog: BasicDialog): void => {
    document.body.appendChild(dialog)
}

const addHeading = (dialog: BasicDialog, text: string): void => {
    const heading = document.createElement('span')
    heading.slot = 'headline'
    heading.textContent = text
    dialog.appendChild(heading)
}

const addMessage = (dialog: BasicDialog, text: string): void => {
    const message = document.createElement('p')
    message.slot = 'content'
    message.textContent = text
    dialog.appendChild(message)
}

const addAction = (
    dialog: BasicDialog,
    value: string,
    label: string,
    variant: 'text' | 'filled',
    autofocus = false,
): HTMLElement => {
    const button = document.createElement('mdc-button')
    button.slot = 'actions'
    button.setAttribute('variant', variant)
    button.setAttribute('value', value)
    button.textContent = label
    if (autofocus) {
        button.setAttribute('autofocus', '')
    }
    button.addEventListener('click', () => {
        void dialog.close(value)
    })
    dialog.appendChild(button)
    return button
}

const waitForClose = (dialog: BasicDialog): Promise<void> => new Promise((resolve) => {
    dialog.addEventListener('closed', () => resolve(), { once: true })
})

const cleanupDialog = (dialog: BasicDialog, opener: HTMLElement | null): void => {
    dialog.remove()
    if (opener?.isConnected) {
        opener.focus({ preventScroll: true })
    }
}

/**
 * Shows a modal alert and resolves after the user acknowledges it.
 */
export async function alert(message: string, options: AlertDialogOptions = {}): Promise<void> {
    const { dialog, opener } = mountDialog(options)
    dialog.type = 'alert'
    addHeading(dialog, options.title ?? DefaultTitles.Alert)
    addMessage(dialog, message)
    addAction(
        dialog,
        'ok',
        resolveCommonLabel('ok', options.okLabel),
        'filled',
        true,
    )
    presentDialog(dialog)
    const closed = waitForClose(dialog)
    try {
        await dialog.show()
        await closed
    } finally {
        cleanupDialog(dialog, opener)
    }
}

/**
 * Shows a modal confirmation and resolves with the user's choice.
 */
export async function confirm(message: string, options: ConfirmDialogOptions = {}): Promise<boolean> {
    const { dialog, opener } = mountDialog(options)
    addHeading(dialog, options.title ?? DefaultTitles.Confirm)
    addMessage(dialog, message)
    addAction(
        dialog,
        'cancel',
        resolveCommonLabel('cancel', options.cancelLabel),
        'text',
    )
    addAction(
        dialog,
        'confirm',
        resolveCommonLabel('ok', options.confirmLabel),
        'filled',
        true,
    )
    presentDialog(dialog)
    const closed = waitForClose(dialog)
    try {
        await dialog.show()
        await closed
        return dialog.returnValue === 'confirm'
    } finally {
        cleanupDialog(dialog, opener)
    }
}

/**
 * Shows a modal prompt and resolves with the entered value, or `null` when cancelled.
 */
export async function prompt(message: string, options: PromptDialogOptions = {}): Promise<string | null> {
    const { dialog, opener } = mountDialog(options)
    addHeading(dialog, options.title ?? DefaultTitles.Prompt)
    addMessage(dialog, message)

    const field = document.createElement('mdc-text-field')
    field.slot = 'content'
    field.locale = options.locale ?? ''
    field.label = options.label ?? ''
    field.value = options.defaultValue ?? ''
    field.placeholder = options.placeholder ?? ''
    field.setAttribute('autofocus', '')
    field.addEventListener('keydown', (event: KeyboardEvent) => {
        if (event.key !== 'Enter' || event.isComposing) {
            return
        }
        event.preventDefault()
        void dialog.close('confirm')
    })
    dialog.appendChild(field)

    addAction(
        dialog,
        'cancel',
        resolveCommonLabel('cancel', options.cancelLabel),
        'text',
    )
    addAction(
        dialog,
        'confirm',
        resolveCommonLabel('ok', options.confirmLabel),
        'filled',
    )
    presentDialog(dialog)
    const closed = waitForClose(dialog)
    try {
        await dialog.show()
        await closed
        return dialog.returnValue === 'confirm' ? field.value : null
    } finally {
        cleanupDialog(dialog, opener)
    }
}
