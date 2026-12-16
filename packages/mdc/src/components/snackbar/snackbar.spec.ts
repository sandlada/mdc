/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from 'vitest'
import { MDCSnackbar } from './snackbar'
import { MDCSnackbarHost } from './snackbar-host'
import { SnackbarHostStyles } from './snackbar-host.style'
import { SnackbarService } from './snackbar-service'
import { SnackbarStyles } from './snackbar.style'
import {
    assertSnackbarPlacement,
    isSnackbarPlacement,
    SnackbarPlacement,
} from './snackbar.interface'

describe('SnackbarPlacement', () => {
    it.each([
        ['top-start', SnackbarPlacement.TopStart],
        ['top-center', SnackbarPlacement.TopCenter],
        ['top-end', SnackbarPlacement.TopEnd],
        ['bottom-start', SnackbarPlacement.BottomStart],
        ['bottom-center', SnackbarPlacement.BottomCenter],
        ['bottom-end', SnackbarPlacement.BottomEnd],
    ] as const)('validates %s as a valid placement', (raw, expected) => {
        expect(isSnackbarPlacement(raw)).toBe(true)
        expect(assertSnackbarPlacement(raw)).toBe(expected)
    })

    it.each([
        '',
        'left',
        'top-left',
        'bottom-right',
        'constructor',
        'toString',
        null,
        undefined,
        123,
    ])('rejects invalid placement %p', (invalid) => {
        expect(isSnackbarPlacement(invalid)).toBe(false)
        expect(() => assertSnackbarPlacement(invalid)).toThrow('Invalid snackbar placement')
    })
})

describe('MDCSnackbar', () => {
    it('instantiates with defaults', () => {
        const snackbar = new MDCSnackbar()
        expect(snackbar.open).toBe(false)
        expect(snackbar.placement).toBe('')
        expect(snackbar.duration).toBe('short')
        expect(snackbar.animationMode).toBe('slide')
        expect(snackbar.multiline).toBe(false)
        expect(snackbar.actionOnNewLine).toBe(false)
        expect(snackbar.swipeToDismiss).toBe(true)
        expect(snackbar.variant).toBe('inverse-surface')
        expect(snackbar.hasAction).toBe(false)
        expect(snackbar.hasCloseIcon).toBe(false)
        expect(snackbar.hasIcon).toBe(false)
    })

    it('allows updating properties', () => {
        const snackbar = new MDCSnackbar()
        snackbar.open = true
        snackbar.placement = SnackbarPlacement.TopEnd
        snackbar.duration = 'long'
        snackbar.animationMode = 'fade'
        snackbar.multiline = true
        snackbar.actionOnNewLine = true
        snackbar.swipeToDismiss = false
        snackbar.hasCloseIcon = true
        snackbar.variant = 'error'
        expect(snackbar.open).toBe(true)
        expect(snackbar.placement).toBe('top-end')
        expect(snackbar.duration).toBe('long')
        expect(snackbar.animationMode).toBe('fade')
        expect(snackbar.multiline).toBe(true)
        expect(snackbar.actionOnNewLine).toBe(true)
        expect(snackbar.swipeToDismiss).toBe(false)
        expect(snackbar.hasCloseIcon).toBe(true)
        expect(snackbar.variant).toBe('error')
    })

    it('includes all 6 placement rules in SnackbarStyles', () => {
        const cssText = SnackbarStyles.map((s) => s.cssText).join('\n')
        for (const placement of Object.values(SnackbarPlacement)) {
            expect(cssText).toContain(`placement="${placement}"`)
        }
        expect(cssText).toContain('--_slide-offset: -100%')
    })
})

describe('MDCSnackbarHost', () => {
    it('instantiates with defaults', () => {
        const host = new MDCSnackbarHost()
        expect(host.placement).toBe('bottom-center')
        expect(host.scoped).toBe(false)
        expect(host.maxVisible).toBe(1)
    })

    it('allows updating properties', () => {
        const host = new MDCSnackbarHost()
        host.placement = 'top-center'
        host.scoped = true
        host.maxVisible = 3
        expect(host.placement).toBe('top-center')
        expect(host.scoped).toBe(true)
        expect(host.maxVisible).toBe(3)
    })

    it('includes all 6 placement rules in SnackbarHostStyles', () => {
        const cssText = SnackbarHostStyles.map((s) => s.cssText).join('\n')
        for (const placement of Object.values(SnackbarPlacement)) {
            expect(cssText).toContain(`placement="${placement}"`)
        }
        expect(cssText).toContain('--mdc-snackbar-slide-offset: -100%')
    })
})

describe('SnackbarService', () => {
    it('configures, reads, validates, and resets global defaults', () => {
        SnackbarService.resetConfig()
        expect(SnackbarService.getConfig()).toEqual({})

        SnackbarService.configure({
            placement: SnackbarPlacement.TopEnd,
            duration: 'long',
            variant: 'error',
            animationMode: 'fade',
            swipeToDismiss: false,
            hasCloseIcon: true,
            maxVisible: 3,
        })

        expect(SnackbarService.getConfig()).toEqual({
            placement: 'top-end',
            duration: 'long',
            variant: 'error',
            animationMode: 'fade',
            swipeToDismiss: false,
            hasCloseIcon: true,
            maxVisible: 3,
        })

        expect(() => SnackbarService.configure({ placement: 'invalid' as never })).toThrow(
            'Invalid snackbar placement',
        )

        SnackbarService.resetConfig()
        expect(SnackbarService.getConfig()).toEqual({})
    })

    it('returns null host and fails fast on show() under SSR (node), while dismiss/clear are safe no-ops', () => {
        SnackbarService.resetConfig()
        expect(SnackbarService.getHost()).toBeNull()
        expect(SnackbarService.getHost(SnackbarPlacement.TopStart)).toBeNull()
        expect(() => SnackbarService.show('Saved')).toThrow('SnackbarService.show requires a browser document')
        expect(() => SnackbarService.dismiss('missing')).not.toThrow()
        expect(() => SnackbarService.dismissCurrent()).not.toThrow()
        expect(() => SnackbarService.dismissAll()).not.toThrow()
        expect(() => SnackbarService.clearQueue()).not.toThrow()
    })
})
