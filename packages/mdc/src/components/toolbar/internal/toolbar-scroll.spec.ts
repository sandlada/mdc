/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import fc from 'fast-check'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ToolbarScrollBehavior } from '../toolbar.interface'
import { attachToolbarScrollTarget } from './toolbar-scroll'

interface FakeScrollHandle {
    readonly element: HTMLElement
    dispatchScroll: () => void
    listenerCount: () => number
}

const createFakeScrollTarget = (initialScrollTop = 0): FakeScrollHandle => {
    const listeners = new Set<EventListenerOrEventListenerObject>()
    const partial: Partial<HTMLElement> = {
        scrollTop: initialScrollTop,
        addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => {
            if (type === 'scroll') listeners.add(listener)
        },
        removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => {
            if (type === 'scroll') listeners.delete(listener)
        },
    }
    const element = partial as HTMLElement
    return {
        element,
        dispatchScroll: () => {
            for (const listener of listeners) {
                if (typeof listener === 'function') listener({ type: 'scroll' } as Event)
            }
        },
        listenerCount: () => listeners.size,
    }
}

const asHTMLElement = (partial: Partial<HTMLElement>): HTMLElement => partial as HTMLElement
const asWindow = (partial: Partial<Window>): Window => partial as Window

const stubFakeDocument = (overrides: {
    querySelector?: (selector: string) => HTMLElement | null
    scrollTop?: number
} = {}): void => {
    vi.stubGlobal('document', {
        querySelector: overrides.querySelector ?? (() => null),
        documentElement: { scrollTop: overrides.scrollTop ?? 0 },
    })
}

afterEach(() => {
    vi.unstubAllGlobals()
})

