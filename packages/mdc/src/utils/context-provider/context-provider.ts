/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { ContextProvider, createContext } from '@lit/context'
import { isServer } from 'lit'
import type { IMDCLocaleMessageOverrides } from '../i18n/messages'

export const GlobalMDCMotionSchemes = ['expressive', 'standard'] as const

export type GlobalMDCMotionScheme = (typeof GlobalMDCMotionSchemes)[number]

export interface GlobalMDCContextRippleConfig {
    disabled: boolean
    disableHoverStateLayer: boolean
    disableFocusStateLayer: boolean
    disablePressStateLayer: boolean
}

export interface GlobalMDCContextFocusRingConfig {
    disabled: boolean
}

export interface GlobalMDCContextElevationConfig {
    disabled: boolean
}

export interface GlobalMDCContextConfig {
    ripple: Partial<GlobalMDCContextRippleConfig>
    focusRing: Partial<GlobalMDCContextFocusRingConfig>
    elevation: Partial<GlobalMDCContextElevationConfig>
    motionScheme: GlobalMDCMotionScheme
    locale: string
    messages: IMDCLocaleMessageOverrides & Partial<Record<string, unknown>>
    defaults: Partial<Record<string, Record<string, unknown>>>
}

export const GlobalMDCContext = createContext<GlobalMDCContextConfig>(
    Symbol.for('mdc-global-context'),
)

const UnsafeRecordKeys = new Set(['__proto__', 'constructor', 'prototype'])

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return false
    }
    const proto = Object.getPrototypeOf(value)
    return proto === Object.prototype || proto === null
}

const clonePlainRecord = (record: Record<string, unknown>): Record<string, unknown> => {
    const out: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(record)) {
        if (UnsafeRecordKeys.has(key)) continue
        out[key] = isPlainObject(value) ? clonePlainRecord(value) : value
    }
    return out
}

const mergeMessagesRecord = (
    current: IMDCLocaleMessageOverrides & Partial<Record<string, unknown>>,
    incoming?: IMDCLocaleMessageOverrides & Partial<Record<string, unknown>>,
): IMDCLocaleMessageOverrides & Partial<Record<string, unknown>> => {
    const out = clonePlainRecord(current as Record<string, unknown>)
    if (!incoming || !isPlainObject(incoming)) {
        return out
    }
    for (const [key, value] of Object.entries(incoming)) {
        if (UnsafeRecordKeys.has(key)) continue
        if (value === undefined) {
            delete out[key]
            continue
        }
        const existing = out[key]
        if (isPlainObject(existing) && isPlainObject(value)) {
            out[key] = mergeMessagesRecord(existing, value)
        } else {
            out[key] = isPlainObject(value) ? clonePlainRecord(value) : value
        }
    }
    return out
}

const mergeDefaultsRecord = (
    current: Partial<Record<string, Record<string, unknown>>>,
    incoming?: Partial<Record<string, Record<string, unknown>>>,
): Partial<Record<string, Record<string, unknown>>> => {
    const out: Partial<Record<string, Record<string, unknown>>> = {}
    for (const [tag, props] of Object.entries(current)) {
        if (UnsafeRecordKeys.has(tag) || !props) continue
        out[tag.toLowerCase()] = clonePlainRecord(props)
    }
    if (!incoming || !isPlainObject(incoming)) {
        return out
    }
    for (const [rawTag, props] of Object.entries(incoming)) {
        const tag = rawTag.toLowerCase()
        if (UnsafeRecordKeys.has(tag) || UnsafeRecordKeys.has(rawTag)) continue
        if (props === undefined) {
            delete out[tag]
            continue
        }
        if (!isPlainObject(props)) continue
        const existing = out[tag] ?? {}
        const merged: Record<string, unknown> = { ...existing }
        for (const [propKey, propValue] of Object.entries(props)) {
            if (UnsafeRecordKeys.has(propKey)) continue
            if (propValue === undefined) {
                delete merged[propKey]
            } else {
                merged[propKey] = propValue
            }
        }
        out[tag] = merged
    }
    return out
}

const cloneDefaultsRecord = (
    defaults: Partial<Record<string, Record<string, unknown>>>,
): Partial<Record<string, Record<string, unknown>>> => {
    const out: Partial<Record<string, Record<string, unknown>>> = {}
    for (const [tag, props] of Object.entries(defaults)) {
        if (UnsafeRecordKeys.has(tag) || !props) continue
        out[tag] = clonePlainRecord(props)
    }
    return out
}

const assertValidMotionScheme = (motionScheme: unknown): GlobalMDCMotionScheme => {
    if (motionScheme !== 'expressive' && motionScheme !== 'standard') {
        throw new Error(
            `Invalid motionScheme: ${String(motionScheme)}. Expected 'expressive' or 'standard'.`,
        )
    }
    return motionScheme
}

const createDefaultConfig = (): GlobalMDCContextConfig => ({
    ripple: {},
    focusRing: {},
    elevation: {},
    motionScheme: 'expressive',
    locale: '',
    messages: {},
    defaults: {},
})

/**
 * Resolves the effective Material 3 motion scheme from `GlobalMDCContextConfig`,
 * defaulting to `'expressive'` when unset.
 *
 * @throws {Error} When `config.motionScheme` is defined but invalid.
 */
export const resolveMotionScheme = (
    config?: Partial<GlobalMDCContextConfig> | null,
): GlobalMDCMotionScheme => {
    if (config?.motionScheme === undefined) {
        return 'expressive'
    }
    return assertValidMotionScheme(config.motionScheme)
}

