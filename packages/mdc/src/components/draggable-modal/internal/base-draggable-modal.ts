/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, LitElement, type PropertyValues, type TemplateResult } from 'lit'
import { property, query } from 'lit/decorators.js'
import { styleMap } from 'lit/directives/style-map.js'
import { DraggableModalController } from '../draggable-modal-controller'
import {
    PositioningModes,
    type IMDCDraggableModal,
    type PositioningMode,
} from '../draggable-modal.interface'

export abstract class BaseDraggableModal extends LitElement implements IMDCDraggableModal {

    @property({ type: Boolean, attribute: 'boundary-protection', reflect: true })
    public boundaryProtection: boolean = false

    @property({ type: String, reflect: true })
    public position: PositioningMode = PositioningModes.Fixed

    private readonly controller = new DraggableModalController(this)

    @query('.draggable-container')
    private readonly surfaceElement!: HTMLElement

    public override get clientWidth(): number {
        return this.surfaceElement.clientWidth
    }
    public override get offsetWidth(): number {
        return this.surfaceElement.offsetWidth
    }
    public override get offsetLeft(): number {
        return this.surfaceElement.offsetLeft
    }
    public override get clientHeight(): number {
        return this.surfaceElement.clientHeight
    }
    public override get offsetHeight(): number {
        return this.surfaceElement.offsetHeight
    }
    public override get offsetTop(): number {
        return this.surfaceElement.offsetTop
    }
    public override getClientRects(): DOMRectList {
        return this.surfaceElement.getClientRects()
    }
    public override getBoundingClientRect(): DOMRect {
        return this.surfaceElement.getBoundingClientRect()
    }

    public override connectedCallback(): void {
        super.connectedCallback()
        this.addEventListener('mousedown', this.handleInteractionStart)
        this.addEventListener('touchstart', this.handleInteractionStart)
    }

    public override disconnectedCallback(): void {
        this.removeEventListener('mousedown', this.handleInteractionStart)
        this.removeEventListener('touchstart', this.handleInteractionStart)
        super.disconnectedCallback()
    }

    protected override willUpdate(changedProperties: PropertyValues<this>): void {
        if (changedProperties.has('boundaryProtection')) {
            this.controller.boundaryProtection = this.boundaryProtection
        }
        if (changedProperties.has('position')) {
            this.controller.positioningMode = this.position
        }
    }

    protected override render(): TemplateResult {
        const styles = {
            position: this.controller.positioningMode,
            left: `${this.controller.position.x}px`,
            top: `${this.controller.position.y}px`,
            cursor: this.controller.isDragging ? 'grabbing' : 'default',
        }
        return html`
            <div class="draggable-container" part="container" style=${styleMap(styles)}>
                <slot></slot>
            </div>
        `
    }

    private readonly handleInteractionStart = (event: MouseEvent | TouchEvent): void => {
        const origin = (event.composedPath()[0] as HTMLElement | undefined) ?? (event.target as HTMLElement)
        const handle = typeof origin?.closest === 'function' ? origin.closest('[data-drag-handle]') : null

        if (handle) {
            this.controller.startDrag(event)
        }
    }
}