describe('toolbar-scroll attachToolbarScrollTarget', () => {
    describe('guard and target resolution branches', () => {
        it('returns null when document is undefined (SSR / node without DOM)', () => {
            const target = createFakeScrollTarget(0)
            const host = asHTMLElement({})
            const binding = attachToolbarScrollTarget(
                host,
                ToolbarScrollBehavior.ExitAlways,
                target.element,
                vi.fn(),
            )
            expect(binding).toBeNull()
            expect(target.listenerCount()).toBe(0)
        })

        it.each([
            { label: 'pinned behavior', behavior: ToolbarScrollBehavior.Pinned },
            { label: 'unknown behavior string', behavior: 'invalid-behavior' as ToolbarScrollBehavior },
        ])('returns null when scrollBehavior is $label', ({ behavior }) => {
            stubFakeDocument()
            const target = createFakeScrollTarget(0)
            const binding = attachToolbarScrollTarget(
                asHTMLElement({}),
                behavior,
                target.element,
                vi.fn(),
            )
            expect(binding).toBeNull()
        })

        it.each([
            { label: 'null target', scrollTarget: null },
            { label: 'empty selector string', scrollTarget: '' },
            { label: 'unmatched selector string', scrollTarget: '#missing-scroller' },
            { label: 'non-object primitive', scrollTarget: 42 },
        ])('returns null for $label', ({ scrollTarget }) => {
            stubFakeDocument({ querySelector: () => null })
            const host = asHTMLElement({
                getRootNode: () => ({ querySelector: () => null }) as Partial<ShadowRoot> as ShadowRoot,
            })
            expect(
                Reflect.apply(attachToolbarScrollTarget, undefined, [
                    host,
                    ToolbarScrollBehavior.ExitAlways,
                    scrollTarget,
                    vi.fn(),
                ]),
            ).toBeNull()
        })

        it('returns null for "window" selector when global window is undefined', () => {
            stubFakeDocument()
            const binding = attachToolbarScrollTarget(
                asHTMLElement({}),
                ToolbarScrollBehavior.ExitAlways,
                'window',
                vi.fn(),
            )
            expect(binding).toBeNull()
        })

        it('resolves an HTMLElement instance when global HTMLElement is defined', () => {
            class FakeHTMLElement {
                public scrollTop = 0
                private readonly listeners = new Set<EventListenerOrEventListenerObject>()
                public addEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
                    if (type === 'scroll') this.listeners.add(listener)
                }
                public removeEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
                    if (type === 'scroll') this.listeners.delete(listener)
                }
                public trigger(): void {
                    for (const fn of this.listeners) {
                        if (typeof fn === 'function') fn({ type: 'scroll' } as Event)
                    }
                }
            }
            stubFakeDocument()
            vi.stubGlobal('HTMLElement', FakeHTMLElement)

            const instance = new FakeHTMLElement()
            const onCollapsedChange = vi.fn()
            const binding = attachToolbarScrollTarget(
                asHTMLElement({}),
                ToolbarScrollBehavior.ExitAlways,
                asHTMLElement(instance),
                onCollapsedChange,
            )
            expect(binding).not.toBeNull()
            instance.scrollTop = 20
            instance.trigger()
            expect(onCollapsedChange).toHaveBeenCalledWith(true)
            binding?.cleanup()
        })

        it('prefers host.getRootNode().querySelector before falling back to document.querySelector', () => {
            const shadowTarget = createFakeScrollTarget(0)
            const docTarget = createFakeScrollTarget(0)
            const shadowQuery = vi.fn(() => shadowTarget.element)
            const docQuery = vi.fn(() => docTarget.element)
            stubFakeDocument({ querySelector: docQuery })

            const host = asHTMLElement({
                getRootNode: () => ({ querySelector: shadowQuery }) as Partial<ShadowRoot> as ShadowRoot,
            })

            const binding = attachToolbarScrollTarget(
                host,
                ToolbarScrollBehavior.ExitAlways,
                '.scroller',
                vi.fn(),
            )
            expect(binding).not.toBeNull()
            expect(shadowQuery).toHaveBeenCalledWith('.scroller')
            expect(docQuery).not.toHaveBeenCalled()
            expect(shadowTarget.listenerCount()).toBe(1)
            expect(docTarget.listenerCount()).toBe(0)
            binding?.cleanup()
            expect(shadowTarget.listenerCount()).toBe(0)
        })

        it('falls back to document.querySelector when host.getRootNode is missing or returns null', () => {
            const docTarget = createFakeScrollTarget(0)
            stubFakeDocument({ querySelector: () => docTarget.element })

            const binding = attachToolbarScrollTarget(
                asHTMLElement({}),
                ToolbarScrollBehavior.ExitAlways,
                '#page-scroll',
                vi.fn(),
            )
            expect(binding).not.toBeNull()
            expect(docTarget.listenerCount()).toBe(1)
            binding?.cleanup()
            expect(docTarget.listenerCount()).toBe(0)
        })

        it('resolves "window" target and reads window.scrollY with documentElement.scrollTop fallback', () => {
            const listeners = new Set<EventListenerOrEventListenerObject>()
            const fakeWindow: Partial<Window> = {
                scrollY: 0,
                addEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
                    if (type === 'scroll') listeners.add(fn)
                },
                removeEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
                    if (type === 'scroll') listeners.delete(fn)
                },
            }
            vi.stubGlobal('window', fakeWindow)
            const docElement = { scrollTop: 0 }
            vi.stubGlobal('document', {
                querySelector: () => null,
                documentElement: docElement,
            })

            const dispatchWindowScroll = (): void => {
                for (const fn of listeners) {
                    if (typeof fn === 'function') fn({ type: 'scroll' } as Event)
                }
            }

            const onCollapsedChange = vi.fn()
            const binding = attachToolbarScrollTarget(
                asHTMLElement({}),
                ToolbarScrollBehavior.ExitAlways,
                'window',
                onCollapsedChange,
            )
            expect(binding).not.toBeNull()

            // Downward scroll via window.scrollY > 4
            Object.assign(fakeWindow, { scrollY: 20 })
            dispatchWindowScroll()
            expect(onCollapsedChange).toHaveBeenLastCalledWith(true)

            // Fallback to documentElement.scrollTop when window.scrollY is 0
            Object.assign(fakeWindow, { scrollY: 0 })
            docElement.scrollTop = 10
            dispatchWindowScroll()
            expect(onCollapsedChange).toHaveBeenLastCalledWith(false)

            // Explicit window object passes scrollTarget === window branch
            const directBinding = attachToolbarScrollTarget(
                asHTMLElement({}),
                ToolbarScrollBehavior.ExitAlways,
                asWindow(fakeWindow),
                onCollapsedChange,
            )
            expect(directBinding).not.toBeNull()
            binding?.cleanup()
            directBinding?.cleanup()
            expect(listeners.size).toBe(0)
        })

        it('supports EventTarget objects without scrollTop property (defaults scrollTop to 0)', () => {
            stubFakeDocument()
            const listeners = new Set<EventListenerOrEventListenerObject>()
            const minimalTarget: Partial<HTMLElement> = {
                addEventListener: (_type: string, fn: EventListenerOrEventListenerObject) => {
                    listeners.add(fn)
                },
                removeEventListener: (_type: string, fn: EventListenerOrEventListenerObject) => {
                    listeners.delete(fn)
                },
            }
            const onCollapsedChange = vi.fn()
            const binding = attachToolbarScrollTarget(
                asHTMLElement({}),
                ToolbarScrollBehavior.ExitAlways,
                asHTMLElement(minimalTarget),
                onCollapsedChange,
            )
            expect(binding).not.toBeNull()
            for (const fn of listeners) {
                if (typeof fn === 'function') fn({ type: 'scroll' } as Event)
            }
            expect(onCollapsedChange).toHaveBeenCalledWith(false)
            binding?.cleanup()
        })
    })

    describe('scroll threshold, clamping, and direction edge values', () => {
        it.each([
            {
                label: 'top boundary scrollTop = 0 forces expanded',
                initial: 50,
                next: 0,
                expectedCalls: [false],
            },
            {
                label: 'negative-zero scrollTop = -0 forces expanded',
                initial: 50,
                next: -0,
                expectedCalls: [false],
            },
            {
                label: 'negative overscroll (iOS bounce) forces expanded even when moving upward from -20 to -5',
                initial: -20,
                next: -5,
                expectedCalls: [false],
            },
            {
                label: 'NaN scrollTop coerces to 0 and expands',
                initial: 40,
                next: Number.NaN,
                expectedCalls: [false],
            },
            {
                label: 'positive scroll within deadzone (delta = +4) emits nothing',
                initial: 20,
                next: 24,
                expectedCalls: [],
            },
            {
                label: 'positive scroll crossing threshold (delta = +4.1) collapses',
                initial: 20,
                next: 24.1,
                expectedCalls: [true],
            },
            {
                label: 'negative scroll within deadzone (delta = -4) emits nothing',
                initial: 20,
                next: 16,
                expectedCalls: [],
            },
            {
                label: 'negative scroll crossing threshold (delta = -4.1) expands',
                initial: 20,
                next: 15.9,
                expectedCalls: [false],
            },
            {
                label: 'zero delta (scrollTop unchanged > 0) emits nothing',
                initial: 10,
                next: 10,
                expectedCalls: [],
            },
        ])('$label', ({ initial, next, expectedCalls }) => {
            stubFakeDocument()
            const target = createFakeScrollTarget(initial)
            const onCollapsedChange = vi.fn()
            const binding = attachToolbarScrollTarget(
                asHTMLElement({}),
                ToolbarScrollBehavior.ExitAlways,
                target.element,
                onCollapsedChange,
            )
            expect(binding).not.toBeNull()

            target.element.scrollTop = next
            target.dispatchScroll()

            expect(onCollapsedChange.mock.calls.map((c) => c[0])).toEqual(expectedCalls)
            binding?.cleanup()
        })

        it('removes event listener on cleanup so subsequent scroll events do not fire', () => {
            stubFakeDocument()
            const target = createFakeScrollTarget(0)
            const onCollapsedChange = vi.fn()
            const binding = attachToolbarScrollTarget(
                asHTMLElement({}),
                ToolbarScrollBehavior.ExitAlways,
                target.element,
                onCollapsedChange,
            )!

            target.element.scrollTop = 20
            target.dispatchScroll()
            expect(onCollapsedChange).toHaveBeenCalledTimes(1)

            binding.cleanup()
            target.element.scrollTop = 100
            target.dispatchScroll()
            expect(onCollapsedChange).toHaveBeenCalledTimes(1)
        })
    })

    describe('property-based scroll state invariants', () => {
        it('property: arbitrary scroll trajectories obey deadzone (+/-4px), top reset, and direction rules', () => {
            fc.assert(
                fc.property(
                    fc.double({ min: -50, max: 1000, noNaN: true, noDefaultInfinity: true }),
                    fc.array(fc.double({ min: -50, max: 1000, noNaN: true, noDefaultInfinity: true }), {
                        minLength: 1,
                        maxLength: 40,
                    }),
                    (initialTop, sequence) => {
                        stubFakeDocument()
                        const target = createFakeScrollTarget(initialTop)
                        const events: Array<{ step: number; collapsed: boolean }> = []
                        let stepIndex = -1

                        const binding = attachToolbarScrollTarget(
                            asHTMLElement({}),
                            ToolbarScrollBehavior.ExitAlways,
                            target.element,
                            (collapsed) => {
                                events.push({ step: stepIndex, collapsed })
                            },
                        )!

                        let prevTop = initialTop || 0
                        for (let i = 0; i < sequence.length; i++) {
                            stepIndex = i
                            const rawTop = sequence[i]
                            const effectiveTop = rawTop || 0
                            const beforeLen = events.length

                            target.element.scrollTop = rawTop
                            target.dispatchScroll()

                            const delta = effectiveTop - prevTop
                            if (effectiveTop <= 0) {
                                expect(events).toHaveLength(beforeLen + 1)
                                expect(events[beforeLen].collapsed).toBe(false)
                            } else if (delta > 4) {
                                expect(events).toHaveLength(beforeLen + 1)
                                expect(events[beforeLen].collapsed).toBe(true)
                            } else if (delta < -4) {
                                expect(events).toHaveLength(beforeLen + 1)
                                expect(events[beforeLen].collapsed).toBe(false)
                            } else {
                                expect(events).toHaveLength(beforeLen)
                            }
                            prevTop = effectiveTop
                        }

                        binding.cleanup()
                    },
                ),
                { numRuns: 80 },
            )
        })
    })
})
