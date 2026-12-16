/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, isServer, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, state } from 'lit/decorators.js'
import {
    SpatialPanelShape,
    SpatialPanelTone,
    type IMDCSpatialPanel,
    type IXRSessionLike,
    type SpatialDomOverlayType,
    type SpatialElevationLevel,
} from '../spatial-panel.interface'
import { SpatialPanelStyles } from '../spatial-panel.style'
import { SpatialPanelController, type ResizeCorner } from './spatial-panel-controller'

export class BaseSpatialPanel extends LitElement implements IMDCSpatialPanel {
    public static override styles = SpatialPanelStyles

    @property({ type: String, reflect: true })
    public tone: SpatialPanelTone = SpatialPanelTone.SurfaceContainerLow

    @property({ type: String, reflect: true })
    public shape: SpatialPanelShape = SpatialPanelShape.ExtraLarge

    @property({ type: Number, reflect: true })
    public elevation: SpatialElevationLevel = 2

    @property({ type: Boolean, reflect: true })
    public movable: boolean = false

    @property({ type: Boolean, reflect: true })
    public resizable: boolean = false

    @property({ type: Number })
    public x: number = 0

    @property({ type: Number })
    public y: number = 0

    @property({ type: Number })
    public width: number | null = null

    @property({ type: Number })
    public height: number | null = null

    @property({ type: Number, attribute: 'min-width' })
    public minWidth: number = 280

    @property({ type: Number, attribute: 'min-height' })
    public minHeight: number = 180

    @property({ type: Number, attribute: 'max-width' })
    public maxWidth: number = 1600

    @property({ type: Number, attribute: 'max-height' })
    public maxHeight: number = 1200

    @property({ type: String, attribute: 'panel-title' })
    public panelTitle: string = ''

    @property({ type: Boolean, reflect: true, attribute: 'xr-active' })
    public xrActive: boolean = false

    @property({ type: String, reflect: true, attribute: 'dom-overlay-type' })
    public domOverlayType: SpatialDomOverlayType | null = null

    @state()
    private hasTopOrbiter: boolean = false

    @state()
    private hasBottomOrbiter: boolean = false

    @state()
    private hasStartOrbiter: boolean = false

    @state()
    private hasEndOrbiter: boolean = false

    private readonly controller = new SpatialPanelController(this)

    public get session(): IXRSessionLike | null {
        return this.controller.session
    }

    public set session(value: IXRSessionLike | null) {
        this.controller.attachSession(value)
    }

    public get xrSupported(): boolean {
        return this.controller.xrSupported
    }

    public attachSession(session: IXRSessionLike | null): void {
        this.controller.attachSession(session)
    }

    public resetPosition(): void {
        this.x = 0
        this.y = 0
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        super.willUpdate(changedProperties)
        if (isServer) return
        this.reconcileOrbiterPresence()

        if (changedProperties.has('x') || changedProperties.has('y')) {
            this.style.transform = this.x !== 0 || this.y !== 0 ? `translate3d(${this.x}px, ${this.y}px, 0px)` : ''
        }

        if (changedProperties.has('width')) {
            this.style.width = this.width !== null ? `${this.width}px` : ''
        }

        if (changedProperties.has('height')) {
            this.style.height = this.height !== null ? `${this.height}px` : ''
        }

        if (changedProperties.has('elevation') || changedProperties.has('xrActive')) {
            const effectiveElevation = this.xrActive ? Math.max(this.elevation, 3) : this.elevation
            this.style.setProperty('--mdc-elevation-level', String(effectiveElevation))
        }
    }

    protected override render(): TemplateResult {
        return html`
            <div
                class="panel"
                part="panel"
                role="region"
                aria-label=${this.panelTitle || 'Spatial panel'}
            >
                <mdc-elevation part="elevation" exportparts="surface: elevation-surface"></mdc-elevation>
                <div class="background" part="background"></div>
                <div class="body" part="body">
                    <slot></slot>
                </div>

                ${this.renderDragHandle()}
                ${this.renderResizeHandles()}

                <div class="orbiter orbiter-top" part="orbiter-top" ?hidden=${!this.hasTopOrbiter}>
                    <slot name="orbiter-top" @slotchange=${this.onOrbiterSlotChange('top')}></slot>
                </div>
                <div class="orbiter orbiter-bottom" part="orbiter-bottom" ?hidden=${!this.hasBottomOrbiter}>
                    <slot name="orbiter-bottom" @slotchange=${this.onOrbiterSlotChange('bottom')}></slot>
                </div>
                <div class="orbiter orbiter-start" part="orbiter-start" ?hidden=${!this.hasStartOrbiter}>
                    <slot name="orbiter-start" @slotchange=${this.onOrbiterSlotChange('start')}></slot>
                </div>
                <div class="orbiter orbiter-end" part="orbiter-end" ?hidden=${!this.hasEndOrbiter}>
                    <slot name="orbiter-end" @slotchange=${this.onOrbiterSlotChange('end')}></slot>
                </div>
            </div>
        `
    }

    private renderDragHandle(): TemplateResult | typeof nothing {
        if (!this.movable) {
            return nothing
        }

        return html`
            <button
                type="button"
                class="drag-handle"
                part="drag-handle"
                aria-label="Move spatial panel"
                @pointerdown=${(event: PointerEvent) => this.controller.startMove(event)}
                @keydown=${(event: KeyboardEvent) => this.controller.handleMoveKeyDown(event)}
            >
                <span class="drag-pill" aria-hidden="true"></span>
            </button>
        `
    }

    private renderResizeHandles(): TemplateResult | typeof nothing {
        if (!this.resizable) {
            return nothing
        }

        const corners: readonly { corner: ResizeCorner; label: string }[] = [
            { corner: 'nw', label: 'Resize top-left corner' },
            { corner: 'ne', label: 'Resize top-right corner' },
            { corner: 'sw', label: 'Resize bottom-left corner' },
            { corner: 'se', label: 'Resize bottom-right corner' },
        ]

        return html`
            ${corners.map(
                ({ corner, label }) => html`
                    <button
                        type="button"
                        class="resize-handle resize-${corner}"
                        part="resize-handle resize-handle-${corner}"
                        aria-label=${label}
                        @pointerdown=${(event: PointerEvent) => this.controller.startResize(corner, event)}
                    ></button>
                `,
            )}
        `
    }

    private reconcileOrbiterPresence(): void {
        if (isServer) return
        let top = false
        let bottom = false
        let start = false
        let end = false

        for (const child of Array.from(this.children)) {
            const slotName = child.getAttribute('slot')
            if (slotName === 'orbiter-top') {
                top = true
            } else if (slotName === 'orbiter-bottom') {
                bottom = true
            } else if (slotName === 'orbiter-start') {
                start = true
            } else if (slotName === 'orbiter-end') {
                end = true
            }
        }

        this.hasTopOrbiter = top
        this.hasBottomOrbiter = bottom
        this.hasStartOrbiter = start
        this.hasEndOrbiter = end
    }

    private onOrbiterSlotChange(edge: 'top' | 'bottom' | 'start' | 'end') {
        return (event: Event): void => {
            const slot = event.target as HTMLSlotElement
            const hasElements = slot.assignedElements({ flatten: true }).length > 0

            switch (edge) {
                case 'top':
                    this.hasTopOrbiter = hasElements
                    break
                case 'bottom':
                    this.hasBottomOrbiter = hasElements
                    break
                case 'start':
                    this.hasStartOrbiter = hasElements
                    break
                case 'end':
                    this.hasEndOrbiter = hasElements
                    break
            }
        }
    }
}
