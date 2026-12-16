// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { computePosition } from '@floating-ui/dom'
import { html, LitElement } from 'lit'
import { customElement, property, query } from 'lit/decorators.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
    getOverlayTree,
    OverlayDismissReasons,
    OverlayEscapeController,
    OverlayFocusReturnController,
    OverlayOutsideClickController,
    OverlayPlacements,
    OverlayPositioningController,
    OverlayPresenceController,
    OverlayPresencePhases,
    OverlayTopLayerController,
    OverlayTreeController,
    OverlayWaapiMotionController,
} from './index'

vi.mock(import('@floating-ui/dom'), async (importOriginal) => {
    const actual = await importOriginal()
    return { ...actual, computePosition: vi.fn(actual.computePosition) }
})

@customElement('test-overlay-host')
class TestOverlayHost extends LitElement {
    @property({ type: Boolean, reflect: true })
    public open = false

    @property({ type: Boolean })
    public quick = true

    @property({ type: String })
    public placement: OverlayPlacements = OverlayPlacements.BottomStart

    @query('.anchor')
    public readonly anchorEl!: HTMLElement | null

    @query('.surface')
    public readonly surfaceEl!: HTMLElement | null

    public readonly tree = new OverlayTreeController(this, {
        getSurfaceElement: () => this.surfaceEl,
    })

    public readonly positioning = new OverlayPositioningController(this, {
        getSurfaceElement: () => this.surfaceEl,
        getAnchorElement: () => this.anchorEl,
        placement: () => this.placement,
        offset: 8,
    })

    public readonly outsideClick = new OverlayOutsideClickController(this, {
        getBoundaries: () => [
            this.surfaceEl,
            this.anchorEl,
            ...this.tree.getOpenDescendantSurfaces(),
        ],
        onDismiss: (reason) => { void this.presence.hide(reason) },
    })

    public readonly escape = new OverlayEscapeController(this, {
        canDismiss: () => this.tree.isDeepestLeaf(),
        stopImmediatePropagation: true,
        onDismiss: (reason) => { void this.presence.hide(reason) },
    })

    public readonly focusReturn = new OverlayFocusReturnController(this)

    public readonly motion = new OverlayWaapiMotionController(this, {
        getSurfaceElement: () => this.surfaceEl,
        getPlacement: () => this.placement,
        quick: () => this.quick,
    })

    public readonly presence = new OverlayPresenceController(this, {
        tree: this.tree,
        positioning: this.positioning,
        dismissals: [this.outsideClick, this.escape],
        focusReturn: this.focusReturn,
        animator: this.motion,
        deferOpenChangeOnClose: true,
        onOpenChange: (nextOpen) => {
            this.open = nextOpen
        },
    })

    public show(): Promise<void> {
        return this.presence.show()
    }

    public showAt(x: number, y: number): Promise<void> {
        return this.presence.showAt(x, y)
    }

    public hide(reason?: OverlayDismissReasons): Promise<void> {
        return this.presence.hide(reason)
    }

    protected override render() {
        return html`
            <div class="anchor"><slot name="trigger"></slot></div>
            <div class="surface" tabindex="-1"><slot></slot></div>
        `
    }
}

