/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
    mirrorMenuSubmenuPlacement,
    resolveSubmenuKeyAction,
    type MenuSubmenuFocusableChild,
} from './base-menu-submenu'
import { MDCMenuSubmenu } from '../menu-submenu'
import { MenuSubmenuStyles } from '../menu-submenu.style'
import type { IMDCMenuSubmenu } from '../menu.interface'

vi.mock('@floating-ui/dom', () => ({
    autoUpdate: (...args: unknown[]) => {
        const globals = globalThis as unknown as { __menuSubmenuAutoUpdateArgs?: unknown[]; __menuSubmenuAutoUpdateCalls?: number }
        globals.__menuSubmenuAutoUpdateArgs = args
        globals.__menuSubmenuAutoUpdateCalls = (globals.__menuSubmenuAutoUpdateCalls ?? 0) + 1
        return () => {
            ;(globalThis as unknown as { __menuSubmenuAutoUpdateCleaned?: boolean }).__menuSubmenuAutoUpdateCleaned = true
        }
    },
    computePosition: async (...args: unknown[]) => {
        const globals = globalThis as unknown as { __menuSubmenuComputePositionArgs?: unknown[]; __menuSubmenuComputePositionCalls?: number }
        globals.__menuSubmenuComputePositionArgs = args
        globals.__menuSubmenuComputePositionCalls = (globals.__menuSubmenuComputePositionCalls ?? 0) + 1
        return { x: 7, y: 9 }
    },
    offset: (value: unknown) => ({ name: 'offset', options: value }),
    flip: () => ({ name: 'flip' }),
    shift: (value: unknown) => ({ name: 'shift', options: value }),
}))

const stubItem = (focus: () => void, disabled = false): MenuSubmenuFocusableChild => ({
    isInteractive: true,
    isDisabled: disabled,
    disabled,
    focus,
})

class TestMenuSubmenu extends MDCMenuSubmenu {
    public focusCalls = 0
    public animateCalls: Array<'open' | 'close'> = []
    public stubItems: MenuSubmenuFocusableChild[] | undefined
    public stubSubmenus: IMDCMenuSubmenu[] | undefined
    public stubAnchor: HTMLElement | undefined
    public stubSurface: HTMLElement | undefined

    public override focus(): void {
        this.focusCalls++
    }

    protected override getNestedFocusableItems(): MenuSubmenuFocusableChild[] {
        return this.stubItems ?? super.getNestedFocusableItems()
    }

    protected override getNestedSubmenus(): IMDCMenuSubmenu[] {
        return this.stubSubmenus ?? super.getNestedSubmenus()
    }

    protected override getAnchorElement(): HTMLElement | null {
        return this.stubAnchor ?? super.getAnchorElement()
    }

    protected override getSurfaceElement(): HTMLElement | null {
        return this.stubSurface ?? super.getSurfaceElement()
    }

    protected override async animateSurface(mode: 'open' | 'close'): Promise<void> {
        this.animateCalls.push(mode)
    }

    public renderClassState(): Record<string, boolean> {
        return this.getRenderClasses()
    }

    public ariaExpandedState(): string {
        return this.getTriggerAriaExpanded()
    }

    public sendKey(key: string, path: EventTarget[] = [], target: EventTarget = this): { preventDefault: () => void, stopPropagation: () => void } {
        const preventDefault = vi.fn()
        const stopPropagation = vi.fn()
        const event = {
            key,
            target,
            preventDefault,
            stopPropagation,
            composedPath: (): EventTarget[] => path,
        } as unknown as KeyboardEvent
        this.handleHostKeydown(event)
        return { preventDefault, stopPropagation }
    }
}

const flush = async (): Promise<void> => {
    await Promise.resolve()
    await Promise.resolve()
}

type SubmenuPositionGlobals = {
    autoUpdateArgs?: unknown[]
    autoUpdateCalls: number
    computePositionArgs?: unknown[]
    computePositionCalls: number
    cleaned: boolean
}

