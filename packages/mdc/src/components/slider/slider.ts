/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 *
 * @fileoverview
 * `mdc-slider` — Material Design 3 Expressive slider.
 *
 * Designed strictly from Figma MD3 Expressive prototype and Android Jetpack
 * Compose `Slider` / `RangeSlider` / `SliderDefaults` specifications:
 * - Five sizes: `extra-small` (default), `small`, `medium`, `large`, `extra-large`
 * - Three types: `standard`, `centered`, `range`
 * - Two orientations: `horizontal` (default), `vertical`
 * - Resting 4px handle morphing to 2px when pressed/dragged
 * - 6px thumb-to-track gap, 2px inner track corners, size-locked outer corners
 * - Accurate discrete ticks, stop indicators, optional inset icon (M/L/XL),
 *   and 48px touch/hover targets with animated value indicator pills
 *
 * @link https://m3.material.io/components/sliders/specs
 */

import { customElement } from 'lit/decorators.js'
import { DisabledCursorStyles } from '../../utils/behaviors'
import '../focus-ring/focus-ring'
import '../icon/icon'
import { BaseSlider } from './internal/base-slider'
import { SliderStyles } from './slider.style'

declare global {
    interface HTMLElementTagNameMap {
        'mdc-slider': MDCSlider
    }
}

/**
 * @element mdc-slider
 *
 * @slot icon - Optional inset icon for `medium`, `large`, and `extra-large` standard sliders.
 *
 * @fires input - Fired continuously as the slider value changes during interaction.
 * @fires change - Fired when an interaction completes and the value has changed.
 *
 * @csspart container - Root interactive slider container.
 * @csspart track - Track segment element.
 * @csspart handle - Visual handle nub element.
 * @csspart label - Value indicator text element.
 * @csspart focus-ring - Focus ring element attached to each thumb.
 *
 * @version
 * Material Design 3 Expressive
 */
@customElement('mdc-slider')
export class MDCSlider extends BaseSlider {
    static override styles = [SliderStyles, DisabledCursorStyles]
}
