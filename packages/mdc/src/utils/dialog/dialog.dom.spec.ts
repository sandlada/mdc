// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it } from 'vitest'
import type { BasicDialog } from '../../components/dialog/basic-dialog'
import { alert, confirm, prompt } from './index'

const Dialogs = () => Array.from(document.querySelectorAll<BasicDialog>('mdc-basic-dialog'))

const getDialog = (): BasicDialog => {
    const dialog = Dialogs()[0]
    if (!dialog) {
        throw new Error('Expected an imperative dialog to be mounted')
    }
    return dialog
}

const waitForOpen = async (dialog: BasicDialog): Promise<void> => {
    if (dialog.open) {
        return
    }
    await new Promise<void>((resolve) => {
        dialog.addEventListener('opened', () => resolve(), { once: true })
    })
}

const clickAction = (dialog: BasicDialog, value: string): void => {
    const button = Array.from(dialog.querySelectorAll('mdc-button'))
        .find((candidate) => candidate.getAttribute('value') === value)
    if (!button) {
        throw new Error(`Expected dialog action "${value}"`)
    }
    button.click()
}

afterEach(() => {
    for (const dialog of Dialogs()) {
        dialog.remove()
    }
    document.body.innerHTML = ''
})

describe('imperative dialog helpers', () => {
    it('alert resolves after acknowledgement, cleans up, and restores focus', async () => {
        const opener = document.createElement('button')
        opener.textContent = 'Open'
        document.body.appendChild(opener)
        opener.focus()

        const result = alert('Saved', { quick: true })
        const dialog = getDialog()
        await waitForOpen(dialog)

        expect(dialog.open).toBe(true)
        expect(dialog.type).toBe('alert')
        expect(dialog.querySelector('[slot="content"]')?.textContent).toContain('Saved')

        clickAction(dialog, 'ok')
        await expect(result).resolves.toBeUndefined()
        expect(dialog.isConnected).toBe(false)
        expect(document.activeElement).toBe(opener)
    })

    it('confirm resolves true for confirmation and false for cancellation', async () => {
        const accepted = confirm('Continue?', { quick: true })
        const acceptedDialog = getDialog()
        await waitForOpen(acceptedDialog)
        clickAction(acceptedDialog, 'confirm')
        await expect(accepted).resolves.toBe(true)

        const cancelled = confirm('Continue?', { quick: true })
        const cancelledDialog = getDialog()
        await waitForOpen(cancelledDialog)
        clickAction(cancelledDialog, 'cancel')
        await expect(cancelled).resolves.toBe(false)
    })

    it('prompt returns the entered value on submit and null on cancellation', async () => {
        const submitted = prompt('Name', { defaultValue: 'Kai', quick: true })
        const submittedDialog = getDialog()
        await waitForOpen(submittedDialog)
        const field = submittedDialog.querySelector('mdc-text-field')
        if (!field) {
            throw new Error('Expected prompt text field')
        }
        field.value = 'Sandlada'
        clickAction(submittedDialog, 'confirm')
        await expect(submitted).resolves.toBe('Sandlada')

        const cancelled = prompt('Name', { quick: true })
        const cancelledDialog = getDialog()
        await waitForOpen(cancelledDialog)
        clickAction(cancelledDialog, 'cancel')
        await expect(cancelled).resolves.toBeNull()
    })

    it('prompt submits with Enter and dismisses with Escape', async () => {
        const submitted = prompt('Name', { defaultValue: 'Kai', quick: true })
        const submittedDialog = getDialog()
        await waitForOpen(submittedDialog)
        const field = submittedDialog.querySelector('mdc-text-field')
        if (!field) {
            throw new Error('Expected prompt text field')
        }
        field.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            composed: true,
            cancelable: true,
        }))
        await expect(submitted).resolves.toBe('Kai')

        const cancelled = prompt('Name', { quick: true })
        const cancelledDialog = getDialog()
        await waitForOpen(cancelledDialog)
        const nativeDialog = cancelledDialog.shadowRoot?.querySelector('dialog')
        nativeDialog?.dispatchEvent(new Event('cancel', { cancelable: true }))
        await expect(cancelled).resolves.toBeNull()
    })
})
