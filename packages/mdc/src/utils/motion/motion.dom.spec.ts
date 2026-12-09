// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveControllerHost } from 'lit'
import { ContextProvider } from '@lit/context'
import { Duration, Easing } from '@sandlada/mdk'
import { html } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GlobalMDCContext, GlobalMDCContextProvider } from '../context-provider'
import { fixture } from '../testing/fixture'
import {
    MotionRole,
    MotionScheme,
    MotionSpeed,
    resolveElementMotionScheme,
    resolveMotionToken,
    runScaleFadeTransition,
} from './index'
import { OverlayPlacements, OverlayWaapiMotionController } from '../overlay'
import '../../components/bottom-sheet/bottom-sheet'
import type { BottomSheet } from '../../components/bottom-sheet/bottom-sheet'
import '../../components/side-sheet/side-sheet'
import type { SideSheet } from '../../components/side-sheet/side-sheet'
import '../../components/dialog/basic-dialog'
import type { BasicDialog } from '../../components/dialog/basic-dialog'
import { BasicDialogStyle, FullscreenDialogStyle } from '../../components/dialog/internal/dialog.style'
import '../../components/pull-to-refresh/pull-to-refresh'
import type { PullToRefresh } from '../../components/pull-to-refresh/pull-to-refresh'
import '../../components/carousel/carousel'
import '../../components/carousel/carousel-item'
import type { Carousel } from '../../components/carousel/carousel'

const stubReducedMotion = (matches: boolean) => {
    vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query.includes('prefers-reduced-motion') ? matches : false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
    }))
}

