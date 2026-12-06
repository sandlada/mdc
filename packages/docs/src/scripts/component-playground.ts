/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import type { PlaygroundConfig, PlaygroundControl, PlaygroundSetupKind } from '../lib/playground-presets'

interface PlaygroundState {
    values: Record<string, string | boolean | number>
    density: string
    dir: string
    locale: string
}

function escapeAttr(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
}

function buildAttributesList(
    config: PlaygroundConfig,
    state: PlaygroundState,
): Array<{ name: string; value: string | true }> {
    const attrs: Array<{ name: string; value: string | true }> = []
    const controlByAttr = new Map<string, PlaygroundControl>(
        config.controls.map((ctrl) => [ctrl.attribute, ctrl]),
    )

    // Emit controlled attributes first in deterministic order.
    for (const ctrl of config.controls) {
        const val = state.values[ctrl.attribute]
        const isInitial = Object.prototype.hasOwnProperty.call(config.initialAttrs, ctrl.attribute)

        if (ctrl.kind === 'boolean') {
            if (val === true) {
                attrs.push({ name: ctrl.attribute, value: true })
            } else if (val === false && ctrl.defaultValue === true && isInitial) {
                attrs.push({ name: ctrl.attribute, value: 'false' })
            }
            continue
        }

        const strVal = String(val ?? '')
        if (!strVal) continue
        if (isInitial || strVal !== String(ctrl.defaultValue ?? '')) {
            attrs.push({ name: ctrl.attribute, value: strVal })
        }
    }

    // Preserve any extra preset initial attributes not represented as controls.
    for (const [key, val] of Object.entries(config.initialAttrs)) {
        if (controlByAttr.has(key)) continue
        if (val === true) attrs.push({ name: key, value: true })
        else if (val !== false && val !== '') attrs.push({ name: key, value: String(val) })
    }

    if (state.dir !== 'ltr') {
        attrs.push({ name: 'dir', value: state.dir })
    }
    if (state.locale !== 'en-US') {
        attrs.push({ name: 'lang', value: state.locale })
    }

    const styleParts: string[] = []
    if (config.defaultStyle) styleParts.push(config.defaultStyle.replace(/;?\s*$/, ''))
    if (state.density !== '0') styleParts.push(`--md-sys-density-scale: ${state.density}`)
    if (styleParts.length > 0) {
        attrs.push({ name: 'style', value: `${styleParts.join('; ')};` })
    }

    return attrs
}

function buildElementMarkup(config: PlaygroundConfig, state: PlaygroundState, includeSnippetExtras: boolean): string {
    const attrs = buildAttributesList(config, state).filter((attr) => {
        if (!includeSnippetExtras && (attr.name === 'dir' || attr.name === 'lang')) {
            return false
        }
        return true
    })

    const attrText = attrs
        .map((attr) => (attr.value === true ? attr.name : `${attr.name}="${escapeAttr(attr.value)}"`))
        .join(' ')

    const openTag = attrText ? `<${config.tagName} ${attrText}>` : `<${config.tagName}>`
    const inner = config.innerHtml.trim()
    if (!inner) {
        return `${openTag}</${config.tagName}>`
    }
    if (!inner.includes('\n') && inner.length < 64) {
        return `${openTag}${inner}</${config.tagName}>`
    }
    const indented = inner
        .split('\n')
        .map((line) => `  ${line}`)
        .join('\n')
    return `${openTag}\n${indented}\n</${config.tagName}>`
}

function applySetup(kind: PlaygroundSetupKind | undefined, root: ShadowRoot, el: HTMLElement): void {
    const target = el as HTMLElement & Record<string, unknown>
    if (kind === 'data-table') {
        target.columns = [
            { key: 'name', label: 'Dessert', sortable: true },
            { key: 'calories', label: 'Calories', numeric: true, sortable: true },
            { key: 'carbs', label: 'Carbs (g)', numeric: true, sortable: true },
        ]
        target.rows = [
            { id: '1', name: 'Frozen yogurt', calories: 159, carbs: 24 },
            { id: '2', name: 'Ice cream sandwich', calories: 237, carbs: 37 },
            { id: '3', name: 'Eclair', calories: 262, carbs: 24 },
        ]
    } else if (kind === 'context-menu') {
        target.items = [
            { id: 'copy', label: 'Copy', icon: 'content_copy' },
            { id: 'share', label: 'Share', icon: 'share' },
            { type: 'divider' },
            { id: 'delete', label: 'Delete', icon: 'delete' },
        ]
    } else if (kind === 'navigation-suite') {
        target.items = [
            { value: 'home', label: 'Home', icon: 'home' },
            { value: 'search', label: 'Search', icon: 'search' },
            { value: 'library', label: 'Library', icon: 'library_music' },
        ]
        target.value = 'home'
    } else if (kind === 'menu-anchor') {
        const anchor = root.querySelector('#pg-menu-anchor')
        if (anchor) target.anchorElement = anchor
    }
}

async function copyText(text: string): Promise<boolean> {
    if (!text) return false
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text)
            return true
        }
    } catch {
        // Fallback below
    }
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    let ok = false
    try {
        ok = document.execCommand('copy')
    } finally {
        textarea.remove()
    }
    return ok
}