const readSubmenuPositionGlobals = (): SubmenuPositionGlobals => {
    const globals = globalThis as unknown as {
        __menuSubmenuAutoUpdateArgs?: unknown[]
        __menuSubmenuAutoUpdateCalls?: number
        __menuSubmenuComputePositionArgs?: unknown[]
        __menuSubmenuComputePositionCalls?: number
        __menuSubmenuAutoUpdateCleaned?: boolean
    }
    return {
        autoUpdateArgs: globals.__menuSubmenuAutoUpdateArgs,
        autoUpdateCalls: globals.__menuSubmenuAutoUpdateCalls ?? 0,
        computePositionArgs: globals.__menuSubmenuComputePositionArgs,
        computePositionCalls: globals.__menuSubmenuComputePositionCalls ?? 0,
        cleaned: globals.__menuSubmenuAutoUpdateCleaned ?? false,
    }
}

const resetSubmenuPositionGlobals = (): void => {
    const globals = globalThis as unknown as Record<string, unknown>
    delete globals['__menuSubmenuAutoUpdateArgs']
    delete globals['__menuSubmenuAutoUpdateCalls']
    delete globals['__menuSubmenuComputePositionArgs']
    delete globals['__menuSubmenuComputePositionCalls']
    delete globals['__menuSubmenuAutoUpdateCleaned']
}

const stubSurface = (): { style: { setProperty: ReturnType<typeof vi.fn>, removeProperty: ReturnType<typeof vi.fn> } } => ({
    style: { setProperty: vi.fn(), removeProperty: vi.fn() },
})

