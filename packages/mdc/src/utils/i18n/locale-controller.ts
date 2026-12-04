/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { ContextConsumer } from '@lit/context'
import { isServer, type ReactiveController, type ReactiveControllerHost } from 'lit'
import { GlobalMDCContext, type GlobalMDCContextConfig } from '../context-provider'
import { assertValidLocale } from './intl'
import {
    formatMessage,
    resolveComponentMessage,
    type IMDCLocaleMessages,
    type IMDCLocaleSection,
} from './messages'

const DefaultFallbackLocale = 'en-US'

const findClosestLang = (element?: Element | null): string => {
    if (typeof Element === 'undefined' || !element) {
        return ''
    }
    let current: Node | null | undefined = element
    while (current) {
        if (current instanceof Element && typeof current.closest === 'function') {
            const matched = current.closest('[lang]')
            const lang = matched?.getAttribute('lang')?.trim()
            if (lang) {
                return lang
            }
        }
        const root = current.getRootNode?.()
        current = typeof ShadowRoot !== 'undefined' && root instanceof ShadowRoot ? root.host : null
    }
    return ''
}

const resolveDocumentLang = (): string => {
    if (typeof document === 'undefined') {
        return ''
    }
    const raw = document.documentElement?.lang || document.documentElement?.getAttribute('lang') || ''
    return raw.trim()
}

const resolveNavigatorLang = (): string => {
    if (typeof navigator !== 'undefined' && typeof navigator.language === 'string') {
        return navigator.language.trim()
    }
    return ''
}

/**
 * Resolves the effective BCP-47 locale using the precedence chain:
 * 1. Explicit component `locale` property
 * 2. `GlobalMDCContext.locale`
 * 3. `el.closest('[lang]')?.getAttribute('lang')` (crossing shadow DOM boundaries)
 * 4. `document.documentElement.lang`
 * 5. `navigator.language`
 * 6. `'en-US'`
 */
export const resolveEffectiveLocale = (
    options: {
        explicitLocale?: string | null
        contextLocale?: string | null
        element?: Element | null
    } = {},
): string => {
    const candidates = [
        options.explicitLocale?.trim(),
        options.contextLocale?.trim(),
        findClosestLang(options.element),
        resolveDocumentLang(),
        resolveNavigatorLang(),
    ]
    for (const candidate of candidates) {
        if (candidate) {
            try {
                assertValidLocale(candidate)
                return candidate
            } catch {
                // Ignore invalid ambient tags and continue down the chain.
            }
        }
    }
    return DefaultFallbackLocale
}

export interface ILocaleControllerOptions {
    getExplicitLocale?: () => string | null | undefined
    onChange?: () => void
}

/**
 * Lit `ReactiveController` that subscribes to `GlobalMDCContext` updates and
 * DOM `lang` attribute mutations across shadow boundaries and `document.documentElement`.
 */
export class LocaleController implements ReactiveController {
    private readonly host: ReactiveControllerHost & HTMLElement
    private readonly options: ILocaleControllerOptions
    private readonly consumer: ContextConsumer<typeof GlobalMDCContext, ReactiveControllerHost & HTMLElement>
    private langObserver: MutationObserver | null = null
    private lastLocale = ''

    public constructor(
        host: ReactiveControllerHost & HTMLElement,
        options: ILocaleControllerOptions = {},
    ) {
        this.host = host
        this.options = options
        host.addController(this)

        this.consumer = new ContextConsumer(host, {
            context: GlobalMDCContext,
            subscribe: true,
            callback: () => {
                this.notifyHost()
            },
        })
    }

    public get contextConfig(): GlobalMDCContextConfig | undefined {
        return this.consumer.value
    }

    /**
     * Resolves the current effective BCP-47 locale for `host`.
     */
    public get locale(): string {
        const hostLocale = this.options.getExplicitLocale
            ? this.options.getExplicitLocale()
            : (this.host as unknown as { locale?: string }).locale
        return resolveEffectiveLocale({
            explicitLocale: hostLocale,
            contextLocale: this.consumer.value?.locale,
            element: this.host,
        })
    }

    /**
     * Resolves a localized message string using precedence:
     * `explicit > GlobalMDCContext.messages > DefaultMDCLocaleMessages`.
     */
    public message<
        S extends IMDCLocaleSection,
        K extends keyof IMDCLocaleMessages[S] & string,
    >(
        section: S,
        key: K,
        fallbackSection?: IMDCLocaleSection,
        fallbackKey?: string,
        explicit?: string | null,
    ): string {
        return resolveComponentMessage(section, key, fallbackSection, fallbackKey)(
            this.consumer.value?.messages,
        )(explicit)
    }

    /**
     * Resolves and interpolates `{param}` placeholders in a localized message template.
     */
    public format<
        S extends IMDCLocaleSection,
        K extends keyof IMDCLocaleMessages[S] & string,
    >(
        section: S,
        key: K,
        params: Record<string, string | number>,
        explicit?: string | null,
    ): string {
        const template = this.message(section, key, undefined, undefined, explicit)
        return formatMessage(template)(params)
    }

    /**
     * Returns whether `GlobalMDCContext.messages` defines an explicit override
     * for `section[key]`.
     */
    public hasOverride<
        S extends IMDCLocaleSection,
        K extends keyof IMDCLocaleMessages[S] & string,
    >(
        section: S,
        key: K,
    ): boolean {
        const messages = this.consumer.value?.messages as Record<string, unknown> | undefined
        if (!messages || typeof messages !== 'object') return false
        const scoped = messages[section]
        if (!scoped || typeof scoped !== 'object') return false
        return typeof (scoped as Record<string, unknown>)[key] === 'string'
    }

    public hostConnected(): void {
        if (isServer) return
        this.lastLocale = this.locale
        this.observeLangChanges()
    }

    public hostDisconnected(): void {
        this.langObserver?.disconnect()
        this.langObserver = null
    }

    private observeLangChanges(): void {
        if (isServer || typeof MutationObserver === 'undefined') return
        this.langObserver?.disconnect()

        const observer = new MutationObserver(() => {
            const next = this.locale
            if (next !== this.lastLocale) {
                this.lastLocale = next
            }
            this.notifyHost()
        })

        const observed = new Set<Node>()
        const observeNode = (node: Node | null | undefined): void => {
            if (!node || observed.has(node)) return
            observed.add(node)
            observer.observe(node, { attributes: true, attributeFilter: ['lang'] })
        }

        let current: Node | null | undefined = this.host
        while (current) {
            if (current instanceof Element) {
                observeNode(current)
            }
            if (current.parentElement) {
                current = current.parentElement
                continue
            }
            const root = current.getRootNode?.()
            current = root instanceof ShadowRoot ? root.host : null
        }

        if (typeof document !== 'undefined' && document.documentElement) {
            observeNode(document.documentElement)
        }

        this.langObserver = observer
    }

    private notifyHost(): void {
        this.options.onChange?.()
        this.host.requestUpdate()
    }
}
