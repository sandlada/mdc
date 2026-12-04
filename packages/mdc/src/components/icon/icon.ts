/**
 * @license
 * Copyright 2025 Sandlada & Kai Orion
 * SPDX-License-Identifier: MIT
 */
import { html, isServer, LitElement, nothing, type PropertyValues } from 'lit'
import { customElement, property, state } from 'lit/decorators.js'
import { styleMap } from 'lit/directives/style-map.js'
import { mixinDelegatesAria } from '../../utils/aria'
import { composeMixin } from '../../utils/compose-mixin'
import { emitEvent } from '../../utils/event'
import {
    IconErrorEvent,
    IconLoadEvent,
    type IMDCIcon,
    type IMDCIconErrorEventDetail,
} from './icon.interface'
import { Styles } from './icon.style'
import { getIconLibrary, observeIconRegistry } from './internal/icon-registry'
import { cloneSvgElement, loadSanitizedSvg } from './internal/svg-loader'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-icon': MDCIcon
    }
}

type ResolvedIconSource =
    | { kind: 'url'; url: string }
    | { kind: 'library'; libraryName: string; iconName: string }

/**
 * `mdc-icon` renders Material Symbols ligatures, slotted inline SVGs,
 * external SVG URLs via `src`, or icons resolved through a registered `library`.
 *
 * @example
 * ```html
 * <mdc-icon name="send"></mdc-icon>
 * <mdc-icon src="/icons/custom.svg" auto-mirror></mdc-icon>
 * <mdc-icon library="heroicons" name="home"></mdc-icon>
 * ```
 *
 * @fires load - Dispatched when an external SVG finishes loading and rendering (`bubbles: false, composed: false`).
 * @fires error - Dispatched when an external SVG fails to fetch, parse, or resolve (`bubbles: false, composed: false`).
 *
 * @version
 * Material Design 3 - MaterialSymbols Supported
 *
 * @link
 * https://m3.material.io/styles/icons/overview
 */
