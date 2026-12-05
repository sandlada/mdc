// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it } from 'vitest'
import type { MDCSnackbarHost } from '../../components/snackbar/snackbar-host'
import { SnackbarResult } from '../../components/snackbar/snackbar.interface'
import { showSnackbar } from './index'

const getHost = (): MDCSnackbarHost => {
    const host = document.querySelector<MDCSnackbarHost>('mdc-snackbar-host')
    if (!host) {
        throw new Error('Expected a snackbar host')
    }
    return host
}

afterEach(() => {
    document.querySelectorAll('mdc-snackbar-host').forEach((host) => host.remove())
})

describe('showSnackbar', () => {
    it('lazily mounts a host and resolves when the snackbar is dismissed', async () => {
        const result = showSnackbar({ message: 'Saved', duration: 'indefinite' })
        const host = getHost()
        await host.updateComplete

        expect(host.isConnected).toBe(true)
        expect(host.shadowRoot?.textContent).toContain('Saved')

        host.dismissCurrent()
        await expect(result).resolves.toBe(SnackbarResult.Dismiss)
    })

    it('reuses an existing host instead of mounting another one', async () => {
        const host = document.createElement('mdc-snackbar-host') as MDCSnackbarHost
        document.body.appendChild(host)
        await host.updateComplete

        const result = showSnackbar({ message: 'Reused', duration: 'indefinite' })
        await host.updateComplete

        expect(document.querySelectorAll('mdc-snackbar-host')).toHaveLength(1)
        expect(getHost()).toBe(host)
        expect(host.shadowRoot?.textContent).toContain('Reused')

        host.dismissCurrent()
        await expect(result).resolves.toBe(SnackbarResult.Dismiss)
    })
})
