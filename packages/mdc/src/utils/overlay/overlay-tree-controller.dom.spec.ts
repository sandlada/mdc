// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveControllerHost } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
    getOverlayTree,
    OverlayDismissReasons,
    OverlayIdAttribute,
    OverlayTreeController,
    OverlayTreeManager,
} from './index'

const createMockHost = (): ReactiveControllerHost & HTMLElement => {
    const el = document.createElement('div') as unknown as ReactiveControllerHost & HTMLElement
    el.addController = vi.fn()
    el.removeController = vi.fn()
    el.requestUpdate = vi.fn()
    Object.defineProperty(el, 'updateComplete', { value: Promise.resolve(true), configurable: true })
    return el
}

describe('OverlayTreeController', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        getOverlayTree(document).clear()
    })

    it('registers on hostConnected, sets OverlayIdAttribute, discovers nested parent, and unregisters on disconnect', async () => {
        const tree = new OverlayTreeManager()
        const parentHost = createMockHost()
        const parentSurface = document.createElement('div')
        parentHost.append(parentSurface)

        const childHost = createMockHost()
        const childSurface = document.createElement('div')
        childHost.append(childSurface)
        parentSurface.append(childHost)
        document.body.append(parentHost)

        const parentClose = vi.fn()
        const childClose = vi.fn()
        const parentCtrl = new OverlayTreeController(parentHost, {
            id: 'parent-node',
            tree,
            getSurfaceElement: () => parentSurface,
            onClose: parentClose,
        })
        const childCtrl = new OverlayTreeController(childHost, {
            id: 'child-node',
            tree,
            getSurfaceElement: () => childSurface,
            onClose: childClose,
        })

        parentCtrl.hostConnected()
        childCtrl.hostConnected()

        expect(parentHost.getAttribute(OverlayIdAttribute)).toBe('parent-node')
        expect(childHost.getAttribute(OverlayIdAttribute)).toBe('child-node')
        expect(tree.snapshot.get('child-node')?.parentId).toBe('parent-node')

        await parentCtrl.markOpen()
        await childCtrl.markOpen()
        expect(parentCtrl.isDeepestLeaf()).toBe(false)
        expect(childCtrl.isDeepestLeaf()).toBe(true)
        expect(parentCtrl.getOpenDescendantSurfaces()).toEqual([childSurface])

        await parentCtrl.markClosed(OverlayDismissReasons.Escape)
        expect(childClose).toHaveBeenCalledWith(OverlayDismissReasons.Escape)

        childCtrl.hostDisconnected()
        parentCtrl.hostDisconnected()
        expect(tree.snapshot.size).toBe(0)
    })

    it('supports explicit getParentOverlayId, exclusiveGroup, and setCloseHandler', async () => {
        const tree = new OverlayTreeManager()
        const hostA = createMockHost()
        const hostB = createMockHost()
        document.body.append(hostA, hostB)

        const closeHandlerA = vi.fn()
        const ctrlA = new OverlayTreeController(hostA, {
            id: 'a',
            tree,
            exclusiveGroup: 'ctx',
            getParentOverlayId: () => null,
        })
        ctrlA.setCloseHandler(closeHandlerA)
        const ctrlB = new OverlayTreeController(hostB, {
            id: 'b',
            tree,
            exclusiveGroup: 'ctx',
        })

        ctrlA.hostConnected()
        ctrlB.hostConnected()

        await ctrlA.markOpen()
        expect(ctrlA.isRegisteredOpen()).toBe(true)

        await ctrlB.markOpen()
        expect(closeHandlerA).toHaveBeenCalledWith(OverlayDismissReasons.Exclusive)
        expect(ctrlA.isRegisteredOpen()).toBe(false)
        expect(ctrlB.isRegisteredOpen()).toBe(true)
    })

    it('handles disconnected state safely and falls back to document overlay tree', async () => {
        const host = createMockHost()
        const ctrl = new OverlayTreeController(host)
        expect(ctrl.manager).toBeNull()
        expect(ctrl.isRegisteredOpen()).toBe(false)
        expect(ctrl.isDeepestLeaf()).toBe(false)
        expect(ctrl.getOpenDescendantSurfaces()).toEqual([])
        await expect(ctrl.markOpen()).resolves.toBeUndefined()
        await expect(ctrl.markClosed()).resolves.toBeUndefined()

        document.body.append(host)
        ctrl.hostConnected()
        expect(ctrl.manager).toBe(getOverlayTree(document))
        await ctrl.markOpen()
        expect(ctrl.isRegisteredOpen()).toBe(true)
        ctrl.hostDisconnected()
        expect(ctrl.manager).toBeNull()
    })
})