@customElement('mdc-icon')
export class MDCIcon extends composeMixin(
    mixinDelegatesAria
)(LitElement) implements IMDCIcon {

    static override styles = Styles

    /**
     * The name of the icon (Material Symbols ligature text, or icon name within `library`).
     * Recommended over slot content for dynamic icons.
     */
    @property({ type: String })
    public name: string | undefined = void 0

    /**
     * External SVG URL (or `data:image/svg+xml` URL) to fetch, sanitize, and render.
     * Takes precedence over `library` and ligature `name`.
     */
    @property({ type: String })
    public src: string | undefined = void 0

    /**
     * Name of an icon library registered via `registerIconLibrary`.
     */
    @property({ type: String })
    public library: string | undefined = void 0

    /**
     * Horizontally mirrors the rendered icon when the host matches `:dir(rtl)`
     * (equivalent to AndroidX `Icons.AutoMirrored`).
     */
    @property({ type: Boolean, attribute: 'auto-mirror', reflect: true })
    public autoMirror: boolean = false

    /**
     * Material Symbols: Fill axis (0 or 1).
     */
    @property({ type: Boolean, reflect: true })
    public filled: boolean = false

    /**
     * Material Symbols: Weight axis (100-700).
     * Default is 400.
     */
    @property({ type: Number, reflect: true })
    public weight: number = 400

    /**
     * Material Symbols: Grade axis (-25, 0, 200).
     * Granular weight adjustments.
     */
    @property({ type: Number, reflect: true })
    public grade: number = 0

    /**
     * Material Symbols: Optical Size axis (20-48).
     * Adjusts stroke thickness based on icon size.
     */
    @property({ type: Number, attribute: 'optical-size', reflect: true })
    public opticalSize: number = 24

    @state()
    private svgElement: SVGElement | null = null

    private loadToken = 0
    private unobserveRegistry: (() => void) | null = null

    private readonly registryObserver = {
        onIconLibraryChange: (libraryName: string) => {
            if (isServer || this.src?.trim()) {
                return
            }
            const explicitLibrary = this.library?.trim()
            const activeLibrary = explicitLibrary || (this.name?.trim() ? 'default' : '')
            if (activeLibrary === libraryName) {
                void this.loadExternalSvg()
            }
        },
    }

    protected override willUpdate(changedProperties: PropertyValues): void {
        super.willUpdate(changedProperties)
        if (changedProperties.has('src') || changedProperties.has('library') || changedProperties.has('name')) {
            this.loadToken++
            if (this.svgElement !== null) {
                this.svgElement = null
            }
        }
    }

    protected override render() {
        const fontSettings = `'FILL' ${this.filled ? 1 : 0}, 'wght' ${this.weight}, 'GRAD' ${this.grade}, 'opsz' ${this.opticalSize}`
        const style = {
            'font-variation-settings': fontSettings,
        }

        const isExternal = this.resolveExternalSource() !== null
        const content = isExternal
            ? (this.svgElement ?? nothing)
            : (this.name ? this.name : html`<slot></slot>`)

        return html`
            <span class="icon-container" part="container" style="${styleMap(style)}">
                ${content}
            </span>
        `
    }

    override connectedCallback(): void {
        super.connectedCallback()
        this.updateAriaState()
        if (!isServer) {
            this.unobserveRegistry = observeIconRegistry(this.registryObserver)
            if (this.hasUpdated && this.resolveExternalSource() !== null && this.svgElement === null) {
                void this.loadExternalSvg()
            }
        }
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback()
        this.loadToken++
        this.unobserveRegistry?.()
        this.unobserveRegistry = null
    }

    protected override updated(changedProperties: PropertyValues): void {
        super.updated(changedProperties)
        // If aria attributes change dynamically (e.g. user sets label later), re-evaluate
        if (changedProperties.has('ariaLabel') || changedProperties.has('ariaLabelledBy')) {
            this.updateAriaState()
        }
        if (!isServer && (changedProperties.has('src') || changedProperties.has('library') || changedProperties.has('name'))) {
            void this.loadExternalSvg()
        }
    }

    private resolveExternalSource(): ResolvedIconSource | null {
        const trimmedSrc = this.src?.trim()
        if (trimmedSrc) {
            return { kind: 'url', url: trimmedSrc }
        }

        const trimmedLibrary = this.library?.trim()
        const trimmedName = this.name?.trim() ?? ''
        if (trimmedLibrary) {
            return { kind: 'library', libraryName: trimmedLibrary, iconName: trimmedName }
        }

        if (trimmedName && getIconLibrary('default')) {
            return { kind: 'library', libraryName: 'default', iconName: trimmedName }
        }

        return null
    }

    private async loadExternalSvg(): Promise<void> {
        const requestToken = ++this.loadToken
        if (isServer) {
            return
        }

        const source = this.resolveExternalSource()
        if (!source || (source.kind === 'library' && !source.iconName)) {
            if (this.svgElement !== null) {
                this.svgElement = null
            }
            return
        }

        try {
            let targetUrl: string
            let mutator: ((svg: SVGElement) => void) | undefined

            if (source.kind === 'url') {
                targetUrl = source.url
            } else {
                const lib = getIconLibrary(source.libraryName)
                if (!lib) {
                    throw new Error(`[mdc-icon] Icon library "${source.libraryName}" is not registered.`)
                }
                targetUrl = lib.resolver(source.iconName)
                if (typeof targetUrl !== 'string' || targetUrl.trim().length === 0) {
                    throw new Error(`[mdc-icon] Icon library "${source.libraryName}" returned an empty URL for "${source.iconName}".`)
                }
                mutator = lib.mutator
            }

            const cachedSvg = await loadSanitizedSvg(targetUrl)
            if (this.loadToken !== requestToken || !this.isConnected) {
                return
            }

            const instanceSvg = cloneSvgElement(cachedSvg)
            if (mutator) {
                mutator(instanceSvg)
            }

            this.svgElement = instanceSvg
            await this.updateComplete

            if (this.loadToken !== requestToken || !this.isConnected) {
                return
            }

            emitEvent(this, IconLoadEvent, { bubbles: false, composed: false })
        } catch (err) {
            if (this.loadToken !== requestToken || !this.isConnected) {
                return
            }

            this.svgElement = null
            await this.updateComplete

            if (this.loadToken !== requestToken || !this.isConnected) {
                return
            }

            const error = err instanceof Error ? err : new Error(String(err))
            emitEvent<IMDCIconErrorEventDetail>(this, IconErrorEvent, {
                detail: { error },
                bubbles: false,
                composed: false,
            })
        }
    }

    /**
     * Intelligently manages aria-hidden.
     * Default to hidden (decorative), but reveal if labeled (semantic).
     */
    private updateAriaState(): void {
        const hasLabel = this.hasAttribute('aria-label') || this.hasAttribute('aria-labelledby')
        const explicitHidden = this.getAttribute('aria-hidden')

        // If user explicitly set aria-hidden="false", respect it
        if (explicitHidden === 'false') {
            return
        }

        if (hasLabel) {
            // It has semantic meaning, ensure it is NOT hidden
            this.removeAttribute('aria-hidden')
        } else {
            // It is decorative, ensure it IS hidden
            this.setAttribute('aria-hidden', 'true')
        }
    }

}
