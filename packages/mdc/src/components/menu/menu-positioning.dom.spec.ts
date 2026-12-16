// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { html } from 'lit'
import { fixture } from '../../utils/testing/fixture'

const MenuPositionState = vi.hoisted(() => ({
    autoUpdateArgs: undefined as unknown[] | undefined,
    autoUpdateCalls: 0,
    autoUpdateCleaned: false,
    computePositionArgs: undefined as unknown[] | undefined,
    computePositionCalls: 0,
    reset() {
        this.autoUpdateArgs = undefined
        this.autoUpdateCalls = 0
        this.autoUpdateCleaned = false
        this.computePositionArgs = undefined
        this.computePositionCalls = 0
    },
}))

vi.mock('@floating-ui/dom', () => ({
    autoUpdate: (...args: unknown[]) => {
        MenuPositionState.autoUpdateArgs = args
        MenuPositionState.autoUpdateCalls += 1
        return () => {
            MenuPositionState.autoUpdateCleaned = true
        }
    },
    computePosition: async (...args: unknown[]) => {
        MenuPositionState.computePositionArgs = args
        MenuPositionState.computePositionCalls += 1
        return { x: 7, y: 9 }
    },
    offset: (value: unknown) => ({ name: 'offset', options: value }),
    flip: () => ({ name: 'flip' }),
    shift: (value: unknown) => ({ name: 'shift', options: value }),
}))

import './menu'
import './menu-item'
import type { MDCMenu } from './menu'

describe('mdc-menu positioning (DOM)', () => {
    beforeEach(() => {
        MenuPositionState.reset()
    })

    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('configures offset/flip/shift middleware and positions surface via autoUpdate', async () => {
        const menu = await fixture<MDCMenu>(html`
            <mdc-menu quick placement="top">
                <button slot="trigger">Trigger</button>
                <mdc-menu-item value="one">One</mdc-menu-item>
            </mdc-menu>
        `)
        const trigger = menu.querySelector<HTMLElement>('[slot="trigger"]')!
        const surface = menu.shadowRoot!.querySelector<HTMLElement>('.container')!

        await menu.updatePosition()
        expect(MenuPositionState.computePositionCalls).toBe(1)
        const config = MenuPositionState.computePositionArgs?.[2] as {
            placement: string
            middleware: Array<{ name: string }>
        }
        expect(config.placement).toBe('top')
        expect(config.middleware.map((entry) => entry.name)).toEqual(['offset', 'flip', 'shift'])

        MenuPositionState.reset()
        await menu.show()
        await menu.updateComplete

        expect(MenuPositionState.autoUpdateCalls).toBe(1)
        expect(MenuPositionState.autoUpdateArgs?.[0]).toBe(trigger)
        expect(MenuPositionState.autoUpdateArgs?.[1]).toBe(surface)
        expect(MenuPositionState.computePositionCalls).toBeGreaterThanOrEqual(1)

        const update = MenuPositionState.autoUpdateArgs?.[2] as () => void
        const callsBefore = MenuPositionState.computePositionCalls
        update()
        await new Promise((resolve) => setTimeout(resolve, 0))
        expect(MenuPositionState.computePositionCalls).toBe(callsBefore + 1)
        expect(surface.style.left).toBe('7px')
        expect(surface.style.top).toBe('9px')

        await menu.hide()
        await menu.updateComplete
        expect(MenuPositionState.autoUpdateCleaned).toBe(true)
    })
})