const findDomLang = (element?: Element | null): string => {
    let current: Node | null | undefined = element
    while (current) {
        if (current instanceof Element) {
            const matched = current.closest('[lang]')
            const lang = matched?.getAttribute('lang')?.trim()
            if (lang) {
                return lang
            }
        }
        const root = current.getRootNode?.()
        current = root instanceof ShadowRoot ? root.host : null
    }
    if (typeof document !== 'undefined') {
        const docLang = document.documentElement?.getAttribute('lang')?.trim()
        if (docLang) {
            return docLang
        }
    }
    return ''
}

/**
 * Resolves the effective BCP-47 locale using precedence:
 * `GlobalMDCContext.locale` (when non-empty) > nearest DOM `[lang]` (crossing shadow roots) > `navigator.language` > `'en'`.
 */
export const resolveLocale = (
    config?: Partial<GlobalMDCContextConfig> | null,
) => (element?: Element | null): string => {
    const override = config?.locale?.trim()
    if (override) {
        return override
    }
    const domLang = findDomLang(element)
    if (domLang) {
        return domLang
    }
    if (typeof navigator !== 'undefined' && typeof navigator.language === 'string') {
        const navLang = navigator.language.trim()
        if (navLang) {
            return navLang
        }
    }
    return 'en'
}

/**
 * Extracts a defensive copy of message overrides (optionally scoped to a namespace)
 * from `GlobalMDCContextConfig.messages`.
 */
export const resolveMessages = <T extends Record<string, unknown> = Record<string, unknown>>(
    namespace?: string,
) => (config?: Partial<GlobalMDCContextConfig> | null): Partial<T> => {
    const messages = config?.messages
    if (!messages || !isPlainObject(messages)) {
        return {}
    }
    if (namespace === undefined) {
        return clonePlainRecord(messages) as Partial<T>
    }
    if (UnsafeRecordKeys.has(namespace)) {
        return {}
    }
    const scoped = messages[namespace]
    if (!isPlainObject(scoped)) {
        return {}
    }
    return clonePlainRecord(scoped) as Partial<T>
}

class _GlobalMDCContextProvider {
    private constructor() {}

    private static _Instance: _GlobalMDCContextProvider | null = null
    public static get Instance() {
        if (!this._Instance) {
            this._Instance = new _GlobalMDCContextProvider()
        }
        return this._Instance
    }

    private provider: ContextProvider<typeof GlobalMDCContext> | null = null
    private currentConfig: GlobalMDCContextConfig = createDefaultConfig()

    public get isAttached(): boolean {
        return this.provider !== null
    }

    public getConfig(): Readonly<GlobalMDCContextConfig> {
        return {
            ripple: { ...this.currentConfig.ripple },
            focusRing: { ...this.currentConfig.focusRing },
            elevation: { ...this.currentConfig.elevation },
            motionScheme: this.currentConfig.motionScheme,
            locale: this.currentConfig.locale,
            messages: clonePlainRecord(this.currentConfig.messages as Record<string, unknown>),
            defaults: cloneDefaultsRecord(this.currentConfig.defaults),
        }
    }

    private mergeConfig(config: Partial<GlobalMDCContextConfig>): GlobalMDCContextConfig {
        const nextMotionScheme = config.motionScheme !== undefined
            ? assertValidMotionScheme(config.motionScheme)
            : this.currentConfig.motionScheme

        let nextLocale = this.currentConfig.locale
        if ('locale' in config) {
            if (config.locale !== undefined && typeof config.locale !== 'string') {
                throw new TypeError(`Invalid locale: expected string, got ${typeof config.locale}.`)
            }
            nextLocale = config.locale ?? ''
        }

        return {
            ...this.currentConfig,
            ...config,
            ripple: {
                ...this.currentConfig.ripple,
                ...(config.ripple ?? {}),
            },
            focusRing: {
                ...this.currentConfig.focusRing,
                ...(config.focusRing ?? {}),
            },
            elevation: {
                ...this.currentConfig.elevation,
                ...(config.elevation ?? {}),
            },
            motionScheme: nextMotionScheme,
            locale: nextLocale,
            messages: mergeMessagesRecord(this.currentConfig.messages, config.messages),
            defaults: mergeDefaultsRecord(this.currentConfig.defaults, config.defaults),
        }
    }

    public attach(initialConfig: Partial<GlobalMDCContextConfig> = {}): void {
        if (isServer || this.provider) {
            return
        }
        this.currentConfig = this.mergeConfig(initialConfig)
        this.provider = new ContextProvider(document.documentElement, {
            initialValue: this.currentConfig,
            context: GlobalMDCContext,
        })
    }

    public setConfig(config: Partial<GlobalMDCContextConfig>): void {
        if (!this.provider) {
            throw new Error('GlobalMDCContextProvider is not attached yet. Call attach() first.')
        }
        this.currentConfig = this.mergeConfig(config)
        this.provider.setValue(this.currentConfig)
    }

    public detach(): void {
        if (!this.provider) {
            return
        }
        if (!isServer && typeof document !== 'undefined') {
            document.documentElement.removeEventListener('context-request', this.provider.onContextRequest)
            document.documentElement.removeEventListener('context-provider', this.provider.onProviderRequest)
        }
        this.provider = null
    }

    public reset(): void {
        this.currentConfig = createDefaultConfig()
        if (this.provider) {
            this.provider.setValue(this.currentConfig)
        }
        this.detach()
    }
}

export const GlobalMDCContextProvider = _GlobalMDCContextProvider.Instance
