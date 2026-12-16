/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { render, type TemplateResult } from 'lit'
import { getAttachedInternals } from './setup'

export interface LitElementLike extends HTMLElement {
    readonly updateComplete: Promise<boolean>
}

export async function fixture<T extends LitElementLike>(template: string | TemplateResult): Promise<T> {
    const container = document.createElement('div')
    document.body.appendChild(container)

    if (typeof template === 'string') {
        container.innerHTML = template
    } else {
        render(template, container)
    }

    const element = container.firstElementChild as T | null
    if (!element) {
        throw new Error('fixture() expected template to produce a root element.')
    }

    if ('updateComplete' in element) {
        await element.updateComplete
    }

    return element
}

export function oneEvent<T extends Event = Event>(target: EventTarget, eventName: string): Promise<T> {
    return new Promise((resolve) => {
        target.addEventListener(eventName, (event) => resolve(event as T), { once: true })
    })
}

export function nextFrame(): Promise<void> {
    return new Promise((resolve) => {
        requestAnimationFrame(() => resolve())
    })
}

export function pressKey(target: EventTarget, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        composed: true,
        ...init,
    })
    target.dispatchEvent(event)
    return event
}

export async function waitForUpdates(...elements: Array<LitElementLike | null | undefined>): Promise<void> {
    await Promise.all(
        elements
            .filter((element): element is LitElementLike => Boolean(element && 'updateComplete' in element))
            .map((element) => element.updateComplete),
    )
}

export function getActiveElement(root: Document | ShadowRoot = document): Element | null {
    let active = root.activeElement
    while (active && active.shadowRoot?.activeElement) {
        active = active.shadowRoot.activeElement
    }
    return active
}

export interface PointerPoint {
    readonly x: number
    readonly y: number
}

export interface SimulatePointerDragOptions {
    readonly from: PointerPoint
    readonly to: PointerPoint
    readonly steps?: number
    readonly pointerId?: number
    readonly cancel?: boolean
}

function dispatchPointerEvent(
    target: EventTarget,
    type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
    x: number,
    y: number,
    pointerId: number,
    buttons: number,
): PointerEvent {
    const event = new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        isPrimary: true,
        pointerId,
        pointerType: 'mouse',
        button: 0,
        buttons,
        clientX: x,
        clientY: y,
    })
    target.dispatchEvent(event)
    return event
}

/**
 * Simulates a black-box pointer drag sequence (`pointerdown` -> N `pointermove` steps -> `pointerup` or `pointercancel`).
 */
export function simulatePointerDrag(
    target: EventTarget,
    options: SimulatePointerDragOptions,
): void {
    const steps = options.steps ?? 5
    if (!Number.isInteger(steps) || steps < 1) {
        throw new Error('simulatePointerDrag() requires steps to be a positive integer.')
    }
    const pointerId = options.pointerId ?? 1
    const cancel = options.cancel ?? false

    dispatchPointerEvent(target, 'pointerdown', options.from.x, options.from.y, pointerId, 1)

    for (let index = 1; index <= steps; index++) {
        const progress = index / steps
        const x = options.from.x + (options.to.x - options.from.x) * progress
        const y = options.from.y + (options.to.y - options.from.y) * progress
        dispatchPointerEvent(target, 'pointermove', x, y, pointerId, 1)
    }

    if (cancel) {
        dispatchPointerEvent(target, 'pointercancel', options.to.x, options.to.y, pointerId, 0)
    } else {
        dispatchPointerEvent(target, 'pointerup', options.to.x, options.to.y, pointerId, 0)
    }
}

export interface FormFixture<T extends LitElementLike> {
    readonly form: HTMLFormElement
    readonly element: T
    getFormData(): FormData
    reset(): Promise<void>
    submit(): Promise<boolean>
}

interface FormResettableElement extends HTMLElement {
    formResetCallback?: () => void
    checkValidity?: () => boolean
}

function isElementDisabledInForm(element: HTMLElement): boolean {
    if (element.hasAttribute('disabled')) {
        return true
    }
    const disabledFieldset = element.closest('fieldset[disabled]')
    if (!disabledFieldset) {
        return false
    }
    const firstLegend = disabledFieldset.querySelector(':scope > legend')
    return !firstLegend || !firstLegend.contains(element)
}

