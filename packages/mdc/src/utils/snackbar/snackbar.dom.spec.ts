// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MDCSnackbarHost } from '../../components/snackbar/snackbar-host'
import {
    clearSnackbarQueue,
    configureSnackbar,
    dismissAllSnackbars,
    dismissSnackbar,
    resetSnackbarConfig,
    showSnackbar,
    snackbar,
    SnackbarPlacement,
    SnackbarResult,
    SnackbarVariant,
} from './index'

const getHost = (placement?: SnackbarPlacement): MDCSnackbarHost => {
    const selector = placement
        ? `mdc-snackbar-host[placement="${placement}"]`
        : 'mdc-snackbar-host'
    const host = document.querySelector<MDCSnackbarHost>(selector)
    if (!host) {
        throw new Error(`Expected a snackbar host (${selector})`)
    }
    return host
}

afterEach(() => {
    resetSnackbarConfig()
    document.querySelectorAll('mdc-snackbar-host').forEach((host) => host.remove())
})

describe('showSnackbar & snackbar imperative API', () => {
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

    it.each([
        SnackbarPlacement.TopStart,
        SnackbarPlacement.TopCenter,
        SnackbarPlacement.TopEnd,
        SnackbarPlacement.BottomStart,
        SnackbarPlacement.BottomCenter,
        SnackbarPlacement.BottomEnd,
    ])('mounts and routes to a dedicated host for placement %s', async (placement) => {
        const ref = showSnackbar(`Message at ${placement}`, {
            placement,
            duration: 'indefinite',
        })
        const host = getHost(placement)
        await host.updateComplete

        expect(host.placement).toBe(placement)
        expect(host.shadowRoot?.textContent).toContain(`Message at ${placement}`)

        ref.dismiss()
        await expect(ref).resolves.toBe(SnackbarResult.Dismiss)
    })

    it('supports configureSnackbar defaults and variant shorthands', async () => {
        configureSnackbar({
            placement: SnackbarPlacement.TopEnd,
            maxVisible: 2,
            hasCloseIcon: true,
        })

        const ref = snackbar.error('Failed to upload', { duration: 'indefinite' })
        const host = getHost(SnackbarPlacement.TopEnd)
        await host.updateComplete

        expect(host.maxVisible).toBe(2)
        const el = host.shadowRoot!.querySelector('mdc-snackbar')!
        expect(el.variant).toBe(SnackbarVariant.Error)
        expect(el.hasCloseIcon).toBe(true)

        dismissSnackbar(ref.id)
        await expect(ref).resolves.toBe(SnackbarResult.Dismiss)
    })

    it('supports dismissAllSnackbars and clearSnackbarQueue across placement hosts', async () => {
        const r1 = snackbar.primary('One', { placement: SnackbarPlacement.TopStart, duration: 'indefinite' })
        const r2 = snackbar.secondary('Two', { placement: SnackbarPlacement.TopStart, duration: 'indefinite' })
        const r3 = snackbar.tertiary('Three', { placement: SnackbarPlacement.BottomEnd, duration: 'indefinite' })

        await getHost(SnackbarPlacement.TopStart).updateComplete
        await getHost(SnackbarPlacement.BottomEnd).updateComplete

        clearSnackbarQueue()
        dismissAllSnackbars()

        await expect(r1).resolves.toBe(SnackbarResult.Dismiss)
        await expect(r2).resolves.toBe(SnackbarResult.Dismiss)
        await expect(r3).resolves.toBe(SnackbarResult.Dismiss)
    })

    it('handles snackbar.promise() for both resolved and rejected promises', async () => {
        vi.useFakeTimers()
        try {
            const successValue = await snackbar.promise(
                async () => ({ count: 3 }),
                {
                    loading: 'Saving...',
                    success: (data) => `Saved ${data.count} items`,
                    error: 'Save failed',
                },
                { placement: SnackbarPlacement.BottomCenter, duration: 500 }
            )
            expect(successValue).toEqual({ count: 3 })

            const host = getHost(SnackbarPlacement.BottomCenter)
            await host.updateComplete
            expect(host.shadowRoot?.textContent).toContain('Saved 3 items')

            await vi.advanceTimersByTimeAsync(700)
            await host.updateComplete

            const failingPromise = snackbar.promise(
                async () => {
                    throw new Error('Network error')
                },
                {
                    loading: 'Deleting...',
                    success: 'Deleted',
                    error: (err) => `Failed: ${(err as Error).message}`,
                },
                { placement: SnackbarPlacement.BottomCenter, duration: 500 }
            )

            await expect(failingPromise).rejects.toThrow('Network error')
            await host.updateComplete
            const el = host.shadowRoot!.querySelector('mdc-snackbar')!
            expect(el.textContent).toContain('Failed: Network error')
            expect(el.variant).toBe(SnackbarVariant.Error)

            await vi.advanceTimersByTimeAsync(700)
        } finally {
            vi.useRealTimers()
        }
    })
})
