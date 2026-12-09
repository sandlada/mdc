/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MenuTypeaheadController } from './menu-typeahead-controller'
import { MenuTypeaheadStrategies } from './menu-types'

interface IFakeTypeaheadItem {
    readonly label: string
    readonly isInteractive?: boolean
    readonly isDisabled?: boolean
}

const createFakeHost = (): ReactiveControllerHost & { controllers: ReactiveController[] } => {
    const controllers: ReactiveController[] = []
    return {
        controllers,
        addController(controller: ReactiveController) {
            controllers.push(controller)
        },
        removeController() {},
        requestUpdate() {},
        updateComplete: Promise.resolve(true),
    }
}

describe('MenuTypeaheadController', () => {
    beforeEach(() => {
        vi.useFakeTimers()
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    const items: readonly IFakeTypeaheadItem[] = [
        { label: 'Cut' },
        { label: 'Copy' },
        { label: 'Paste' },
        { label: 'Paste Special' },
        { label: 'Delete', isDisabled: true },
    ]

    it('matches multi-character prefixes and resets buffer after configured delay', () => {
        const host = createFakeHost()
        const onMatch = vi.fn()
        const controller = new MenuTypeaheadController(host, {
            getItems: () => items,
            getLabel: (item) => item.label,
            getDelay: () => 300,
            onMatch,
        })

        expect(host.controllers).toContain(controller)

        expect(controller.handleCharacter('c')).toBe(items[0])
        expect(controller.buffer).toBe('c')
        expect(onMatch).toHaveBeenLastCalledWith(items[0], 0)

        expect(controller.handleCharacter('o')).toBe(items[1])
        expect(controller.buffer).toBe('co')
        expect(onMatch).toHaveBeenLastCalledWith(items[1], 1)

        vi.advanceTimersByTime(299)
        expect(controller.buffer).toBe('co')

        vi.advanceTimersByTime(1)
        expect(controller.buffer).toBe('')
    })

    it('falls back to single character when combined buffer has no match', () => {
        const controller = new MenuTypeaheadController(null, {
            getItems: () => items,
            getLabel: (item) => item.label,
        })

        expect(controller.handleCharacter('c')).toBe(items[0])
        expect(controller.handleCharacter('p')).toBe(items[2])
        expect(controller.buffer).toBe('p')
    })

    it('ignores disabled items and whitespace-only prefixes', () => {
        const controller = new MenuTypeaheadController(null, {
            getItems: () => items,
            getLabel: (item) => item.label,
        })

        expect(controller.handleCharacter(' ')).toBeUndefined()
        expect(controller.buffer).toBe('')
        expect(controller.handleCharacter('d')).toBeUndefined()
    })

    it('supports from-current cycling strategy', () => {
        let activeIndex = -1
        const controller = new MenuTypeaheadController(null, {
            getItems: () => items,
            getLabel: (item) => item.label,
            getStrategy: () => MenuTypeaheadStrategies.FromCurrent,
            getCurrentIndex: () => activeIndex,
            onMatch: (_, index) => {
                activeIndex = index
            },
        })

        expect(controller.handleCharacter('p')).toBe(items[2])
        expect(activeIndex).toBe(2)

        expect(controller.handleCharacter('p')).toBe(items[3])
        expect(activeIndex).toBe(3)

        expect(controller.handleCharacter('p')).toBe(items[2])
        expect(activeIndex).toBe(2)
    })

    it('calls .unref?.() on timer when available and clears buffer on reset() / hostDisconnected()', () => {
        const unref = vi.fn()
        const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: TimerHandler) => {
            return { unref, fn } as unknown as ReturnType<typeof setTimeout>
        }) as unknown as typeof setTimeout)
        const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout').mockImplementation(() => {})

        const controller = new MenuTypeaheadController(null, {
            getItems: () => items,
            getLabel: (item) => item.label,
        })

        controller.handleCharacter('p')
        expect(unref).toHaveBeenCalledTimes(1)

        controller.hostDisconnected()
        expect(controller.buffer).toBe('')
        expect(clearTimeoutSpy).toHaveBeenCalled()

        setTimeoutSpy.mockRestore()
        clearTimeoutSpy.mockRestore()
    })

    it('throws on invalid negative or NaN delay', () => {
        const controller = new MenuTypeaheadController(null, {
            getItems: () => items,
            getLabel: (item) => item.label,
            getDelay: () => -10,
        })
        expect(() => controller.handleCharacter('c')).toThrow('non-negative finite number')
    })
})