describe('OverlayPresenceController nested overlays & lifecycle', () => {
    const mounted: HTMLElement[] = []

    afterEach(() => {
        while (mounted.length > 0) {
            mounted.pop()?.remove()
        }
        getOverlayTree(document).clear()
    })

    const mountOverlay = async () => {
        const host = document.createElement('test-overlay-host') as TestOverlayHost
        host.quick = true
        document.body.append(host)
        mounted.push(host)
        await host.updateComplete
        return host
    }

    it('lets a hide request supersede an opening that has not rendered yet', async () => {
        const host = await mountOverlay()
        const opening = host.showAt(10, 20)
        await host.hide()
        await opening
        expect(host.open).toBe(false)
        expect(host.presence.phase).toBe(OverlayPresencePhases.Closed)
    })

    it('opens a queued request when the host first connects', async () => {
        const host = document.createElement('test-overlay-host') as TestOverlayHost
        host.quick = true
        const opening = host.showAt(10, 20)
        document.body.append(host)
        mounted.push(host)

        await opening
        expect(host.open).toBe(true)
        expect(host.presence.phase).toBe(OverlayPresencePhases.Open)
    })

    it('ignores previous positioning results after removal and reconnect', async () => {
        const host = await mountOverlay()
        const oldPosition = Promise.withResolvers<Awaited<ReturnType<typeof computePosition>>>()
        vi.mocked(computePosition).mockReturnValueOnce(oldPosition.promise)
        const opening = host.showAt(10, 20)
        await vi.waitFor(() => expect(host.open).toBe(true))
        const surface = host.surfaceEl!

        host.remove()
        document.body.append(host)
        await host.showAt(40, 50)
        const currentLeft = surface.style.left
        oldPosition.resolve({ x: 987, y: 654, placement: 'left', strategy: 'fixed', middlewareData: {} })
        await opening

        expect(surface.style.left).toBe(currentLeft)
    })

    it('keeps active leaves isolated between documents', async () => {
        const documentA = document.implementation.createHTMLDocument('Overlay A')
        const documentB = document.implementation.createHTMLDocument('Overlay B')
        const treeA = getOverlayTree(documentA)
        const treeB = getOverlayTree(documentB)
        treeA.register('first')
        treeB.register('second')
        await treeA.markOpen('first')
        await treeB.markOpen('second')

        expect(getOverlayTree(documentA).getDeepestActiveLeafId()).toBe('first')
        expect(getOverlayTree(documentB).getDeepestActiveLeafId()).toBe('second')
    })

    it('keeps parent open when interacting with child, closes leaf-first on Escape, and cascades close from parent', async () => {
        const parent = document.createElement('test-overlay-host') as TestOverlayHost
        parent.quick = true
        parent.innerHTML = `
            <button slot="trigger" type="button">Open Parent</button>
            <test-overlay-host id="child-overlay" quick>
                <button slot="trigger" type="button">Open Child</button>
                <div class="child-body">Nested Child Surface</div>
            </test-overlay-host>
        `
        document.body.appendChild(parent)
        mounted.push(parent)
        await parent.updateComplete

        const child = parent.querySelector<TestOverlayHost>('#child-overlay')!
        await child.updateComplete

        await parent.show()
        await child.show()
        expect(parent.open).toBe(true)
        expect(child.open).toBe(true)

        const childSurface = child.surfaceEl!
        childSurface.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
        await new Promise((r) => setTimeout(r, 20))
        expect(parent.open).toBe(true)
        expect(child.open).toBe(true)

        await parent.showAt(10, 20)

        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await new Promise((r) => setTimeout(r, 20))
        expect(child.open).toBe(false)
        expect(parent.open).toBe(true)

        await child.show()
        expect(child.open).toBe(true)
        await parent.hide()
        await new Promise((r) => setTimeout(r, 20))
        expect(parent.open).toBe(false)
        expect(child.open).toBe(false)
    })

    it('deduplicates double show() while disconnected and resolves pendingOpen on hostDisconnected', async () => {
        const host = document.createElement('test-overlay-host') as TestOverlayHost
        host.quick = true
        vi.mocked(computePosition).mockClear()
        const first = host.show()
        const second = host.show()

        document.body.append(host)
        mounted.push(host)
        await Promise.all([first, second])
        expect(host.open).toBe(true)
        expect(computePosition).toHaveBeenCalledTimes(1)

        await host.hide()
        host.remove()
        const pendingAfterRemove = host.show()
        host.disconnectedCallback()
        await pendingAfterRemove
        expect(host.open).toBe(false)
    })

    it('follows Pitfall #13 open and close phase ordering across all collaborators', async () => {
        const events: string[] = []
        const host = document.createElement('div') as unknown as TestOverlayHost
        document.body.append(host)
        mounted.push(host)
        Object.assign(host, {
            addController: vi.fn(),
            updateComplete: Promise.resolve(true),
        })

        const tree = {
            overlayId: 'pitfall-13',
            markOpen: vi.fn(async () => { events.push('tree.markOpen') }),
            markClosed: vi.fn(async () => { events.push('tree.markClosed') }),
            setCloseHandler: vi.fn(),
        }
        const topLayer = {
            show: vi.fn(() => { events.push('topLayer.show') }),
            hide: vi.fn(() => { events.push('topLayer.hide') }),
        }
        const positioning = {
            start: vi.fn(() => { events.push('positioning.start') }),
            stop: vi.fn(() => { events.push('positioning.stop') }),
            update: vi.fn(async () => { events.push('positioning.update') }),
            clearVirtualPoint: vi.fn(),
        }
        const dismissal = {
            attach: vi.fn(() => { events.push('dismissal.attach') }),
            detach: vi.fn(() => { events.push('dismissal.detach') }),
        }
        const focusReturn = {
            capture: vi.fn(() => { events.push('focusReturn.capture') }),
            restore: vi.fn(() => { events.push('focusReturn.restore') }),
        }
        const enterGate = Promise.withResolvers<void>()
        const exitGate = Promise.withResolvers<void>()
        const animator = {
            shouldAnimate: () => true,
            animate: vi.fn(async (mode: 'open' | 'close') => {
                events.push(`animate.${mode}:start`)
                await (mode === 'open' ? enterGate.promise : exitGate.promise)
                events.push(`animate.${mode}:end`)
            }),
            stop: vi.fn(),
        }

        const presence = new OverlayPresenceController(host, {
            tree,
            topLayer: topLayer as unknown as OverlayTopLayerController,
            positioning,
            dismissals: [dismissal],
            focusReturn,
            animator,
            onOpenChange: (open) => { events.push(`openChange:${open}`) },
            onPhaseChange: (phase) => { events.push(`phase:${phase}`) },
            onPlaced: () => { events.push('onPlaced') },
            onShown: () => { events.push('onShown') },
            beforeHideChildren: async () => { events.push('beforeHideChildren') },
            onHidden: () => { events.push('onHidden') },
        })
        presence.hostConnected()

        const showing = presence.show()
        await vi.waitFor(() => expect(events).toContain('animate.open:start'))
        expect(events).toEqual([
            'phase:mounting',
            'focusReturn.capture',
            'openChange:true',
            'tree.markOpen',
            'topLayer.show',
            'positioning.start',
            'positioning.update',
            'phase:placed',
            'dismissal.attach',
            'onPlaced',
            'phase:entering',
            'animate.open:start',
        ])
        enterGate.resolve()
        await showing
        expect(events.slice(-2)).toEqual(['phase:open', 'onShown'])

        events.length = 0
        const hiding = presence.hide(OverlayDismissReasons.Escape)
        await vi.waitFor(() => expect(events).toContain('animate.close:start'))
        // During closing animation, topLayer and positioning stay active
        expect(topLayer.hide).not.toHaveBeenCalled()
        expect(positioning.stop).not.toHaveBeenCalled()

        // toggle() during Closing re-opens rather than toggling closed
        expect(events).toEqual([
            'dismissal.detach',
            'beforeHideChildren',
            'tree.markClosed',
            'phase:closing',
            'openChange:false',
            'animate.close:start',
        ])
        exitGate.resolve()
        await hiding
        expect(events.slice(-6)).toEqual([
            'animate.close:end',
            'topLayer.hide',
            'positioning.stop',
            'phase:closed',
            'focusReturn.restore',
            'onHidden',
        ])
    })

    it('toggle() opens when Closing and closes when Open', async () => {
        const exitGate = Promise.withResolvers<void>()
        const host = document.createElement('div') as unknown as TestOverlayHost
        document.body.append(host)
        mounted.push(host)
        Object.assign(host, {
            addController: vi.fn(),
            updateComplete: Promise.resolve(true),
        })
        let openState = false
        const presence = new OverlayPresenceController(host, {
            animator: {
                shouldAnimate: () => true,
                animate: vi.fn(async (mode: 'open' | 'close') => {
                    if (mode === 'close') {
                        await exitGate.promise
                    }
                }),
                stop: vi.fn(),
            },
            onOpenChange: (next) => { openState = next },
        })
        presence.hostConnected()

        await presence.toggle()
        expect(openState).toBe(true)
        expect(presence.phase).toBe(OverlayPresencePhases.Open)

        const hiding = presence.toggle()
        await vi.waitFor(() => expect(presence.phase).toBe(OverlayPresencePhases.Closing))
        // Toggling while Closing must re-open
        await presence.toggle()
        exitGate.resolve()
        await hiding
        expect(openState).toBe(true)
        expect(presence.phase).toBe(OverlayPresencePhases.Open)
    })

    it('syncOpenSideEffects handles external open/close and restart repositioning', () => {
        let hostOpen = true
        const host = document.createElement('div') as unknown as TestOverlayHost
        document.body.append(host)
        mounted.push(host)
        Object.assign(host, {
            addController: vi.fn(),
            updateComplete: Promise.resolve(true),
        })
        const topLayer = { show: vi.fn(), hide: vi.fn() }
        let tracking = false
        const positioning = {
            start: vi.fn(() => { tracking = true }),
            stop: vi.fn(() => { tracking = false }),
            update: vi.fn(async () => {}),
            isTracking: () => tracking,
            clearVirtualPoint: vi.fn(),
        }
        const dismissal = { attach: vi.fn(), detach: vi.fn() }
        const presence = new OverlayPresenceController(host, {
            topLayer,
            positioning,
            dismissals: [dismissal],
            isHostOpen: () => hostOpen,
            onOpenChange: vi.fn(),
        })
        presence.hostConnected()

        expect(presence.phase).toBe(OverlayPresencePhases.Open)
        expect(topLayer.show).toHaveBeenCalledTimes(1)
        expect(positioning.start).toHaveBeenCalledTimes(1)
        expect(dismissal.attach).toHaveBeenCalledTimes(1)

        presence.syncOpenSideEffects(true)
        expect(positioning.start).toHaveBeenCalledTimes(2)

        hostOpen = false
        presence.syncOpenSideEffects(false)
        expect(presence.phase).toBe(OverlayPresencePhases.Closed)
        expect(topLayer.hide).toHaveBeenCalledTimes(1)
        expect(positioning.stop).toHaveBeenCalledTimes(1)
        expect(dismissal.detach).toHaveBeenCalledTimes(1)
    })

    it('cancels an in-flight open() when syncOpenSideEffects(false) resets state, without breaking Closing hide()', async () => {
        let hostOpen = false
        const positionGate = Promise.withResolvers<void>()
        const exitGate = Promise.withResolvers<void>()
        const host = document.createElement('div') as unknown as TestOverlayHost
        document.body.append(host)
        mounted.push(host)
        Object.assign(host, {
            addController: vi.fn(),
            updateComplete: Promise.resolve(true),
        })

        const topLayer = { show: vi.fn(), hide: vi.fn() }
        const positioning = {
            start: vi.fn(),
            stop: vi.fn(),
            update: vi.fn(() => positionGate.promise),
            clearVirtualPoint: vi.fn(),
        }
        const dismissal = { attach: vi.fn(), detach: vi.fn() }
        const onShown = vi.fn()
        const onHidden = vi.fn()

        const presence = new OverlayPresenceController(host, {
            topLayer: topLayer as unknown as OverlayTopLayerController,
            positioning,
            dismissals: [dismissal],
            animator: {
                shouldAnimate: (mode) => mode === 'close',
                animate: vi.fn(async () => { await exitGate.promise }),
                stop: vi.fn(),
            },
            isHostOpen: () => hostOpen,
            onOpenChange: (next) => { hostOpen = next },
            onShown,
            onHidden,
        })
        presence.hostConnected()

        const opening = presence.show()
        await vi.waitFor(() => expect(positioning.update).toHaveBeenCalledTimes(1))
        expect(presence.phase).toBe(OverlayPresencePhases.Mounting)

        hostOpen = false
        presence.syncOpenSideEffects(false)
        expect(presence.phase).toBe(OverlayPresencePhases.Closed)
        expect(presence.opened).toBe(false)

        positionGate.resolve()
        await opening
        expect(presence.phase).toBe(OverlayPresencePhases.Closed)
        expect(presence.opened).toBe(false)
        expect(onShown).not.toHaveBeenCalled()

        // Re-open with instant positioning, then verify syncOpenSideEffects(false) during Closing does not abort hide()
        positioning.update.mockImplementation(async () => {})
        await presence.show()
        expect(presence.phase).toBe(OverlayPresencePhases.Open)

        const hiding = presence.hide()
        await vi.waitFor(() => expect(presence.phase).toBe(OverlayPresencePhases.Closing))
        presence.syncOpenSideEffects(false)
        exitGate.resolve()
        await hiding
        expect(presence.phase).toBe(OverlayPresencePhases.Closed)
        expect(onHidden).toHaveBeenCalledTimes(1)
    })

    it('aborts open() when hide() runs synchronously inside onPlaced or onOpenChange(true)', async () => {
        // Case A: synchronous hide() inside onPlaced without an open animator
        const detachedHostA = document.createElement('div') as unknown as TestOverlayHost
        Object.assign(detachedHostA, {
            addController: vi.fn(),
            updateComplete: Promise.resolve(true),
        })
        const onShownA = vi.fn()
        const onHiddenA = vi.fn()
        const topLayerA = { show: vi.fn(), hide: vi.fn() }
        const dismissalA = { attach: vi.fn(), detach: vi.fn() }

        const presenceA = new OverlayPresenceController(detachedHostA, {
            queueWhenDisconnected: false,
            topLayer: topLayerA as unknown as OverlayTopLayerController,
            dismissals: [dismissalA],
            onOpenChange: vi.fn(),
            onPlaced: () => { void presenceA.hide() },
            onShown: onShownA,
            onHidden: onHiddenA,
        })
        await presenceA.show()

        expect(presenceA.opened).toBe(false)
        expect(presenceA.phase).toBe(OverlayPresencePhases.Closed)
        expect(onShownA).not.toHaveBeenCalled()
        expect(onHiddenA).toHaveBeenCalledTimes(1)
        expect(topLayerA.hide).toHaveBeenCalledTimes(1)
        expect(dismissalA.detach).toHaveBeenCalledTimes(1)

        // Case B: synchronous hide() inside onOpenChange(true) without tree and with !host.isConnected
        const detachedHostB = document.createElement('div') as unknown as TestOverlayHost
        Object.assign(detachedHostB, {
            addController: vi.fn(),
            updateComplete: Promise.resolve(true),
        })
        const onPlacedB = vi.fn()
        const onShownB = vi.fn()
        const onHiddenB = vi.fn()
        const topLayerB = { show: vi.fn(), hide: vi.fn() }
        const positioningB = {
            start: vi.fn(),
            stop: vi.fn(),
            update: vi.fn(async () => {}),
            clearVirtualPoint: vi.fn(),
        }

        const presenceB = new OverlayPresenceController(detachedHostB, {
            queueWhenDisconnected: false,
            topLayer: topLayerB as unknown as OverlayTopLayerController,
            positioning: positioningB,
            onOpenChange: (open) => {
                if (open) {
                    void presenceB.hide()
                }
            },
            onPlaced: onPlacedB,
            onShown: onShownB,
            onHidden: onHiddenB,
        })
        await presenceB.show()

        expect(presenceB.opened).toBe(false)
        expect(presenceB.phase).toBe(OverlayPresencePhases.Closed)
        expect(topLayerB.show).not.toHaveBeenCalled()
        expect(positioningB.start).not.toHaveBeenCalled()
        expect(onPlacedB).not.toHaveBeenCalled()
        expect(onShownB).not.toHaveBeenCalled()
        expect(onHiddenB).toHaveBeenCalledTimes(1)
    })

    it('covers phase getters, cancelable onBeforeShow/onBeforeHide, updatePosition guards, and closeFromTree', async () => {
        const host = Object.assign(document.createElement('div'), {
            addController   : vi.fn(),
            removeController: vi.fn(),
            requestUpdate   : vi.fn(),
            updateComplete  : Promise.resolve(true),
        })
        document.body.append(host)
        mounted.push(host)

        let allowShow = false
        let allowHide = false
        let closeHandler: ((reason: OverlayDismissReasons) => Promise<void> | void) | null = null
        let registeredOpen = false
        const positioning = {
            start            : vi.fn(),
            stop             : vi.fn(),
            update           : vi.fn(async () => {}),
            clearVirtualPoint: vi.fn(),
            isTracking       : () => false,
        }
        const tree = {
            overlayId       : 'tree-1',
            markOpen        : vi.fn(async () => { registeredOpen = true }),
            markClosed      : vi.fn(async () => { registeredOpen = false }),
            isRegisteredOpen: () => registeredOpen,
            setCloseHandler : (h: (reason: OverlayDismissReasons) => Promise<void> | void) => { closeHandler = h },
        }
        const onOpenChange = vi.fn()
        const onHidden = vi.fn()

        const presence = new OverlayPresenceController(host, {
            tree,
            positioning,
            onBeforeShow: () => allowShow,
            onBeforeHide: () => allowHide,
            onOpenChange,
            onHidden,
        })
        presence.hostConnected()

        // Closed state getters & updatePosition no-op
        expect(presence.isMounted).toBe(false)
        expect(presence.isPlaced).toBe(false)
        expect(presence.isEntering).toBe(false)
        expect(presence.isClosing).toBe(false)
        await presence.updatePosition()
        expect(positioning.update).not.toHaveBeenCalled()

        // onBeforeShow returning false aborts show()
        await presence.show()
        expect(presence.opened).toBe(false)

        // Allow show() -> becomes Open
        allowShow = true
        await presence.show()
        expect(presence.opened).toBe(true)
        expect(presence.isMounted).toBe(true)
        expect(presence.isPlaced).toBe(true)

        // Repeated show() while Open without virtual point is a no-op
        await presence.show()
        expect(positioning.update).toHaveBeenCalledTimes(1)

        // updatePosition() updates while Open
        await presence.updatePosition()
        expect(positioning.update).toHaveBeenCalledTimes(2)

        // onBeforeHide returning false aborts hide()
        await presence.hide()
        expect(presence.opened).toBe(true)

        // closeFromTree closes open overlay and fires onHidden
        registeredOpen = false
        await closeHandler!(OverlayDismissReasons.Exclusive)
        expect(presence.opened).toBe(false)
        expect(presence.phase).toBe(OverlayPresencePhases.Closed)
        expect(onHidden).toHaveBeenCalledWith(OverlayDismissReasons.Exclusive)

        // closeFromTree when already Closed is a no-op
        await closeHandler!(OverlayDismissReasons.Exclusive)
        expect(onHidden).toHaveBeenCalledTimes(1)

        // syncOpenSideEffects registers open/closed on tree
        Object.defineProperty(host, 'open', { configurable: true, writable: true, value: true })
        presence.syncOpenSideEffects(false)
        expect(tree.markOpen).toHaveBeenCalledTimes(2)
        Object.defineProperty(host, 'open', { configurable: true, writable: true, value: false })
        presence.syncOpenSideEffects(false)
        expect(tree.markClosed).toHaveBeenCalledTimes(1)
    })
})
