/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { html, isServer, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { property, query, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'
import { styleMap } from 'lit/directives/style-map.js'
import { when } from 'lit/directives/when.js'
import type { AriaMixinStrict } from '../../../utils/aria'
import {
    CreateValidator,
    GetValidityAnchor,
    mixinConstraintValidation,
    mixinDisabledCursor,
    mixinElementInternals,
    mixinSoftDisabled,
} from '../../../utils/behaviors'
import { SliderValidator } from '../../../utils/behaviors/validators/slider-validator'
import { composeMixin } from '../../../utils/compose-mixin'
import { isActivationClick } from '../../../utils/event'
import { GetFormState, GetFormValue, mixinFormAssociated } from '../../../utils/form'
import { mixinFocusRingOptions } from '../../focus-ring/focus-ring-options.mixin'
import {
    type IMDCSlider,
    SliderDirection,
    SliderSize,
    SliderType,
} from '../slider.interface'
import { SliderInteractionController, type ISliderInteractionHost } from './slider-interaction-controller'
import {
    computeTicks,
    getEffectiveMinSeparation,
    getSafeBounds,
    snapRangeBound,
    snapValue,
    toVisualFraction,
    valueToFraction,
} from './slider-math'
import {
    computeTrackLayout,
    DefaultNominalLength,
    EdgeInset,
    getSizeMetrics,
    type ISizeMetrics,
    type ITrackSegmentDescriptor,
    PressedHandleWidth,
    RestHandleWidth,
    type ThumbId,
    ThumbTrackGap,
    thumbCenterPx,
    TickRadius,
} from './slider-metrics'

export class BaseSlider extends composeMixin(
    mixinElementInternals,
    mixinFormAssociated,
    mixinConstraintValidation,
    mixinFocusRingOptions,
    mixinSoftDisabled,
    mixinDisabledCursor,
)(LitElement) implements IMDCSlider, ISliderInteractionHost {

    static override shadowRootOptions: ShadowRootInit = {
        ...LitElement.shadowRootOptions,
        delegatesFocus: true,
    }

    declare disabled: boolean
    declare name: string

    private _value = 0
    private _valueStart = 0
    private _valueEnd = 100
    private _hasExplicitValue = false
    private _hasExplicitValueStart = false
    private _hasExplicitValueEnd = false
    private _initialized = false

    @property({ type: Number })
    public min = 0

    @property({ type: Number })
    public max = 100

    @property({ type: Number })
    public step = 1

    @property({ type: Number })
    public get value(): number {
        return this._value
    }
    public set value(next: number) {
        const prev = this._value
        this._hasExplicitValue = true
        this._value = next
        this.requestUpdate('value', prev)
    }

    @property({ type: Number, attribute: 'value-start' })
    public get valueStart(): number {
        return this._valueStart
    }
    public set valueStart(next: number) {
        const prev = this._valueStart
        this._hasExplicitValueStart = true
        this._valueStart = next
        this.requestUpdate('valueStart', prev)
    }

    @property({ type: Number, attribute: 'value-end' })
    public get valueEnd(): number {
        return this._valueEnd
    }
    public set valueEnd(next: number) {
        const prev = this._valueEnd
        this._hasExplicitValueEnd = true
        this._valueEnd = next
        this.requestUpdate('valueEnd', prev)
    }

    @property({ type: Number, attribute: 'min-separation' })
    public minSeparation = 0

    public get values(): [number, number] {
        return [this._valueStart, this._valueEnd]
    }
    public set values(next: [number, number]) {
        if (!Array.isArray(next) || next.length < 2 || !Number.isFinite(next[0]) || !Number.isFinite(next[1])) {
            throw new Error('mdc-slider: values must be a finite [start, end] tuple.')
        }
        this.valueStart = next[0]
        this.valueEnd = next[1]
    }

    @property({ type: String, reflect: true })
    public type: SliderType = SliderType.Standard

    @property({ type: String, reflect: true })
    public size: SliderSize = SliderSize.ExtraSmall

    @property({ type: String, reflect: true })
    public direction: SliderDirection = SliderDirection.Horizontal

    @property({ type: Boolean, reflect: true })
    public reversed = false

    @property({ type: Boolean, reflect: true })
    public ticks = false

    @property({ type: Boolean, reflect: true })
    public labeled = false

    @property({ type: String })
    public icon = ''

    @property({ type: String, attribute: 'value-label' })
    public valueLabel = ''

    @property({ type: String, attribute: 'value-label-start' })
    public valueLabelStart = ''

    @property({ type: String, attribute: 'value-label-end' })
    public valueLabelEnd = ''

    @property({ attribute: false })
    public valueFormatter?: (value: number) => string

    @property({ type: String, attribute: 'aria-label-start' })
    public ariaLabelStart = ''

    @property({ type: String, attribute: 'aria-label-end' })
    public ariaLabelEnd = ''

    @property({ type: String, attribute: 'aria-valuetext-start' })
    public ariaValueTextStart = ''

    @property({ type: String, attribute: 'aria-valuetext-end' })
    public ariaValueTextEnd = ''

    public get nameStart(): string {
        return this.getAttribute('name-start') ?? this.name
    }
    public set nameStart(value: string) {
        this.setAttribute('name-start', value)
    }

    public get nameEnd(): string {
        return this.getAttribute('name-end') ?? this.nameStart
    }
    public set nameEnd(value: string) {
        this.setAttribute('name-end', value)
    }

    @query('.container')
    private readonly containerElement!: HTMLDivElement | null

    @query('.thumb[data-thumb="start"]')
    private readonly thumbStartElement!: HTMLDivElement | null

    @query('.thumb[data-thumb="end"]')
    private readonly thumbEndElement!: HTMLDivElement | null

    @state() public hoveredThumb: ThumbId | null = null
    @state() public pressedThumb: ThumbId | null = null
    @state() public focusedThumb: ThumbId | null = null
    @state() public trackLength = 0
    @state() private hasSlottedIcon = false

    private resizeObserver?: ResizeObserver
    protected readonly interaction: SliderInteractionController

    constructor() {
        super()
        this.interaction = new SliderInteractionController(this)
        if (!isServer) {
            this.addEventListener('click', (event: MouseEvent) => {
                if (!isActivationClick(event)) return
                this.focus()
            })
        }
    }

    public override connectedCallback() {
        super.connectedCallback()
        if (!isServer && typeof ResizeObserver !== 'undefined') {
            this.resizeObserver = new ResizeObserver((entries) => {
                for (const entry of entries) {
                    const rect = entry.contentRect
                    const length = this.direction === SliderDirection.Vertical ? rect.height : rect.width
                    if (Math.abs(length - this.trackLength) > 0.5) {
                        this.trackLength = length
                    }
                }
            })
            if (this.containerElement) {
                this.resizeObserver.observe(this.containerElement)
            }
        }
    }

    public override disconnectedCallback() {
        super.disconnectedCallback()
        this.resizeObserver?.disconnect()
        this.resizeObserver = undefined
        this.pressedThumb = null
        this.hoveredThumb = null
        this.focusedThumb = null
    }

    protected override firstUpdated(_changed: PropertyValues) {
        if (this.containerElement && this.resizeObserver) {
            this.resizeObserver.observe(this.containerElement)
        }
    }

    public override focus(options?: FocusOptions) {
        const target = this.thumbStartElement ?? this.thumbEndElement
        target?.focus(options)
    }

    public getContainerElement(): HTMLDivElement | null {
        return this.containerElement
    }

    public getThumbElement(thumb: ThumbId): HTMLDivElement | null {
        return thumb === 'start' ? this.thumbStartElement : this.thumbEndElement
    }

    private normalizeRangeValues(safeMin: number, safeMax: number) {
        const snap = snapValue(safeMin, safeMax, this.step)
        const minSep = getEffectiveMinSeparation(this.minSeparation, safeMin, safeMax)
        this._valueStart = snap(this._valueStart)
        this._valueEnd = snap(this._valueEnd)
        if (this._valueEnd - this._valueStart < minSep) {
            this._valueStart = snapRangeBound(safeMin, safeMax, this.step, this._valueEnd - minSep, 'floor')
            if (this._valueEnd - this._valueStart < minSep) {
                this._valueEnd = snapRangeBound(safeMin, safeMax, this.step, this._valueStart + minSep, 'ceil')
            }
        }
    }

    protected override willUpdate(changed: PropertyValues) {
        const { safeMin, safeMax } = getSafeBounds(this.min, this.max)
        const snap = snapValue(safeMin, safeMax, this.step)

        if (!this._initialized) {
            this._initialized = true
            if (!this._hasExplicitValue && !this.hasAttribute('value')) {
                this._value = this.type === SliderType.Centered
                    ? snap((safeMin + safeMax) / 2)
                    : snap(safeMin)
            }
            if (!this._hasExplicitValueStart && !this.hasAttribute('value-start')) {
                this._valueStart = snap(safeMin + (safeMax - safeMin) / 3)
            }
            if (!this._hasExplicitValueEnd && !this.hasAttribute('value-end')) {
                this._valueEnd = snap(safeMin + (2 * (safeMax - safeMin)) / 3)
            }
        } else if (changed.has('type') && this.type === SliderType.Centered && !this._hasExplicitValue) {
            this._value = snap((safeMin + safeMax) / 2)
        }

        if ((changed.has('disabled') || changed.has('softDisabled')) && this.isDisabledOrSoftDisabled) {
            this.hoveredThumb = null
            this.pressedThumb = null
            if (this.disabled) {
                this.focusedThumb = null
            }
            this.interaction.reset()
        }

        this._value = snap(this._value)
        this.normalizeRangeValues(safeMin, safeMax)

        if (changed.has('direction') && this.containerElement) {
            const rect = this.containerElement.getBoundingClientRect()
            const length = this.direction === SliderDirection.Vertical ? rect.height : rect.width
            if (length > 0) {
                this.trackLength = length
            }
        }
    }

    private getEffectiveTrackLength(): number {
        return this.trackLength > 0 ? this.trackLength : DefaultNominalLength
    }

    private formatThumbLabel(val: number, explicitLabel: string): string {
        if (explicitLabel) return explicitLabel
        if (this.valueFormatter) return this.valueFormatter(val)
        return String(val)
    }

    protected getAriaLabelFor(thumb: ThumbId): string {
        const { ariaLabel } = this as AriaMixinStrict
        if (this.type === SliderType.Range) {
            if (thumb === 'start') {
                return this.ariaLabelStart || (ariaLabel ? `${ariaLabel} start` : 'Range start')
            }
            return this.ariaLabelEnd || (ariaLabel ? `${ariaLabel} end` : 'Range end')
        }
        return ariaLabel || 'Slider'
    }

    protected getAriaValueTextFor(thumb: ThumbId): string {
        if (this.type === SliderType.Range) {
            return thumb === 'start'
                ? this.ariaValueTextStart || this.formatThumbLabel(this._valueStart, this.valueLabelStart)
                : this.ariaValueTextEnd || this.formatThumbLabel(this._valueEnd, this.valueLabelEnd)
        }
        const { ariaValueText } = this as AriaMixinStrict
        return ariaValueText || this.formatThumbLabel(this._value, this.valueLabel)
    }

    public applyThumbValue(thumb: ThumbId, rawValue: number): boolean {
        const { safeMin, safeMax } = getSafeBounds(this.min, this.max)
        const snapped = snapValue(safeMin, safeMax, this.step)(rawValue)

        if (this.type === SliderType.Range) {
            const minSep = getEffectiveMinSeparation(this.minSeparation, safeMin, safeMax)
            if (thumb === 'start') {
                const maxAllowed = snapRangeBound(safeMin, safeMax, this.step, this._valueEnd - minSep, 'floor')
                const nextStart = Math.min(snapped, maxAllowed)
                if (nextStart === this._valueStart) return false
                this.valueStart = nextStart
                return true
            }
            const minAllowed = snapRangeBound(safeMin, safeMax, this.step, this._valueStart + minSep, 'ceil')
            const nextEnd = Math.max(snapped, minAllowed)
            if (nextEnd === this._valueEnd) return false
            this.valueEnd = nextEnd
            return true
        }

        if (snapped === this._value) return false
        this.value = snapped
        return true
    }

    public emitInteractionEvent(name: 'input' | 'change') {
        this.dispatchEvent(new Event(name, { bubbles: true, composed: true }))
    }

    protected handlePointerDown = (event: PointerEvent) => {
        this.interaction.handlePointerDown(event)
    }

    protected handlePointerMove = (event: PointerEvent) => {
        this.interaction.handlePointerMove(event)
    }

    protected handlePointerUp = (event: PointerEvent) => {
        this.interaction.handlePointerUp(event)
    }

    private handlePointerLeave = () => {
        this.interaction.handlePointerLeave()
    }

    private handleThumbFocusIn = (thumb: ThumbId) => (event: FocusEvent) => {
        this.interaction.handleThumbFocusIn(thumb, event)
    }

    private handleThumbFocusOut = (thumb: ThumbId) => () => {
        this.interaction.handleThumbFocusOut(thumb)
    }

    protected handleThumbKeyDown = (thumb: ThumbId) => (event: KeyboardEvent) => {
        this.interaction.handleThumbKeyDown(thumb, event)
    }

    private handleIconSlotChange = (event: Event) => {
        const slot = event.target as HTMLSlotElement
        this.hasSlottedIcon = slot.assignedNodes({ flatten: true }).length > 0
    }

    protected isStandardIconSupported(): boolean {
        return (
            this.type === SliderType.Standard &&
            (this.size === SliderSize.Medium ||
                this.size === SliderSize.Large ||
                this.size === SliderSize.ExtraLarge)
        )
    }

    protected override render() {
        const length = this.getEffectiveTrackLength()
        const metrics = getSizeMetrics(this.size)
        const isRange = this.type === SliderType.Range

        const startFraction = isRange ? valueToFraction(this.min, this.max)(this._valueStart) : 0
        const endFraction = valueToFraction(this.min, this.max)(isRange ? this._valueEnd : this._value)

        const startVf = toVisualFraction(this.reversed)(startFraction)
        const endVf = toVisualFraction(this.reversed)(endFraction)

        const startHandleHalf = (this.pressedThumb === 'start' ? PressedHandleWidth : RestHandleWidth) / 2
        const endHandleHalf = (this.pressedThumb === 'end' ? PressedHandleWidth : RestHandleWidth) / 2

        const endHandleCenterPx = thumbCenterPx(endVf, length)
        const startHandleCenterPx = thumbCenterPx(startVf, length)

        const layout = computeTrackLayout({
            type: this.type,
            reversed: this.reversed,
            length,
            startVf,
            endVf,
            startHandleHalf,
            endHandleHalf,
            startHandleCenterPx,
            endHandleCenterPx,
            stopInset: metrics.stopInset,
        })

        const { safeMin, safeMax } = getSafeBounds(this.min, this.max)
        const minSep = getEffectiveMinSeparation(this.minSeparation, safeMin, safeMax)
        const startAriaMax = isRange
            ? snapRangeBound(safeMin, safeMax, this.step, this._valueEnd - minSep, 'floor')
            : safeMax
        const endAriaMin = isRange
            ? snapRangeBound(safeMin, safeMax, this.step, this._valueStart + minSep, 'ceil')
            : safeMin

        const handleCenters = isRange ? [startHandleCenterPx, endHandleCenterPx] : [endHandleCenterPx]
        const tickMarks = this.ticks
            ? computeTicks({
                  min: this.min,
                  max: this.max,
                  step: this.step,
                  reversed: this.reversed,
                  activeStartVf: layout.activeStartVf,
                  activeEndVf: layout.activeEndVf,
                  handleCenters,
                  trackLength: length,
                  edgeInset: EdgeInset,
                  handleHalf: isRange ? Math.max(startHandleHalf, endHandleHalf) : endHandleHalf,
                  gap: ThumbTrackGap,
                  tickRadius: TickRadius,
                  hideStartEdge: layout.showStartStop,
                  hideEndEdge: layout.showEndStop,
              })
            : []

        return html`
            <div
                class="container"
                part="container"
                data-pressed-thumb=${this.pressedThumb ?? nothing}
                @pointerdown=${this.handlePointerDown}
                @pointermove=${this.handlePointerMove}
                @pointerup=${this.handlePointerUp}
                @pointercancel=${this.handlePointerUp}
                @pointerleave=${this.handlePointerLeave}
            >
                ${layout.segments.map((seg) => this.renderSegment(seg))}
                ${layout.showStartStop ? html`<div class="stop-indicator" part="indicator" data-edge="start" aria-hidden="true"></div>` : nothing}
                ${layout.showEndStop ? html`<div class="stop-indicator" part="indicator" data-edge="end" aria-hidden="true"></div>` : nothing}
                ${layout.showCenterDot ? html`<div class="stop-indicator" part="indicator" data-edge="center" aria-hidden="true"></div>` : nothing}
                ${tickMarks.map(
                    (tick) => html`
                        <div
                            class="tick"
                            data-active=${String(tick.active)}
                            style=${styleMap({ '--_tick-vf': String(tick.visualFraction) })}
                            aria-hidden="true"
                        ></div>
                    `,
                )}
                ${this.renderInsetIcon(length, endHandleCenterPx, endHandleHalf, metrics)}
                ${when(isRange, () =>
                    this.renderThumb({
                        thumb: 'start',
                        vf: startVf,
                        value: this._valueStart,
                        ariaMin: safeMin,
                        ariaMax: startAriaMax,
                        label: this.formatThumbLabel(this._valueStart, this.valueLabelStart),
                    }),
                )}
                ${this.renderThumb({
                    thumb: 'end',
                    vf: endVf,
                    value: isRange ? this._valueEnd : this._value,
                    ariaMin: endAriaMin,
                    ariaMax: safeMax,
                    label: this.formatThumbLabel(
                        isRange ? this._valueEnd : this._value,
                        isRange ? this.valueLabelEnd : this.valueLabel,
                    ),
                })}
            </div>
        `
    }

    private renderSegment(segment: ITrackSegmentDescriptor): TemplateResult {
        return html`
            <div
                class="track-segment"
                part="track"
                data-role=${segment.role}
                data-cap-start=${segment.capStart}
                data-cap-end=${segment.capEnd}
                style=${styleMap({
                    '--_seg-start': segment.segStart,
                    '--_seg-end': segment.segEnd,
                })}
                aria-hidden="true"
            ></div>
        `
    }

    private renderInsetIcon(
        length: number,
        handleCenterPx: number,
        handleHalf: number,
        metrics: ISizeMetrics,
    ): TemplateResult | typeof nothing {
        if (!this.isStandardIconSupported()) {
            return nothing
        }
        const hasIcon = Boolean(this.icon) || this.hasSlottedIcon
        const iconCenterFromEdge = metrics.iconLeading + metrics.iconSize / 2
        const iconCenterPx = this.reversed ? length - iconCenterFromEdge : iconCenterFromEdge
        const activeTrackLen = this.reversed
            ? Math.max(0, length - (handleCenterPx + handleHalf + ThumbTrackGap))
            : Math.max(0, handleCenterPx - handleHalf - ThumbTrackGap)
        const onInactiveSurface = activeTrackLen < metrics.iconLeading + metrics.iconSize * 0.5
        const occluded = Math.abs(handleCenterPx - iconCenterPx) < metrics.iconSize / 2 + handleHalf + ThumbTrackGap

        return html`
            <div
                class="inset-icon"
                part="icon"
                ?hidden=${!hasIcon}
                data-reversed=${String(this.reversed)}
                data-inactive-surface=${String(onInactiveSurface)}
                data-occluded=${String(occluded)}
                aria-hidden="true"
            >
                <slot name="icon" @slotchange=${this.handleIconSlotChange}>
                    ${this.icon ? html`<mdc-icon name=${this.icon}></mdc-icon>` : nothing}
                </slot>
            </div>
        `
    }

    private renderThumb({
        thumb,
        vf,
        value,
        ariaMin,
        ariaMax,
        label,
    }: {
        thumb: ThumbId
        vf: number
        value: number
        ariaMin: number
        ariaMax: number
        label: string
    }): TemplateResult {
        const thumbId = `thumb-${thumb}`
        const classes = {
            thumb: true,
            hovered: !this.isDisabledOrSoftDisabled && this.hoveredThumb === thumb,
            pressed: !this.isDisabledOrSoftDisabled && this.pressedThumb === thumb,
            focused: !this.disabled && this.focusedThumb === thumb,
        }

        return html`
            <div
                id=${thumbId}
                class=${classMap(classes)}
                part="thumb"
                data-thumb=${thumb}
                style=${styleMap({ '--_vf': String(vf) })}
                role="slider"
                tabindex=${this.disabled ? -1 : 0}
                aria-label=${this.getAriaLabelFor(thumb)}
                aria-valuemin=${ariaMin}
                aria-valuemax=${ariaMax}
                aria-valuenow=${value}
                aria-valuetext=${this.getAriaValueTextFor(thumb)}
                aria-orientation=${this.direction}
                aria-disabled=${this.isDisabledOrSoftDisabled ? 'true' : 'false'}
                @keydown=${this.handleThumbKeyDown(thumb)}
                @focusin=${this.handleThumbFocusIn(thumb)}
                @focusout=${this.handleThumbFocusOut(thumb)}
            >
                <div class="state-layer" aria-hidden="true"></div>
                <div class="handle-ring-anchor">
                    <mdc-focus-ring
                        part="focus-ring"
                        for=${thumbId}
                        ?inward=${this.focusRingInward}
                        .shapeInherit=${this.focusRingShapeInherit}
                        .animationDisabled=${this.focusRingAnimationDisabled}
                        .persistent=${this.focusRingPersistent}
                        ?disabled=${this.disabled || this.focusRingDisabled}
                    ></mdc-focus-ring>
                    <div class="handle" part="handle"></div>
                </div>
                ${when(
                    this.labeled,
                    () => html`
                        <div class="label" aria-hidden="true">
                            <span class="label-content" part="label">${label}</span>
                        </div>
                    `,
                )}
            </div>
        `
    }

    public override [GetFormValue]() {
        if (this.type === SliderType.Range) {
            const data = new FormData()
            data.append(this.nameStart, String(this._valueStart))
            data.append(this.nameEnd, String(this._valueEnd))
            return data
        }
        return String(this._value)
    }

    public override [GetFormState]() {
        return this[GetFormValue]()
    }

    public override formResetCallback() {
        const { safeMin, safeMax } = getSafeBounds(this.min, this.max)
        const snap = snapValue(safeMin, safeMax, this.step)

        if (this.type === SliderType.Range) {
            const attrStart = this.getAttribute('default-value-start') ?? this.getAttribute('value-start')
            const attrEnd = this.getAttribute('default-value-end') ?? this.getAttribute('value-end')
            this._valueStart = attrStart !== null ? snap(Number(attrStart)) : snap(safeMin + (safeMax - safeMin) / 3)
            this._valueEnd = attrEnd !== null ? snap(Number(attrEnd)) : snap(safeMin + (2 * (safeMax - safeMin)) / 3)
            this.normalizeRangeValues(safeMin, safeMax)
            this.requestUpdate()
            return
        }

        const attrVal = this.getAttribute('default-value') ?? this.getAttribute('value')
        this._value = attrVal !== null
            ? snap(Number(attrVal))
            : (this.type === SliderType.Centered ? snap((safeMin + safeMax) / 2) : snap(safeMin))
        this.requestUpdate()
    }

    public override formStateRestoreCallback(state: string | Array<[string, string]> | null) {
        if (Array.isArray(state)) {
            const [[, valueStart], [, valueEnd]] = state
            this.type = SliderType.Range
            this.valueStart = Number(valueStart)
            this.valueEnd = Number(valueEnd)
            return
        }
        if (state !== null) {
            this.value = Number(state)
        }
    }

    public override [CreateValidator]() {
        return new SliderValidator(() => ({
            min: this.min,
            max: this.max,
            step: this.step,
            range: this.type === SliderType.Range,
            value: this._value,
            valueStart: this._valueStart,
            valueEnd: this._valueEnd,
        }))
    }

    public override [GetValidityAnchor]() {
        return this
    }
}
