/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

export const SwitchSpeeds = [100, 250, 500] as const
export type SwitchSpeed = (typeof SwitchSpeeds)[number]

export const SwitchModes = ['both', 'icon', 'text'] as const
export type SwitchMode = (typeof SwitchModes)[number]

export const DefaultStateTexts = ['Go', 'Continue', 'Save and Publish'] as const
export const StateIcons = ['home', 'favorite', 'settings'] as const

export interface MotionQaControllerOptions {
    readonly trackedProperties: readonly string[]
    readonly defaultTexts?: readonly [string, string, string]
    readonly onApplyState: (stateIndex: number, mode: SwitchMode, texts: readonly [string, string, string]) => void
    readonly getTrackedElements: () => readonly HTMLElement[]
}

interface TelemetryState {
    count: number
    lastSummary: string
}

export function prefersReducedMotion(): boolean {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function createMotionQaRunner(options: MotionQaControllerOptions) {
    const initialTexts = options.defaultTexts ?? DefaultStateTexts
    let speed: SwitchSpeed = 250
    let mode: SwitchMode = 'both'
    let stateIndex = 0
    let timerId: number | null = null
    let texts: [string, string, string] = [...initialTexts]
    const telemetry = new Map<HTMLElement, TelemetryState>()
    const seenAnimations = new WeakSet<Animation>()

    const speedButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-speed]'))
    const modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-mode]'))
    const stateJumpButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-jump-state]'))
    const textInputs = [0, 1, 2].map((index) => {
        const input = document.querySelector<HTMLInputElement>(`[data-text-state="${index}"]`)
        if (!input) throw new Error(`Missing text input for state ${index}`)
        return input
    })
    const textFieldWrappers = [0, 1, 2].map((index) =>
        document.querySelector<HTMLElement>(`[data-text-field="${index}"]`),
    )
    const toggleAutoBtn = document.getElementById('qa-toggle-auto') as HTMLButtonElement | null
    const stepBtn = document.getElementById('qa-step') as HTMLButtonElement | null
    const resetTextsBtn = document.getElementById('qa-reset-texts') as HTMLButtonElement | null
    const reducedBanner = document.getElementById('qa-reduced-motion-banner')

    if (reducedBanner) {
        reducedBanner.hidden = !prefersReducedMotion()
    }

    const syncControlsUi = () => {
        for (const btn of speedButtons) {
            btn.setAttribute('aria-pressed', String(Number(btn.dataset['speed']) === speed))
        }
        for (const btn of modeButtons) {
            btn.setAttribute('aria-pressed', String(btn.dataset['mode'] === mode))
        }
        textFieldWrappers.forEach((wrapper, idx) => {
            if (wrapper) {
                wrapper.dataset['active'] = String(idx === stateIndex)
            }
        })
        if (toggleAutoBtn) {
            const running = timerId !== null
            toggleAutoBtn.setAttribute('aria-pressed', String(running))
            toggleAutoBtn.textContent = running ? 'Pause Auto' : 'Start Auto'
        }
    }

    const probeAnimations = () => {
        requestAnimationFrame(() => {
            for (const el of options.getTrackedElements()) {
                const root = el.shadowRoot
                if (!root) continue
                const anims = root.getAnimations({ subtree: true })
                for (const anim of anims) {
                    if (seenAnimations.has(anim)) continue
                    const effect = anim.effect
                    if (!(effect instanceof KeyframeEffect)) continue
                    const keyframes = effect.getKeyframes()
                    const matchedProp = options.trackedProperties.find((prop) =>
                        keyframes.some((kf) => kf[prop] !== undefined),
                    )
                    if (!matchedProp) continue

                    seenAnimations.add(anim)
                    const first = keyframes[0]?.[matchedProp]
                    const last = keyframes[keyframes.length - 1]?.[matchedProp]
                    const timing = effect.getComputedTiming()
                    const prev = telemetry.get(el) ?? { count: 0, lastSummary: 'idle' }
                    const next: TelemetryState = {
                        count: prev.count + 1,
                        lastSummary: `${matchedProp}: ${String(first)} -> ${String(last)} (${Math.round(Number(timing.duration ?? 0))}ms)`,
                    }
                    telemetry.set(el, next)

                    const badge = document.querySelector<HTMLElement>(`[data-telemetry-for="${el.id}"]`)
                    if (badge) {
                        badge.textContent = `#${next.count} | ${next.lastSummary}`
                    }
                }
            }
        })
    }

    const applyCurrentState = () => {
        options.onApplyState(stateIndex, mode, texts)
        syncControlsUi()
        probeAnimations()
    }

    const step = () => {
        stateIndex = (stateIndex + 1) % 3
        applyCurrentState()
    }

    const restartTimerIfRunning = () => {
        if (timerId === null) return
        window.clearInterval(timerId)
        timerId = window.setInterval(step, speed)
    }

    const toggleAuto = () => {
        if (timerId !== null) {
            window.clearInterval(timerId)
            timerId = null
        } else {
            timerId = window.setInterval(step, speed)
        }
        syncControlsUi()
    }

    for (const btn of speedButtons) {
        btn.addEventListener('click', () => {
            const next = Number(btn.dataset['speed']) as SwitchSpeed
            if (!SwitchSpeeds.includes(next)) return
            speed = next
            restartTimerIfRunning()
            syncControlsUi()
        })
    }

    for (const btn of modeButtons) {
        btn.addEventListener('click', () => {
            const next = btn.dataset['mode'] as SwitchMode
            if (!SwitchModes.includes(next)) return
            mode = next
            syncControlsUi()
        })
    }

    for (const btn of stateJumpButtons) {
        btn.addEventListener('click', () => {
            const next = Number(btn.dataset['jumpState'])
            if (next < 0 || next > 2) return
            stateIndex = next
            applyCurrentState()
        })
    }

    textInputs.forEach((input, idx) => {
        input.value = texts[idx]
        input.addEventListener('input', () => {
            texts[idx] = input.value
            if (idx === stateIndex) {
                applyCurrentState()
            }
        })
    })

    toggleAutoBtn?.addEventListener('click', toggleAuto)
    stepBtn?.addEventListener('click', step)
    resetTextsBtn?.addEventListener('click', () => {
        texts = [...initialTexts]
        textInputs.forEach((input, idx) => {
            input.value = texts[idx]
        })
        applyCurrentState()
    })

    applyCurrentState()

    return {
        getStateIndex: () => stateIndex,
        getMode: () => mode,
        getTexts: () => texts,
        probeAnimations,
    }
}