function initPlaygrounds(): void {
    const hosts = document.querySelectorAll<HTMLElement>('[data-component-playground]')
    for (const root of hosts) {
        if (root.dataset.bound === 'true') continue
        root.dataset.bound = 'true'

        const configScript = root.querySelector<HTMLScriptElement>('script[data-pg-config]')
        const stageHost = root.querySelector<HTMLElement>('[data-pg-stage]')
        const snippetEl = root.querySelector<HTMLElement>('[data-pg-snippet]')
        const copyBtn = root.querySelector<HTMLButtonElement>('[data-pg-copy]')
        const resetBtn = root.querySelector<HTMLButtonElement>('[data-pg-reset]')
        const eventLogEl = root.querySelector<HTMLElement>('[data-pg-event-log]')
        const densityInputs = Array.from(root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-pg-env="density"]'))
        const dirSelect = root.querySelector<HTMLSelectElement>('[data-pg-env="dir"]')
        const localeSelect = root.querySelector<HTMLSelectElement>('[data-pg-env="locale"]')
        const controlInputs = Array.from(root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-pg-control]'))

        if (!configScript?.textContent || !stageHost || !snippetEl) continue

        let config: PlaygroundConfig
        try {
            config = JSON.parse(configScript.textContent) as PlaygroundConfig
        } catch (error) {
            console.error('[mdc-docs] Failed to parse playground config:', error)
            continue
        }

        const buildInitialState = (): PlaygroundState => {
            const values: Record<string, string | boolean | number> = {}
            for (const ctrl of config.controls) {
                values[ctrl.attribute] = ctrl.initialValue
            }
            return {
                values,
                density: '0',
                dir: 'ltr',
                locale: 'en-US',
            }
        }

        let state = buildInitialState()
        const shadow = stageHost.shadowRoot ?? stageHost.attachShadow({ mode: 'open' })
        let eventCount = 0

        const logEvent = (eventName: string): void => {
            if (!eventLogEl) return
            eventCount += 1
            eventLogEl.textContent = `${eventName} (#${eventCount})`
            eventLogEl.dataset.active = 'true'
        }

        const syncInputsFromState = (): void => {
            for (const input of controlInputs) {
                const attr = input.dataset.pgControl
                if (!attr) continue
                const val = state.values[attr]
                if (input instanceof HTMLInputElement && input.type === 'checkbox') {
                    input.checked = Boolean(val)
                } else {
                    input.value = String(val ?? '')
                }
            }
            for (const el of densityInputs) {
                el.value = state.density
            }
            if (dirSelect) dirSelect.value = state.dir
            if (localeSelect) localeSelect.value = state.locale
        }

        const render = (): void => {
            const snippetHtml = buildElementMarkup(config, state, true)
            snippetEl.textContent = snippetHtml

            const stageElementHtml = buildElementMarkup(config, state, false)
            const bodyHtml = config.wrapperHtml
                ? config.wrapperHtml.replace('{ELEMENT}', stageElementHtml)
                : stageElementHtml

            shadow.innerHTML = `
                <style>
                    :host {
                        display: block;
                        width: 100%;
                    }
                    .pg-canvas {
                        box-sizing: border-box;
                        display: flex;
                        flex-wrap: wrap;
                        align-items: center;
                        justify-content: center;
                        gap: 12px;
                        width: 100%;
                        min-height: 136px;
                        padding: 24px;
                        color: var(--md-sys-color-on-surface);
                        font-family: var(--global-font, system-ui, sans-serif);
                    }
                </style>
                <div class="pg-canvas" dir="${escapeAttr(state.dir)}" lang="${escapeAttr(state.locale)}" style="--md-sys-density-scale: ${escapeAttr(state.density)};">
                    ${bodyHtml}
                </div>
            `

            const targetEl = shadow.querySelector<HTMLElement>(config.tagName)
            if (targetEl) {
                const targetProps = targetEl as HTMLElement & Record<string, unknown>
                for (const ctrl of config.controls) {
                    if (ctrl.kind === 'boolean') {
                        targetProps[ctrl.name] = Boolean(state.values[ctrl.attribute])
                    }
                }
                if ('locale' in targetEl) {
                    targetProps.locale = state.locale
                }
                applySetup(config.setupKind, shadow, targetEl)

                const observedEvents = new Set([...config.events, 'change', 'input'])
                for (const evName of observedEvents) {
                    targetEl.addEventListener(evName, () => logEvent(evName))
                }
            }
        }

        for (const input of controlInputs) {
            const attr = input.dataset.pgControl
            const kind = input.dataset.pgKind
            if (!attr) continue

            const eventName = input instanceof HTMLSelectElement || (input instanceof HTMLInputElement && input.type === 'checkbox')
                ? 'change'
                : 'input'

            input.addEventListener(eventName, () => {
                if (input instanceof HTMLInputElement && input.type === 'checkbox') {
                    state.values[attr] = input.checked
                } else if (kind === 'number') {
                    state.values[attr] = input.value === '' ? '' : Number(input.value)
                } else {
                    state.values[attr] = input.value
                }
                render()
            })
        }

        for (const el of densityInputs) {
            el.addEventListener('change', () => {
                state.density = el.value
                render()
            })
        }

        dirSelect?.addEventListener('change', () => {
            state.dir = dirSelect.value
            render()
        })

        localeSelect?.addEventListener('change', () => {
            state.locale = localeSelect.value
            render()
        })

        resetBtn?.addEventListener('click', () => {
            state = buildInitialState()
            eventCount = 0
            if (eventLogEl) {
                eventLogEl.textContent = 'Interact to observe events'
                delete eventLogEl.dataset.active
            }
            syncInputsFromState()
            render()
        })

        copyBtn?.addEventListener('click', async () => {
            const copied = await copyText(snippetEl.textContent ?? '')
            if (!copied) return
            const label = copyBtn.querySelector<HTMLElement>('[data-pg-copy-label]')
            copyBtn.dataset.copied = 'true'
            if (label) label.textContent = 'Copied'
            window.setTimeout(() => {
                delete copyBtn.dataset.copied
                if (label) label.textContent = 'Copy HTML'
            }, 1500)
        })

        syncInputsFromState()
        render()
    }
}

document.addEventListener('astro:page-load', initPlaygrounds)