afterEach(() => {
    GlobalMDCContextProvider.reset()
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

describe('resolveElementMotionScheme (DOM & GlobalMDCContext)', () => {
    it('reads GlobalMDCContext when attached and defaults to expressive when detached', () => {
        const el = document.createElement('div')
        document.body.append(el)
        expect(resolveElementMotionScheme(el)).toBe('expressive')

        GlobalMDCContextProvider.attach({
            motion: { scheme: 'standard' },
        } as never)
        expect(resolveElementMotionScheme(el)).toBe('standard')
        expect(resolveElementMotionScheme(null)).toBe('standard')

        GlobalMDCContextProvider.setConfig({
            motion: { scheme: 'expressive' },
        } as never)
        expect(resolveElementMotionScheme(el)).toBe('expressive')
    })

    it('prefers scoped ContextProvider, motion-scheme attribute, and override in order, and respects ignore-global-config', () => {
        GlobalMDCContextProvider.attach({
            motion: { scheme: 'standard' },
        } as never)

        const scope = document.createElement('div')
        const child = document.createElement('div')
        scope.append(child)
        document.body.append(scope)

        new ContextProvider(scope, {
            context: GlobalMDCContext,
            initialValue: { ripple: {}, focusRing: {}, elevation: {}, motion: { scheme: 'expressive' } } as never,
        })

        expect(resolveElementMotionScheme(child)).toBe('expressive')

        child.setAttribute('motion-scheme', 'standard')
        expect(resolveElementMotionScheme(child)).toBe('standard')
        expect(resolveElementMotionScheme(child, 'expressive')).toBe('expressive')

        child.removeAttribute('motion-scheme')
        child.setAttribute('ignore-global-config', '')
        expect(resolveElementMotionScheme(child)).toBe('expressive')
    })
})

describe('runScaleFadeTransition with MotionScheme', () => {
    it('uses Expressive vs Standard tokens and respects GlobalMDCContext', () => {
        stubReducedMotion(false)
        const el = document.createElement('div')
        document.body.append(el)
        const animate = vi.fn(() => ({
            finished: Promise.resolve(),
            cancel: vi.fn(),
            addEventListener: vi.fn(),
        }))
        el.animate = animate as unknown as typeof el.animate

        const tracker = new Set<Animation>()
        runScaleFadeTransition(tracker, el, true, { opacity: '0', transform: '' })
        expect(animate.mock.calls[0][1]).toMatchObject({
            duration: Duration.ExpressiveFastSpatial.Value,
            easing: Easing.ExpressiveFastSpatial.ToCSSValue(),
        })

        runScaleFadeTransition(tracker, el, true, { opacity: '0', transform: '' }, { motionScheme: MotionScheme.Standard })
        expect(animate.mock.calls[1][1]).toMatchObject({
            duration: Duration.StandardFastSpatial.Value,
            easing: Easing.StandardFastSpatial.ToCSSValue(),
        })

        GlobalMDCContextProvider.attach({ motion: { scheme: 'standard' } } as never)
        runScaleFadeTransition(tracker, el, true, { opacity: '0', transform: '' })
        expect(animate.mock.calls[2][1]).toMatchObject({
            duration: Duration.StandardFastSpatial.Value,
            easing: Easing.StandardFastSpatial.ToCSSValue(),
        })
    })
})

describe('Motion consumers MotionScheme integration', () => {
    it('OverlayWaapiMotionController resolves Expressive and Standard tokens and skips on reduced motion', async () => {
        stubReducedMotion(false)
        const host = document.createElement('div') as unknown as ReactiveControllerHost & HTMLElement
        host.addController = vi.fn()
        host.removeController = vi.fn()
        host.requestUpdate = vi.fn()
        Object.defineProperty(host, 'updateComplete', { value: Promise.resolve(true), configurable: true })
        const surface = document.createElement('div')
        document.body.append(host, surface)
        const cancel = vi.fn()
        const animate = vi.fn((_keyframes: Keyframe[] | PropertyIndexedKeyframes | null, _options?: number | KeyframeAnimationOptions) => ({
            finished: Promise.resolve(),
            cancel,
        }))
        surface.animate = animate as unknown as typeof surface.animate

        let scheme: 'expressive' | 'standard' = 'expressive'
        const motion = new OverlayWaapiMotionController(host as never, {
            getSurfaceElement: () => surface,
            getPlacement: () => OverlayPlacements.Bottom,
            motionScheme: () => scheme,
        })

        await motion.animate('open')
        expect(animate.mock.calls[0][1]).toMatchObject({
            duration: Duration.ExpressiveFastSpatial.Value,
            easing: Easing.ExpressiveFastSpatial.ToCSSValue(),
        })

        scheme = 'standard'
        await motion.animate('open')
        expect(animate.mock.calls[1][1]).toMatchObject({
            duration: Duration.StandardFastSpatial.Value,
            easing: Easing.StandardFastSpatial.ToCSSValue(),
        })

        stubReducedMotion(true)
        await motion.animate('open')
        expect(animate).toHaveBeenCalledTimes(2)

        stubReducedMotion(false)
        const pending = Promise.withResolvers<void>()
        animate.mockReturnValueOnce({
            finished: pending.promise,
            cancel,
        })
        const running = motion.animate('close')
        motion.hostDisconnected()
        expect(cancel).toHaveBeenCalledTimes(1)
        pending.resolve()
        await running
    })

    it('BottomSheet applies motionScheme to open/close animations and honors reduced motion', async () => {
        stubReducedMotion(false)
        const sheet = await fixture<BottomSheet>(html`<mdc-bottom-sheet motion-scheme="standard"></mdc-bottom-sheet>`)
        const container = sheet.shadowRoot!.querySelector<HTMLElement>('.container')!
        const scrim = sheet.shadowRoot!.querySelector<HTMLElement>('.scrim')!
        const animateSpy = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }))
        container.animate = animateSpy as unknown as typeof container.animate
        scrim.animate = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() })) as unknown as typeof scrim.animate

        await sheet.show('full')
        const standardOpen = resolveMotionToken('standard')(MotionRole.Spatial)(MotionSpeed.Default)
        expect(animateSpy.mock.calls[0][1]).toMatchObject({
            duration: standardOpen.duration.Value,
            easing: standardOpen.easing.ToCSSValue(),
        })

        stubReducedMotion(true)
        await sheet.hide()
        expect(animateSpy).toHaveBeenCalledTimes(1)
    })

    it('SideSheet applies motionScheme to open/close animations and honors reduced motion', async () => {
        stubReducedMotion(false)
        const sheet = await fixture<SideSheet>(html`<mdc-side-sheet motion-scheme="standard"></mdc-side-sheet>`)
        const container = sheet.shadowRoot!.querySelector<HTMLElement>('.container')!
        const animateSpy = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }))
        container.animate = animateSpy as unknown as typeof container.animate

        await sheet.show()
        const standardOpen = resolveMotionToken('standard')(MotionRole.Spatial)(MotionSpeed.Default)
        expect(animateSpy.mock.calls[0][1]).toMatchObject({
            duration: standardOpen.duration.Value,
            easing: standardOpen.easing.ToCSSValue(),
        })

        stubReducedMotion(true)
        await sheet.hide()
        expect(animateSpy).toHaveBeenCalledTimes(1)
    })

    it('Dialog exposes motion-scheme CSS rules and inherits GlobalMDCContext standard scheme', async () => {
        expect(BasicDialogStyle.cssText).toContain(":host([motion-scheme='standard'])")
        expect(FullscreenDialogStyle.cssText).toContain(":host([motion-scheme='standard'])")

        GlobalMDCContextProvider.attach({ motion: { scheme: 'standard' } } as never)
        const dialog = await fixture<BasicDialog>(html`<mdc-basic-dialog quick></mdc-basic-dialog>`)
        const standardEnter = resolveMotionToken('standard')(MotionRole.Spatial)(MotionSpeed.Default)
        expect(dialog.style.getPropertyValue('--_enter-easing')).toBe(standardEnter.easing.ToCSSValue())
    })

    it('PullToRefresh supports motionScheme context override and disables .animating on reduced motion', async () => {
        GlobalMDCContextProvider.attach({ motion: { scheme: 'standard' } } as never)
        stubReducedMotion(false)
        const ptr = await fixture<PullToRefresh>(html`<mdc-pull-to-refresh></mdc-pull-to-refresh>`)
        const standardSettle = resolveMotionToken('standard')(MotionRole.Spatial)(MotionSpeed.Fast)
        expect(ptr.style.getPropertyValue('--_settle-easing')).toBe(standardSettle.easing.ToCSSValue())
        expect(ptr.shadowRoot!.querySelector('.indicator-layer')?.classList.contains('animating')).toBe(true)

        stubReducedMotion(true)
        ptr.requestUpdate()
        await ptr.updateComplete
        expect(ptr.shadowRoot!.querySelector('.indicator-layer')?.classList.contains('animating')).toBe(false)
    })

    it('Carousel reflects motion-scheme attribute', async () => {
        const carousel = await fixture<Carousel>(html`
            <mdc-carousel motion-scheme="standard">
                <mdc-carousel-item label="1"></mdc-carousel-item>
            </mdc-carousel>
        `)
        expect(carousel.motionScheme).toBe('standard')
        expect(carousel.getAttribute('motion-scheme')).toBe('standard')
    })
})
