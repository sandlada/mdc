// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MenuKeyboardController } from './menu-keyboard-controller'
import { MenuRovingTabIndexController } from './menu-roving-tabindex-controller'
import { MenuTypeaheadController } from './menu-typeahead-controller'
import { MenuDefaultFocus, type IMenuRovingItem } from './menu-types'

type IDomMenuItem = HTMLButtonElement & IMenuRovingItem & {
    listTabIndex: number
    isInteractive: boolean
    isDisabled: boolean
}

const createHost = (): ReactiveControllerHost => ({
    addController(_controller: ReactiveController) {},
    removeController() {},
    requestUpdate() {},
    updateComplete: Promise.resolve(true),
})

const createDomItem = (label: string, options: { interactive?: boolean; disabled?: boolean } = {}): IDomMenuItem => {
    const button = document.createElement('button') as unknown as IDomMenuItem
    button.type = 'button'
    button.textContent = label
    button.isInteractive = options.interactive ?? true
    button.isDisabled = options.disabled ?? false
    let rovingTabIndex = 0
    Object.defineProperty(button, 'listTabIndex', {
        get: () => rovingTabIndex,
        set: (value: number) => {
            rovingTabIndex = value
            button.tabIndex = value
        },
        configurable: true,
    })
    return button
}

describe('MenuKeyboardController', () => {
    const mounted: HTMLElement[] = []

    afterEach(() => {
        while (mounted.length > 0) {
            mounted.pop()?.remove()
        }
    })

    const setupMenu = (defaultFocus: MenuDefaultFocus = MenuDefaultFocus.FirstItem, isRtl = false, allowHorizontal = true) => {
        const container = document.createElement('div')
        const trigger = document.createElement('button')
        trigger.textContent = 'Trigger'
        const root = document.createElement('div')
        root.tabIndex = -1
        const items = [
            createDomItem('Heading', { interactive: false }),
            createDomItem('Alpha'),
            createDomItem('Disabled', { disabled: true }),
            createDomItem('Bravo'),
            createDomItem('Charlie'),
        ]
        container.append(trigger, root, ...items)
        document.body.append(container)
        mounted.push(container)

        const roving = new MenuRovingTabIndexController(createHost(), {
            getItems: () => items,
            getDefaultFocus: () => defaultFocus,
        })
        const typeahead = new MenuTypeaheadController(createHost(), {
            getItems: () => items,
            getLabel: (item) => item.textContent ?? '',
        })
        const keyboard = new MenuKeyboardController(createHost(), {
            getItems: () => items,
            isRtl: () => isRtl,
            allowHorizontal,
            getDefaultFocus: () => defaultFocus,
            getRootElement: () => root,
            getAnchorElement: () => trigger,
            isOpen: () => true,
            roving,
            typeahead,
        })

        return { container, trigger, root, items, roving, keyboard }
    }

    it('navigates ArrowDown / ArrowUp / Home / End skipping non-interactive & disabled items and updates roving tabindex', () => {
        const { items, keyboard } = setupMenu()
        items[1].focus()

        const down1 = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
        Object.defineProperty(down1, 'target', { value: items[1] })
        expect(keyboard.handleKeydown(down1)).toBe(true)
        expect(down1.defaultPrevented).toBe(true)
        expect(document.activeElement).toBe(items[3])
        expect(items[3].listTabIndex).toBe(0)
        expect(items[1].listTabIndex).toBe(-1)

        const endEvent = new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true })
        Object.defineProperty(endEvent, 'target', { value: items[3] })
        keyboard.handleKeydown(endEvent)
        expect(document.activeElement).toBe(items[4])
        expect(items[4].listTabIndex).toBe(0)

        const homeEvent = new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true })
        Object.defineProperty(homeEvent, 'target', { value: items[4] })
        keyboard.handleKeydown(homeEvent)
        expect(document.activeElement).toBe(items[1])

        const upWrap = new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true })
        Object.defineProperty(upWrap, 'target', { value: items[1] })
        keyboard.handleKeydown(upWrap)
        expect(document.activeElement).toBe(items[4])
    })

    it('mirrors ArrowLeft / ArrowRight in RTL and ignores them when allowHorizontal is false', () => {
        const rtl = setupMenu(MenuDefaultFocus.FirstItem, true, true)
        rtl.items[1].focus()

        const leftInRtl = new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })
        Object.defineProperty(leftInRtl, 'target', { value: rtl.items[1] })
        rtl.keyboard.handleKeydown(leftInRtl)
        expect(document.activeElement).toBe(rtl.items[3])

        const rightInRtl = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
        Object.defineProperty(rightInRtl, 'target', { value: rtl.items[3] })
        rtl.keyboard.handleKeydown(rightInRtl)
        expect(document.activeElement).toBe(rtl.items[1])

        const verticalOnly = setupMenu(MenuDefaultFocus.FirstItem, false, false)
        verticalOnly.items[1].focus()
        const rightBlocked = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
        Object.defineProperty(rightBlocked, 'target', { value: verticalOnly.items[1] })
        expect(verticalOnly.keyboard.handleKeydown(rightBlocked)).toBe(false)
        expect(rightBlocked.defaultPrevented).toBe(false)
    })

    it('supports activateNext(), activatePrevious(), and trigger-originated ArrowDown when open', () => {
        const { trigger, items, keyboard } = setupMenu()

        const fromTrigger = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
        Object.defineProperty(fromTrigger, 'target', { value: trigger })
        expect(keyboard.handleKeydown(fromTrigger)).toBe(true)
        expect(document.activeElement).toBe(items[1])

        keyboard.activateNext()
        expect(document.activeElement).toBe(items[3])

        keyboard.activatePrevious()
        expect(document.activeElement).toBe(items[1])
    })

    it('delegates printable keys to typeahead collaborator and ignores modifier keys or Space', () => {
        const { items, keyboard } = setupMenu()
        items[1].focus()

        const charEvent = new KeyboardEvent('keydown', { key: 'c', bubbles: true, cancelable: true })
        Object.defineProperty(charEvent, 'target', { value: items[1] })
        expect(keyboard.handleKeydown(charEvent)).toBe(true)
        expect(document.activeElement).toBe(items[4])

        const ctrlEvent = new KeyboardEvent('keydown', { key: 'a', ctrlKey: true, bubbles: true, cancelable: true })
        Object.defineProperty(ctrlEvent, 'target', { value: items[4] })
        expect(keyboard.handleKeydown(ctrlEvent)).toBe(false)

        const spaceEvent = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
        Object.defineProperty(spaceEvent, 'target', { value: items[4] })
        expect(keyboard.handleKeydown(spaceEvent)).toBe(false)
    })

    it.each([
        MenuDefaultFocus.FirstItem,
        MenuDefaultFocus.LastItem,
        MenuDefaultFocus.Root,
        MenuDefaultFocus.None,
    ])('applies defaultFocus=%s properly', (mode) => {
        const { items, root, keyboard } = setupMenu(mode)
        const outside = document.createElement('button')
        document.body.append(outside)
        mounted.push(outside)
        outside.focus()

        keyboard.applyDefaultFocus()

        if (mode === MenuDefaultFocus.FirstItem) {
            expect(document.activeElement).toBe(items[1])
        } else if (mode === MenuDefaultFocus.LastItem) {
            expect(document.activeElement).toBe(items[4])
        } else if (mode === MenuDefaultFocus.Root) {
            expect(document.activeElement).toBe(root)
        } else {
            expect(document.activeElement).toBe(outside)
        }
    })

    it('throws when applyDefaultFocus encounters an invalid defaultFocus mode', () => {
        const keyboard = new MenuKeyboardController(createHost(), {
            getItems: () => [],
            getDefaultFocus: () => 'invalid-mode' as MenuDefaultFocus,
        })
        expect(() => keyboard.applyDefaultFocus()).toThrow('Invalid defaultFocus')
    })

    it('calls stopPropagation when stopPropagation option is enabled', () => {
        const item = createDomItem('Only')
        document.body.append(item)
        mounted.push(item)

        const keyboard = new MenuKeyboardController(createHost(), {
            getItems: () => [item],
            stopPropagation: true,
        })

        const event = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
        const stopSpy = vi.spyOn(event, 'stopPropagation')
        Object.defineProperty(event, 'target', { value: item })

        keyboard.handleKeydown(event)
        expect(stopSpy).toHaveBeenCalledTimes(1)
    })
})
