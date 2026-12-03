/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { customElement } from 'lit/decorators.js'
import { DraggableModalStyles } from './draggable-modal.style'
import { BaseDraggableModal } from './internal/base-draggable-modal'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-draggable-modal': MDCDraggableModal
    }
}

@customElement('mdc-draggable-modal')
export class MDCDraggableModal extends BaseDraggableModal {
    public static override styles = [DraggableModalStyles]
}