function collectAssociatedCustomElements(form: HTMLFormElement): FormResettableElement[] {
    const candidates = new Set<FormResettableElement>()
    for (const node of form.querySelectorAll('*')) {
        if (node instanceof HTMLElement && getAttachedInternals(node)) {
            candidates.add(node)
        }
    }
    if (form.id) {
        const root = form.getRootNode()
        const escapedId = typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
            ? CSS.escape(form.id)
            : form.id.replace(/["\\]/g, '\\$&')
        if (root instanceof Document || root instanceof ShadowRoot) {
            for (const node of root.querySelectorAll(`[form="${escapedId}"]`)) {
                if (node instanceof HTMLElement && getAttachedInternals(node)) {
                    candidates.add(node)
                }
            }
        }
    }
    return Array.from(candidates).filter((el) => getAttachedInternals(el)?.form === form)
}

function collectLitElementsInForm(form: HTMLFormElement, primary: LitElementLike): LitElementLike[] {
    const set = new Set<LitElementLike>([primary])
    for (const node of form.querySelectorAll('*')) {
        if (node instanceof HTMLElement && 'updateComplete' in node) {
            set.add(node as LitElementLike)
        }
    }
    return Array.from(set)
}

/**
 * Mounts a template inside a `<form>` (or uses the template's root `<form>`) and provides
 * helpers to inspect `FormData`, reset, and submit with constraint validation.
 */
export async function createFormFixture<T extends LitElementLike>(
    template: string | TemplateResult,
): Promise<FormFixture<T>> {
    const container = document.createElement('div')
    document.body.appendChild(container)

    if (typeof template === 'string') {
        container.innerHTML = template
    } else {
        render(template, container)
    }

    let form: HTMLFormElement
    if (container.firstElementChild instanceof HTMLFormElement) {
        form = container.firstElementChild
    } else {
        form = document.createElement('form')
        while (container.firstChild) {
            form.appendChild(container.firstChild)
        }
        container.appendChild(form)
    }

    const customChild = Array.from(form.querySelectorAll('*')).find((el) => el.tagName.includes('-'))
    const element = (customChild ?? form.firstElementChild) as T | null
    if (!element) {
        throw new Error('createFormFixture() expected template to produce a target element.')
    }

    await waitForUpdates(...collectLitElementsInForm(form, element))

    return {
        form,
        element,
        getFormData(): FormData {
            const data = new FormData(form)
            for (const control of collectAssociatedCustomElements(form)) {
                if (isElementDisabledInForm(control)) {
                    continue
                }
                const internals = getAttachedInternals(control)
                if (!internals) {
                    continue
                }
                const value = internals._formValue
                if (value === null) {
                    continue
                }
                if (value instanceof FormData) {
                    for (const [key, entry] of value.entries()) {
                        data.append(key, entry)
                    }
                    continue
                }
                const name = control.getAttribute('name')
                if (name) {
                    data.append(name, value)
                }
            }
            return data
        },
        async reset(): Promise<void> {
            let canceled = false
            const onReset = (event: Event) => {
                canceled = event.defaultPrevented
            }
            form.addEventListener('reset', onReset, { once: true })
            form.reset()
            form.removeEventListener('reset', onReset)

            if (!canceled) {
                for (const control of collectAssociatedCustomElements(form)) {
                    if (typeof control.formResetCallback === 'function') {
                        control.formResetCallback()
                    }
                }
            }
            await waitForUpdates(...collectLitElementsInForm(form, element))
        },
        async submit(): Promise<boolean> {
            if (!form.noValidate) {
                let valid = form.checkValidity()
                for (const control of collectAssociatedCustomElements(form)) {
                    const internals = getAttachedInternals(control)
                    if (typeof control.checkValidity === 'function') {
                        if (!control.checkValidity()) {
                            valid = false
                        }
                    } else if (internals && !internals.checkValidity()) {
                        valid = false
                    }
                }
                if (!valid) {
                    return false
                }
            }
            form.requestSubmit()
            await waitForUpdates(...collectLitElementsInForm(form, element))
            return true
        },
    }
}

export interface MockMatchMediaController {
    setMatches(matches: boolean): void
    restore(): void
}

/**
 * Replaces `window.matchMedia` and `globalThis.matchMedia` with a deterministic controllable mock.
 */
export function mockMatchMedia(initialMatches: boolean): MockMatchMediaController {
    const originalWindowMatchMedia = typeof window !== 'undefined' ? window.matchMedia : undefined
    const originalGlobalMatchMedia = globalThis.matchMedia

    let currentMatches = initialMatches
    const listeners = new Set<
        EventTarget & {
            media: string
            onchange: ((this: MediaQueryList, ev: MediaQueryListEvent) => unknown) | null
        }
    >()

    const fakeMatchMedia = (query: string): MediaQueryList => {
        const target = new EventTarget()
        const legacyListeners = new Set<(ev: MediaQueryListEvent) => void>()

        const mql = {
            get matches() {
                return currentMatches
            },
            media: query,
            onchange: null as ((this: MediaQueryList, ev: MediaQueryListEvent) => unknown) | null,
            addEventListener: target.addEventListener.bind(target),
            removeEventListener: target.removeEventListener.bind(target),
            dispatchEvent: target.dispatchEvent.bind(target),
            addListener(listener: ((this: MediaQueryList, ev: MediaQueryListEvent) => unknown) | null) {
                if (listener) {
                    const wrapped = listener as (ev: MediaQueryListEvent) => void
                    legacyListeners.add(wrapped)
                    target.addEventListener('change', wrapped as EventListener)
                }
            },
            removeListener(listener: ((this: MediaQueryList, ev: MediaQueryListEvent) => unknown) | null) {
                if (listener) {
                    const wrapped = listener as (ev: MediaQueryListEvent) => void
                    legacyListeners.delete(wrapped)
                    target.removeEventListener('change', wrapped as EventListener)
                }
            },
        } as unknown as MediaQueryList & EventTarget

        listeners.add(mql)
        return mql
    }

    if (typeof window !== 'undefined') {
        window.matchMedia = fakeMatchMedia
    }
    globalThis.matchMedia = fakeMatchMedia

    return {
        setMatches(matches: boolean): void {
            currentMatches = matches
            for (const mql of listeners) {
                const event = new Event('change') as MediaQueryListEvent & { matches: boolean; media: string }
                Object.defineProperty(event, 'matches', { value: currentMatches, enumerable: true })
                Object.defineProperty(event, 'media', { value: mql.media, enumerable: true })
                if (typeof mql.onchange === 'function') {
                    mql.onchange.call(mql as unknown as MediaQueryList, event)
                }
                mql.dispatchEvent(event)
            }
        },
        restore(): void {
            listeners.clear()
            if (typeof window !== 'undefined' && originalWindowMatchMedia) {
                window.matchMedia = originalWindowMatchMedia
            }
            if (originalGlobalMatchMedia) {
                globalThis.matchMedia = originalGlobalMatchMedia
            }
        },
    }
}

export interface ResizeObserverTriggerRect {
    readonly width?: number
    readonly height?: number
    readonly x?: number
    readonly y?: number
    readonly top?: number
    readonly left?: number
    readonly right?: number
    readonly bottom?: number
}

export interface MockResizeObserverController {
    trigger(target: Element, rect?: ResizeObserverTriggerRect): void
    getObservedElements(): ReadonlyArray<Element>
    restore(): void
}

function createDomRect(rect: ResizeObserverTriggerRect = {}): DOMRectReadOnly {
    const width = rect.width ?? 0
    const height = rect.height ?? 0
    const x = rect.x ?? rect.left ?? 0
    const y = rect.y ?? rect.top ?? 0
    const top = rect.top ?? y
    const left = rect.left ?? x
    const right = rect.right ?? left + width
    const bottom = rect.bottom ?? top + height
    return {
        x,
        y,
        width,
        height,
        top,
        left,
        right,
        bottom,
        toJSON: () => ({ x, y, width, height, top, left, right, bottom }),
    }
}

/**
 * Replaces `ResizeObserver` with a deterministic mock that triggers callbacks manually.
 */
export function mockResizeObserver(): MockResizeObserverController {
    const originalGlobal = globalThis.ResizeObserver
    const originalWindow = typeof window !== 'undefined' ? window.ResizeObserver : undefined
    const instances = new Set<{ callback: ResizeObserverCallback; targets: Set<Element>; observer: ResizeObserver }>()

    class FakeResizeObserver implements ResizeObserver {
        private readonly targets = new Set<Element>()
        private readonly record: { callback: ResizeObserverCallback; targets: Set<Element>; observer: ResizeObserver }

        constructor(callback: ResizeObserverCallback) {
            this.record = { callback, targets: this.targets, observer: this }
            instances.add(this.record)
        }

        observe(target: Element): void {
            this.targets.add(target)
        }

        unobserve(target: Element): void {
            this.targets.delete(target)
        }

        disconnect(): void {
            this.targets.clear()
        }
    }

    globalThis.ResizeObserver = FakeResizeObserver
    if (typeof window !== 'undefined') {
        window.ResizeObserver = FakeResizeObserver
    }

    return {
        trigger(target: Element, rect: ResizeObserverTriggerRect = {}): void {
            const contentRect = createDomRect(rect)
            const size = [{ inlineSize: contentRect.width, blockSize: contentRect.height }]
            const entry: ResizeObserverEntry = {
                target,
                contentRect,
                borderBoxSize: size,
                contentBoxSize: size,
                devicePixelContentBoxSize: size,
            }
            for (const instance of instances) {
                if (instance.targets.has(target)) {
                    instance.callback([entry], instance.observer)
                }
            }
        },
        getObservedElements(): ReadonlyArray<Element> {
            const all = new Set<Element>()
            for (const instance of instances) {
                for (const target of instance.targets) {
                    all.add(target)
                }
            }
            return Array.from(all)
        },
        restore(): void {
            instances.clear()
            globalThis.ResizeObserver = originalGlobal
            if (typeof window !== 'undefined' && originalWindow) {
                window.ResizeObserver = originalWindow
            }
        },
    }
}

export interface IntersectionObserverTriggerInit {
    readonly isIntersecting?: boolean
    readonly intersectionRatio?: number
    readonly boundingClientRect?: DOMRectReadOnly
    readonly intersectionRect?: DOMRectReadOnly
    readonly rootBounds?: DOMRectReadOnly | null
    readonly time?: number
}

export interface MockIntersectionObserverController {
    trigger(target: Element, init?: IntersectionObserverTriggerInit): void
    getObservedElements(): ReadonlyArray<Element>
    restore(): void
}

/**
 * Replaces `IntersectionObserver` with a deterministic mock that triggers callbacks manually.
 */
export function mockIntersectionObserver(): MockIntersectionObserverController {
    const originalGlobal = globalThis.IntersectionObserver
    const originalWindow = typeof window !== 'undefined' ? window.IntersectionObserver : undefined
    const instances = new Set<{
        callback: IntersectionObserverCallback
        targets: Set<Element>
        observer: IntersectionObserver
    }>()

    class FakeIntersectionObserver implements IntersectionObserver {
        readonly root: Element | Document | null
        readonly rootMargin: string
        readonly scrollMargin: string
        readonly thresholds: ReadonlyArray<number>
        private readonly targets = new Set<Element>()
        private readonly record: {
            callback: IntersectionObserverCallback
            targets: Set<Element>
            observer: IntersectionObserver
        }

        constructor(callback: IntersectionObserverCallback, options: IntersectionObserverInit = {}) {
            this.root = options.root ?? null
            this.rootMargin = options.rootMargin ?? '0px'
            this.scrollMargin = (options as IntersectionObserverInit & { scrollMargin?: string }).scrollMargin ?? '0px'
            this.thresholds = Array.isArray(options.threshold)
                ? [...options.threshold]
                : [options.threshold ?? 0]
            this.record = { callback, targets: this.targets, observer: this }
            instances.add(this.record)
        }

        observe(target: Element): void {
            this.targets.add(target)
        }

        unobserve(target: Element): void {
            this.targets.delete(target)
        }

        disconnect(): void {
            this.targets.clear()
        }

        takeRecords(): IntersectionObserverEntry[] {
            return []
        }
    }

    globalThis.IntersectionObserver = FakeIntersectionObserver
    if (typeof window !== 'undefined') {
        window.IntersectionObserver = FakeIntersectionObserver
    }

    return {
        trigger(target: Element, init: IntersectionObserverTriggerInit = {}): void {
            const isIntersecting = init.isIntersecting ?? true
            const intersectionRatio = init.intersectionRatio ?? (isIntersecting ? 1 : 0)
            const emptyRect = createDomRect()
            const entry: IntersectionObserverEntry = {
                target,
                isIntersecting,
                intersectionRatio,
                boundingClientRect: init.boundingClientRect ?? emptyRect,
                intersectionRect: init.intersectionRect ?? emptyRect,
                rootBounds: init.rootBounds ?? null,
                time: init.time ?? 0,
            }
            for (const instance of instances) {
                if (instance.targets.has(target)) {
                    instance.callback([entry], instance.observer)
                }
            }
        },
        getObservedElements(): ReadonlyArray<Element> {
            const all = new Set<Element>()
            for (const instance of instances) {
                for (const target of instance.targets) {
                    all.add(target)
                }
            }
            return Array.from(all)
        },
        restore(): void {
            instances.clear()
            globalThis.IntersectionObserver = originalGlobal
            if (typeof window !== 'undefined' && originalWindow) {
                window.IntersectionObserver = originalWindow
            }
        },
    }
}

export interface MockAnimationRecord {
    readonly target: Element
    readonly keyframes: Keyframe[] | PropertyIndexedKeyframes | null
    readonly options?: number | KeyframeAnimationOptions
    readonly animation: Animation
    committed: boolean
    finish(): void
    cancel(): void
}

export interface MockElementAnimateController {
    readonly animations: ReadonlyArray<MockAnimationRecord>
    getAnimations(target?: Element): ReadonlyArray<MockAnimationRecord>
    finishAll(target?: Element): void
    cancelAll(target?: Element): void
    restore(): void
}

/**
 * Replaces `Element.prototype.animate` with a deterministic WAAPI fake supporting manual
 * `finish()` / `cancel()` per animation or in bulk, plus clean `restore()`.
 */
export function mockElementAnimate(): MockElementAnimateController {
    const originalDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'animate')
    const records: MockAnimationRecord[] = []

    const fakeAnimate = function (
        this: Element,
        keyframes: Keyframe[] | PropertyIndexedKeyframes | null,
        options?: number | KeyframeAnimationOptions,
    ): Animation {
        const emitter = new EventTarget()
        let playState: AnimationPlayState = 'running'
        let resolveFinished!: (anim: Animation) => void
        let rejectFinished!: (reason?: unknown) => void

        const finished = new Promise<Animation>((resolve, reject) => {
            resolveFinished = resolve
            rejectFinished = reject
        })
        // Prevent Node/Vitest unhandled rejection crashes when callers cancel without awaiting `finished`.
        finished.catch(() => {})

        let record!: MockAnimationRecord

        const animation = {
            id: typeof options === 'object' && options ? (options.id ?? '') : '',
            effect: null,
            timeline: null,
            startTime: 0,
            currentTime: 0,
            playbackRate: 1,
            pending: false,
            replaceState: 'active' as AnimationReplaceState,
            get playState(): AnimationPlayState {
                return playState
            },
            get finished(): Promise<Animation> {
                return finished
            },
            get ready(): Promise<Animation> {
                return Promise.resolve(animation as unknown as Animation)
            },
            onfinish: null as ((this: Animation, ev: AnimationPlaybackEvent) => unknown) | null,
            oncancel: null as ((this: Animation, ev: AnimationPlaybackEvent) => unknown) | null,
            onremove: null as ((this: Animation, ev: Event) => unknown) | null,
            finish(): void {
                if (playState !== 'running' && playState !== 'paused') {
                    return
                }
                playState = 'finished'
                resolveFinished(animation as unknown as Animation)
                const ev = new Event('finish') as AnimationPlaybackEvent
                if (typeof animation.onfinish === 'function') {
                    animation.onfinish.call(animation as unknown as Animation, ev)
                }
                emitter.dispatchEvent(ev)
            },
            cancel(): void {
                if (playState === 'idle') {
                    return
                }
                playState = 'idle'
                rejectFinished(new DOMException('The user aborted a request.', 'AbortError'))
                const ev = new Event('cancel') as AnimationPlaybackEvent
                if (typeof animation.oncancel === 'function') {
                    animation.oncancel.call(animation as unknown as Animation, ev)
                }
                emitter.dispatchEvent(ev)
            },
            commitStyles(): void {
                record.committed = true
            },
            pause(): void {
                if (playState === 'running') {
                    playState = 'paused'
                }
            },
            play(): void {
                if (playState === 'paused') {
                    playState = 'running'
                }
            },
            reverse(): void {},
            persist(): void {},
            updatePlaybackRate(rate: number): void {
                animation.playbackRate = rate
            },
            addEventListener: emitter.addEventListener.bind(emitter),
            removeEventListener: emitter.removeEventListener.bind(emitter),
            dispatchEvent: emitter.dispatchEvent.bind(emitter),
        }

        record = {
            target: this,
            keyframes,
            options,
            animation: animation as unknown as Animation,
            committed: false,
            finish: () => animation.finish(),
            cancel: () => animation.cancel(),
        }
        records.push(record)

        return animation as unknown as Animation
    }

    Object.defineProperty(Element.prototype, 'animate', {
        value: fakeAnimate,
        configurable: true,
        writable: true,
    })

    return {
        get animations(): ReadonlyArray<MockAnimationRecord> {
            return records
        },
        getAnimations(target?: Element): ReadonlyArray<MockAnimationRecord> {
            return target ? records.filter((entry) => entry.target === target) : [...records]
        },
        finishAll(target?: Element): void {
            for (const entry of records) {
                if (!target || entry.target === target) {
                    entry.finish()
                }
            }
        },
        cancelAll(target?: Element): void {
            for (const entry of records) {
                if (!target || entry.target === target) {
                    entry.cancel()
                }
            }
        },
        restore(): void {
            records.length = 0
            if (originalDescriptor) {
                Object.defineProperty(Element.prototype, 'animate', originalDescriptor)
            } else {
                delete (Element.prototype as { animate?: unknown }).animate
            }
        },
    }
}