describe('MDCMenuSubmenu cascade', () => {
    beforeEach(() => {
        vi.useFakeTimers()
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    it('has the default hover-intent delays and right-start placement', () => {
        const submenu = new TestMenuSubmenu()
        expect(submenu.open).toBe(false)
        expect(submenu.quick).toBe(false)
        expect(submenu.openDelay).toBe(120)
        expect(submenu.closeDelay).toBe(220)
        expect(submenu.placement).toBe('right-start')
        expect(submenu.disabled).toBe(false)
        expect(submenu.getEffectivePlacement()).toBe('right-start')
    })

    it('opens after the hover-intent open delay and emits submenu-opened', () => {
        const submenu = new TestMenuSubmenu()
        const opened: CustomEvent[] = []
        submenu.addEventListener('submenu-opened', (event) => {
            opened.push(event as CustomEvent)
        })
        submenu.scheduleOpen()
        expect(submenu.open).toBe(false)
        vi.advanceTimersByTime(119)
        expect(submenu.open).toBe(false)
        vi.advanceTimersByTime(1)
        expect(submenu.open).toBe(true)
        expect(opened.length).toBe(1)
        expect((opened[0].detail as { submenu: unknown }).submenu).toBe(submenu)
        expect(opened[0].bubbles).toBe(true)
        expect(opened[0].composed).toBe(true)
    })

    it('cancels a pending open when the pointer leaves first', () => {
        const submenu = new TestMenuSubmenu()
        const opened: Event[] = []
        submenu.addEventListener('submenu-opened', (event) => {
            opened.push(event)
        })
        submenu.scheduleOpen()
        vi.advanceTimersByTime(60)
        submenu.scheduleClose()
        vi.advanceTimersByTime(1000)
        expect(submenu.open).toBe(false)
        expect(opened.length).toBe(0)
    })

    it('closes after the hover-intent close delay and emits submenu-closed', async () => {
        const submenu = new TestMenuSubmenu()
        const closed: Event[] = []
        submenu.addEventListener('submenu-closed', (event) => {
            closed.push(event)
        })
        await submenu.show()
        submenu.scheduleClose()
        vi.advanceTimersByTime(219)
        expect(submenu.open).toBe(true)
        vi.advanceTimersByTime(1)
        expect(submenu.open).toBe(false)
        expect(closed.length).toBe(1)
    })

    it('cancels a pending close when the pointer re-enters', async () => {
        const submenu = new TestMenuSubmenu()
        await submenu.show()
        submenu.scheduleClose()
        vi.advanceTimersByTime(100)
        submenu.scheduleOpen()
        vi.advanceTimersByTime(1000)
        expect(submenu.open).toBe(true)
    })

    it('blocks hover, programmatic, and keyboard expansion while disabled', async () => {
        const submenu = new TestMenuSubmenu()
        submenu.disabled = true
        submenu.scheduleOpen()
        vi.advanceTimersByTime(1000)
        expect(submenu.open).toBe(false)
        await submenu.show()
        expect(submenu.open).toBe(false)
        const { preventDefault } = submenu.sendKey('ArrowRight')
        expect(submenu.open).toBe(false)
        expect(preventDefault).not.toHaveBeenCalled()
    })

    it('opens on ArrowRight and focuses the first enabled nested item', async () => {
        const submenu = new TestMenuSubmenu()
        const focused: string[] = []
        submenu.stubItems = [
            stubItem(() => { focused.push('first') }, true),
            stubItem(() => { focused.push('second') }),
        ]
        const { preventDefault } = submenu.sendKey('ArrowRight')
        expect(preventDefault).toHaveBeenCalled()
        expect(submenu.open).toBe(true)
        await flush()
        expect(focused).toEqual(['second'])
    })

    it('opens on Enter', async () => {
        const submenu = new TestMenuSubmenu()
        submenu.stubItems = [stubItem(() => { })]
        submenu.sendKey('Enter')
        expect(submenu.open).toBe(true)
        await flush()
    })

    it('closes on ArrowLeft and refocuses the trigger', async () => {
        const submenu = new TestMenuSubmenu()
        await submenu.show()
        const { preventDefault, stopPropagation } = submenu.sendKey('ArrowLeft')
        expect(preventDefault).toHaveBeenCalled()
        expect(stopPropagation).toHaveBeenCalled()
        expect(submenu.open).toBe(false)
        await flush()
        expect(submenu.focusCalls).toBe(1)
    })

    it('closes on Escape', async () => {
        const submenu = new TestMenuSubmenu()
        await submenu.show()
        submenu.sendKey('Escape')
        expect(submenu.open).toBe(false)
        await flush()
        expect(submenu.focusCalls).toBe(1)
    })

    it('lets an open nested descendant handle Escape first (hierarchy)', async () => {
        const outer = new TestMenuSubmenu()
        const inner = new TestMenuSubmenu()
        await outer.show()
        await inner.show()
        const { stopPropagation } = outer.sendKey('Escape', [inner, outer])
        expect(outer.open).toBe(true)
        expect(stopPropagation).not.toHaveBeenCalled()
        const innerResult = inner.sendKey('Escape', [inner])
        expect(inner.open).toBe(false)
        expect(innerResult.stopPropagation).toHaveBeenCalled()
    })

    it('cascades hide through three nested levels with no depth cap', async () => {
        const first = new TestMenuSubmenu()
        const second = new TestMenuSubmenu()
        const third = new TestMenuSubmenu()
        first.stubSubmenus = [second]
        second.stubSubmenus = [third]
        await first.show()
        await second.show()
        await third.show()
        await first.hide()
        expect(first.open).toBe(false)
        expect(second.open).toBe(false)
        expect(third.open).toBe(false)
    })

    it('syncs aria-expanded with the open state', async () => {
        const submenu = new TestMenuSubmenu()
        expect(submenu.ariaExpandedState()).toBe('false')
        await submenu.show()
        expect(submenu.ariaExpandedState()).toBe('true')
        await submenu.hide()
        expect(submenu.ariaExpandedState()).toBe('false')
    })

    it('opens on trigger click and stays open when clicked while already open or opening via hover', async () => {
        const submenu = new TestMenuSubmenu()
        const triggerClick = (): void => {
            (submenu as unknown as { handleTriggerClick(): void })['handleTriggerClick']()
        }

        // Click while closed opens immediately and cancels pending hover open
        submenu.scheduleOpen()
        triggerClick()
        expect(submenu.open).toBe(true)

        // Click while already open (e.g. opened by hover) keeps it open
        triggerClick()
        expect(submenu.open).toBe(true)

        // Click while a hover close is pending cancels the close and keeps it open
        submenu.scheduleClose()
        triggerClick()
        vi.advanceTimersByTime(1000)
        expect(submenu.open).toBe(true)
    })

    it('does not auto-close on pointerleave while focus is within the submenu', async () => {
        const submenu = new TestMenuSubmenu()
        let focused = false
        Object.defineProperty(submenu, 'matches', {
            value: (selector: string) => selector === ':focus-within' && focused,
            configurable: true,
        })

        await submenu.show()
        focused = true
        submenu.scheduleClose()
        vi.advanceTimersByTime(1000)
        expect(submenu.open).toBe(true)

        // Focus entering cancels an already-pending hover close
        focused = false
        submenu.scheduleClose()
        vi.advanceTimersByTime(100)
        focused = true
        ;(submenu as unknown as { handleHostFocusIn(): void })['handleHostFocusIn']()
        vi.advanceTimersByTime(1000)
        expect(submenu.open).toBe(true)
    })
})

describe('resolveSubmenuKeyAction', () => {
    it('opens on Right/Enter and closes on Left/Escape in LTR', () => {
        expect(resolveSubmenuKeyAction('ArrowRight', { open: false, disabled: false, isRtl: false })).toBe('open')
        expect(resolveSubmenuKeyAction('Enter', { open: false, disabled: false, isRtl: false })).toBe('open')
        expect(resolveSubmenuKeyAction('ArrowLeft', { open: true, disabled: false, isRtl: false })).toBe('close')
        expect(resolveSubmenuKeyAction('Escape', { open: true, disabled: false, isRtl: false })).toBe('close')
        expect(resolveSubmenuKeyAction('ArrowRight', { open: true, disabled: false, isRtl: false })).toBe(null)
        expect(resolveSubmenuKeyAction('ArrowLeft', { open: false, disabled: false, isRtl: false })).toBe(null)
        expect(resolveSubmenuKeyAction('ArrowDown', { open: false, disabled: false, isRtl: false })).toBe(null)
    })

    it('mirrors the open/close keys in RTL', () => {
        expect(resolveSubmenuKeyAction('ArrowLeft', { open: false, disabled: false, isRtl: true })).toBe('open')
        expect(resolveSubmenuKeyAction('ArrowRight', { open: true, disabled: false, isRtl: true })).toBe('close')
    })

    it('returns null for every key while disabled', () => {
        expect(resolveSubmenuKeyAction('ArrowRight', { open: false, disabled: true, isRtl: false })).toBe(null)
        expect(resolveSubmenuKeyAction('Enter', { open: false, disabled: true, isRtl: false })).toBe(null)
        expect(resolveSubmenuKeyAction('Escape', { open: true, disabled: true, isRtl: false })).toBe(null)
    })
})

describe('mirrorMenuSubmenuPlacement', () => {
    it('mirrors right/left placements and keeps vertical ones', () => {
        expect(mirrorMenuSubmenuPlacement('right-start')).toBe('left-start')
        expect(mirrorMenuSubmenuPlacement('right-end')).toBe('left-end')
        expect(mirrorMenuSubmenuPlacement('right')).toBe('left')
        expect(mirrorMenuSubmenuPlacement('left-start')).toBe('right-start')
        expect(mirrorMenuSubmenuPlacement('bottom-start')).toBe('bottom-start')
        expect(mirrorMenuSubmenuPlacement('top')).toBe('top')
    })
})

describe('MDCMenuSubmenu positioning (floating-ui)', () => {
    it('configures the offset/flip/shift middleware chain', async () => {
        resetSubmenuPositionGlobals()
        const submenu = new TestMenuSubmenu()
        submenu.stubAnchor = {} as unknown as HTMLElement
        submenu.stubSurface = stubSurface() as unknown as HTMLElement
        await submenu.updatePosition()
        const afterUpdate = readSubmenuPositionGlobals()
        expect(afterUpdate.computePositionCalls).toBe(1)
        const middleware = (afterUpdate.computePositionArgs?.[2] as { middleware: Array<{ name: string }> }).middleware
        expect(middleware.map((entry) => entry.name)).toEqual(['offset', 'flip', 'shift'])
    })

    it('tracks the trigger with autoUpdate and positions via computePosition', async () => {
        resetSubmenuPositionGlobals()
        const submenu = new TestMenuSubmenu()
        const anchor = {}
        const surface = stubSurface()
        submenu.stubAnchor = anchor as unknown as HTMLElement
        submenu.stubSurface = surface as unknown as HTMLElement
        submenu.placement = 'right-start'
        await submenu.show()
        const globals = readSubmenuPositionGlobals()
        expect(globals.autoUpdateCalls).toBe(1)
        expect(globals.autoUpdateArgs?.[0]).toBe(anchor)
        expect(globals.autoUpdateArgs?.[1]).toBe(surface)
        expect(globals.computePositionCalls).toBe(1)
        const update = globals.autoUpdateArgs?.[2] as () => void
        update()
        await flush()
        const afterUpdate = readSubmenuPositionGlobals()
        expect(afterUpdate.computePositionCalls).toBe(2)
        expect(afterUpdate.computePositionArgs?.[0]).toBe(anchor)
        expect(afterUpdate.computePositionArgs?.[1]).toBe(surface)
        expect(afterUpdate.computePositionArgs?.[2]).toMatchObject({ placement: 'right-start' })
        const middleware = (afterUpdate.computePositionArgs?.[2] as { middleware: Array<{ name: string }> }).middleware
        expect(middleware.map((entry) => entry.name)).toEqual(['offset', 'flip', 'shift'])
        expect(surface.style.setProperty).toHaveBeenCalledWith('left', '7px')
        expect(surface.style.setProperty).toHaveBeenCalledWith('top', '9px')
    })

    it('mirrors placement in RTL when positioning', async () => {
        resetSubmenuPositionGlobals()
        const submenu = new TestMenuSubmenu()
        submenu.stubAnchor = {} as unknown as HTMLElement
        submenu.stubSurface = stubSurface() as unknown as HTMLElement
        submenu.placement = 'right-start'
        ;(submenu as unknown as { isRtl: () => boolean }).isRtl = () => true
        await submenu.updatePosition()
        const afterUpdate = readSubmenuPositionGlobals()
        expect(afterUpdate.computePositionArgs?.[2]).toMatchObject({ placement: 'left-start' })
    })

    it('updatePosition is a no-op without a trigger or surface', async () => {
        resetSubmenuPositionGlobals()
        const submenu = new TestMenuSubmenu()
        await submenu.updatePosition()
        expect(readSubmenuPositionGlobals().computePositionCalls).toBe(0)
    })

    it('stops position tracking on hide and keeps the inline position styles', async () => {
        resetSubmenuPositionGlobals()
        const submenu = new TestMenuSubmenu()
        const surface = stubSurface()
        submenu.stubAnchor = {} as unknown as HTMLElement
        submenu.stubSurface = surface as unknown as HTMLElement
        await submenu.show()
        expect(readSubmenuPositionGlobals().autoUpdateCalls).toBe(1)
        await submenu.hide()
        expect(readSubmenuPositionGlobals().cleaned).toBe(true)
        // The inline styles must survive the close fade (`allow-discrete`
        // keeps the surface rendered until the transition ends); pulling
        // them mid-fade drops the surface back into flow and jumps width.
        expect(surface.style.removeProperty).not.toHaveBeenCalledWith('position')
        expect(surface.style.removeProperty).not.toHaveBeenCalledWith('left')
        expect(surface.style.removeProperty).not.toHaveBeenCalledWith('top')
    })
})

describe('MDCMenuSubmenu quick (animation skip)', () => {
    it('reflects quick in the surface classes so the .quick CSS is live', () => {
        const submenu = new TestMenuSubmenu()
        expect(submenu.renderClassState()['surface']).toBe(true)
        expect(submenu.renderClassState()['quick']).toBe(false)
        submenu.quick = true
        expect(submenu.renderClassState()['quick']).toBe(true)
    })

    it('runs the open/close animation hooks on show/hide unless quick', async () => {
        const submenu = new TestMenuSubmenu()
        await submenu.show()
        expect(submenu.animateCalls).toEqual(['open'])
        await submenu.hide()
        expect(submenu.animateCalls).toEqual(['open', 'close'])
    })

    it('skips the animation hooks when quick but still opens and closes', async () => {
        const submenu = new TestMenuSubmenu()
        submenu.quick = true
        await submenu.show()
        expect(submenu.open).toBe(true)
        await submenu.hide()
        expect(submenu.open).toBe(false)
        expect(submenu.animateCalls).toEqual([])
    })

    it('still opens via keyboard with quick and focuses the first item', async () => {
        const submenu = new TestMenuSubmenu()
        submenu.quick = true
        const focused: string[] = []
        submenu.stubItems = [stubItem(() => { focused.push('first') })]
        submenu.sendKey('Enter')
        expect(submenu.open).toBe(true)
        await flush()
        expect(focused).toEqual(['first'])
        expect(submenu.animateCalls).toEqual([])
    })

    it('propagates variant to nested children on slotchange', () => {
        const submenu = new TestMenuSubmenu()
        submenu.variant = 'vibrant'
        const childItem = { tagName: 'MDC-MENU-ITEM', variant: 'standard' }
        const childGroup = { tagName: 'MDC-MENU-GROUP', variant: 'standard' }
        Object.defineProperty(submenu, 'defaultSlotElements', {
            get: () => [childItem, childGroup],
            configurable: true,
        })
        ;(submenu as unknown as { handleSlotChange(): void })['handleSlotChange']()
        expect(childItem.variant).toBe('vibrant')
        expect(childGroup.variant).toBe('vibrant')
    })

    it('exposes rippleControl and focusRingControl only when not disabled', () => {
        const submenu = new TestMenuSubmenu()
        const trigger = {} as HTMLElement
        Object.defineProperty(submenu, 'triggerElement', { get: () => trigger, configurable: true })
        expect(submenu.rippleControl).toBe(trigger)
        expect(submenu.focusRingControl).toBe(trigger)
        submenu.disabled = true
        expect(submenu.rippleControl).toBeNull()
        expect(submenu.focusRingControl).toBeNull()
    })

    it('navigates nested items with ArrowDown, ArrowUp, Home, and End when open', async () => {
        const submenu = new TestMenuSubmenu()
        const focused: string[] = []
        const item1 = stubItem(() => { focused.push('item1') })
        const disabledItem = stubItem(() => { focused.push('disabled') }, true)
        const item2 = stubItem(() => { focused.push('item2') })
        submenu.stubItems = [item1, disabledItem, item2]
        await submenu.show()

        const down = submenu.sendKey('ArrowDown', [], item1 as unknown as EventTarget)
        expect(down.preventDefault).toHaveBeenCalled()
        expect(down.stopPropagation).toHaveBeenCalled()
        expect(focused).toEqual(['item2'])

        const wrapDown = submenu.sendKey('ArrowDown', [], item2 as unknown as EventTarget)
        expect(wrapDown.stopPropagation).toHaveBeenCalled()
        expect(focused).toEqual(['item2', 'item1'])

        const up = submenu.sendKey('ArrowUp', [], item1 as unknown as EventTarget)
        expect(up.stopPropagation).toHaveBeenCalled()
        expect(focused).toEqual(['item2', 'item1', 'item2'])

        submenu.sendKey('Home', [], item2 as unknown as EventTarget)
        expect(focused).toEqual(['item2', 'item1', 'item2', 'item1'])

        submenu.sendKey('End', [], item1 as unknown as EventTarget)
        expect(focused).toEqual(['item2', 'item1', 'item2', 'item1', 'item2'])
    })

    it('does not intercept ArrowDown when focus is on the submenu trigger itself', async () => {
        const submenu = new TestMenuSubmenu()
        const focused: string[] = []
        submenu.stubItems = [stubItem(() => { focused.push('item1') })]
        await submenu.show()

        const result = submenu.sendKey('ArrowDown', [], submenu)
        expect(result.preventDefault).not.toHaveBeenCalled()
        expect(result.stopPropagation).not.toHaveBeenCalled()
        expect(focused).toEqual([])
    })

    it('renders trigger with role="menuitem" and section-label slot before default slot', () => {
        const submenu = new TestMenuSubmenu()
        const tpl = (submenu as unknown as { render(): { strings: TemplateStringsArray } })['render']()
        const markup = tpl.strings.join('')
        expect(markup).toContain('role="menuitem"')
        expect(markup.indexOf('name="section-label"')).toBeLessThan(markup.indexOf('<slot @slotchange'))
    })

    it('avoids inset-inline-start on floating surface and uses valid ripple/icon token bridges', () => {
        const cssText = MenuSubmenuStyles.map((s) => s.cssText).join('\n')
        expect(cssText).not.toContain('inset-inline-start: 100%')
        expect(cssText).toContain('--mdc-ripple-hovered-color')
        expect(cssText).not.toContain('--mdc-ripple-enabled-')
        expect(cssText).toContain('--mdc-icon-size')
        expect(cssText).not.toContain('--mdc-icon-enabled-size')
    })
})
