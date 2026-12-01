/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import './base-imports'
import './theme'
import './docs-shell'
import { createMotionQaRunner, StateIcons, type SwitchMode } from './motion-qa-shared'

function setElementIcon(host: Element, iconName: string): void {
    const icon = host.querySelector('mdc-icon[slot="icon"]')
    if (icon) {
        icon.setAttribute('name', iconName)
    }
}

function setElementText(host: Element, text: string): void {
    const label = host.querySelector('.qa-label')
    if (label) {
        label.textContent = text
    }
}

const ButtonIds = ['dim-btn-filled', 'dim-btn-outlined', 'dim-btn-tonal'] as const
const TabIds = ['dim-tab-primary', 'dim-tab-secondary'] as const

const TrackedIds = [
    'dim-btn-filled',
    'dim-toggle-btn',
    'dim-fab',
    'dim-badge',
    'dim-tab-primary',
] as const

const applyButtons = (idx: number, mode: SwitchMode, texts: readonly [string, string, string]) => {
    for (const id of ButtonIds) {
        const el = document.getElementById(id)
        if (!el) continue
        if (mode !== 'text') setElementIcon(el, StateIcons[idx])
        if (mode !== 'icon') setElementText(el, texts[idx])
    }
}

const applyToggleButton = (idx: number, mode: SwitchMode, texts: readonly [string, string, string]) => {
    const el = document.getElementById('dim-toggle-btn') as (HTMLElement & { checked: boolean }) | null
    if (!el) return
    if (mode !== 'text') setElementIcon(el, StateIcons[idx])
    if (mode !== 'icon') setElementText(el, texts[idx])
    el.checked = idx % 2 === 1
}

const applyFab = (idx: number, mode: SwitchMode, texts: readonly [string, string, string]) => {
    const el = document.getElementById('dim-fab') as (HTMLElement & { extended: boolean }) | null
    if (!el) return
    if (mode !== 'text') setElementIcon(el, StateIcons[idx])
    if (mode !== 'icon') {
        setElementText(el, texts[idx])
        el.extended = texts[idx].length > 0
    }
}

const applyBadge = (idx: number, mode: SwitchMode, texts: readonly [string, string, string]) => {
    const el = document.getElementById('dim-badge') as (HTMLElement & { value: string | null }) | null
    if (!el || mode === 'icon') return
    el.value = texts[idx]
}

const applyTabs = (idx: number, mode: SwitchMode, texts: readonly [string, string, string]) => {
    for (const id of TabIds) {
        const el = document.getElementById(id)
        if (!el) continue
        if (mode !== 'text') setElementIcon(el, StateIcons[idx])
        if (mode !== 'icon') setElementText(el, texts[idx])
    }
}

const runner = createMotionQaRunner({
    trackedProperties: ['width', 'height'],
    defaultTexts: ['A', 'B', 'C'],
    getTrackedElements: () =>
        TrackedIds.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => el !== null),
    onApplyState: (idx, mode, texts) => {
        applyButtons(idx, mode, texts)
        applyToggleButton(idx, mode, texts)
        applyFab(idx, mode, texts)
        applyBadge(idx, mode, texts)
        applyTabs(idx, mode, texts)
    },
})

const cardCounters = new Map<string, number>()
for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-card-step]')) {
    btn.addEventListener('click', () => {
        const key = btn.dataset['cardStep']
        if (!key) return
        const next = ((cardCounters.get(key) ?? runner.getStateIndex()) + 1) % 3
        cardCounters.set(key, next)
        const mode = runner.getMode()
        const texts = runner.getTexts()
        if (key === 'button') applyButtons(next, mode, texts)
        if (key === 'toggle-button') applyToggleButton(next, mode, texts)
        if (key === 'fab') applyFab(next, mode, texts)
        if (key === 'badge') applyBadge(next, mode, texts)
        if (key === 'tab') applyTabs(next, mode, texts)
        runner.probeAnimations()
    })
}
