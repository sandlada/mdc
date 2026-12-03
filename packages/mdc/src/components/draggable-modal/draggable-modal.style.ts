/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css } from 'lit'

export const DraggableModalStyles = css`
    @layer mdc.draggable-modal.component {
        :host([position="fixed"]) {
            position: fixed;
        }

        :host([position="absolute"]) {
            position: absolute;
        }
    }
`
