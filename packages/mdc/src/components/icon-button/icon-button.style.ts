/**
 * @license
 * Copyright 2025 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { css, unsafeCSS } from 'lit'
import { DisabledCursorStyles } from '../../utils/behaviors'
import { FilledIconButtonDefinition, FilledTonalIconButtonDefinition, OutlinedIconButtonDefinition, StandardIconButtonDefinition } from './icon-button.definition'
import type { IconDefinition } from '../icon/icon.definition'
import type { RippleDefinition } from '../ripple/ripple.definition'
import type { FocusRingDefinition } from '../focus-ring/focus-ring.definition'
import { DensityStyles, denseBlockSize, overrideTokens, stringifyTokens } from '../../utils/style'

const FilledString = stringifyTokens('--mdc-icon-button')(FilledIconButtonDefinition)
const FilledTonalString = stringifyTokens('--mdc-icon-button')(FilledTonalIconButtonDefinition)
const OutlinedString = stringifyTokens('--mdc-icon-button')(OutlinedIconButtonDefinition)
const StandardString = stringifyTokens('--mdc-icon-button')(StandardIconButtonDefinition)

type TShapeState = 'container-shape-round' | 'container-shape-square' | 'container-shape-round-selected' | 'container-shape-square-selected' | 'container-shape-pressed-morph'
type TSize = 'extra-small' | 'small' | 'medium' | 'large' | 'extra-large'
const Sizes: Array<TSize> = ['extra-small', 'small', 'medium', 'large', 'extra-large']
type TWidth = 'narrow' | 'default' | 'wide'
const Widths: Array<TWidth> = ['narrow', 'default', 'wide']

const getContainerShapes = () => {
    const shape = (s: TSize, ss: TShapeState) => {
        const denseHeight = denseBlockSize(`var(--_${s}-container-height)`, '20px').cssText
        return unsafeCSS(`
        border-end-start-radius: min(var(--_${s}-${ss}-end-start), calc(${denseHeight} / 2));
        border-end-end-radius: min(var(--_${s}-${ss}-end-end), calc(${denseHeight} / 2));
        border-start-end-radius: min(var(--_${s}-${ss}-start-end), calc(${denseHeight} / 2));
        border-start-start-radius: min(var(--_${s}-${ss}-start-start), calc(${denseHeight} / 2));
    `)
    }
    const sizedShape = (ss: TShapeState) => css`
        &.extra-small {${shape('extra-small', ss)};}
        &.small {${shape('small', ss)};}
        &.medium {${shape('medium', ss)};}
        &.large {${shape('large', ss)};}
        &.extra-large {${shape('extra-large', ss)};}
    `
    return css`
        .container.round {${sizedShape('container-shape-round')};}
        .container.square {${sizedShape('container-shape-square')};}
        .container.togglable.selected {
            &.round {${sizedShape('container-shape-round-selected')};}
            &.square {${sizedShape('container-shape-square-selected')};}
        }
        .container:not(.disable-morph, .togglable):is(.round, .square):active {${sizedShape('container-shape-pressed-morph')};}
        .container:not(.disable-morph).togglable:has(input:active) {${sizedShape('container-shape-pressed-morph')};}
    `
}
const getRippleStyle = () => {
    const getStyles = (togglable: boolean, selected: boolean) => overrideTokens<typeof RippleDefinition>('--mdc-ripple')({
        "enabled-hovered-color": togglable ? `var(--_hovered-state-layer-color-toggle-${selected ? 'selected' : 'unselected'})` : `var(--_hovered-state-layer-color)`,
        "enabled-focused-color": togglable ? `var(--_focused-state-layer-color-toggle-${selected ? 'selected' : 'unselected'})` : `var(--_focused-state-layer-color)`,
        "enabled-pressed-color": togglable ? `var(--_pressed-state-layer-color-toggle-${selected ? 'selected' : 'unselected'})` : `var(--_pressed-state-layer-color)`,
        "enabled-hovered-opacity": `var(--_hovered-state-layer-opacity)`,
        "enabled-focused-opacity": `var(--_focused-state-layer-opacity)`,
        "enabled-pressed-opacity": `var(--_pressed-state-layer-opacity)`,
    })()
    return css`
        mdc-ripple { ${getStyles(false, false)}; }
        .togglable.selected mdc-ripple { ${getStyles(true, true)}; }
        .togglable.unselected mdc-ripple { ${getStyles(true, false)}; }
    `
}
const getFocusRingStyles = () => {
    const getShape = (
        size: TSize,
        mode: TShapeState
    ) => {
        const denseHeight = denseBlockSize(`var(--_${size}-container-height)`, '20px').cssText
        return overrideTokens<typeof FocusRingDefinition>('--mdc-focus-ring')({
            'shape-start-start': `min(var(--_${size}-${mode}-start-start), calc(${denseHeight} / 2))`,
            'shape-start-end': `min(var(--_${size}-${mode}-start-end), calc(${denseHeight} / 2))`,
            'shape-end-end': `min(var(--_${size}-${mode}-end-end), calc(${denseHeight} / 2))`,
            'shape-end-start': `min(var(--_${size}-${mode}-end-start), calc(${denseHeight} / 2))`,
        })()
    }
    const getSizedShape = (mode: TShapeState) => unsafeCSS(`
        &.extra-small mdc-focus-ring {${getShape('extra-small', mode)};}
        &.small mdc-focus-ring {${getShape('small', mode)};}
        &.medium mdc-focus-ring {${getShape('medium', mode)};}
        &.large mdc-focus-ring {${getShape('large', mode)};}
        &.extra-large mdc-focus-ring {${getShape('extra-large', mode)};}
    `)
    return css`
        .container.round {${getSizedShape('container-shape-round')};}
        .container.square {${getSizedShape('container-shape-square')};}
        .container.togglable.selected.round {${getSizedShape('container-shape-round-selected')};}
        .container.togglable.selected.square {${getSizedShape('container-shape-square-selected')};}
        .container:not(.disable-morph, .togglable):is(.round, .square):active,
        .container:not(.disable-morph).togglable:has(input:active) {${getSizedShape('container-shape-pressed-morph')};}
    `
}

const getContainerSize = () => {
    const getHeightStyle = () => {
        const heightField = (size: TSize) => unsafeCSS(`height: ${denseBlockSize(`var(--_${size}-container-height)`, '20px').cssText}`)
        return css`
            .container {
                &.extra-small {${heightField('extra-small')};}
                &.small {${heightField('small')};}
                &.medium {${heightField('medium')};}
                &.large {${heightField('large')};}
                &.extra-large {${heightField('extra-large')};}
            }
        `
    }

    const getPaddingStyle = () => {
        const paddingField = (size: TSize, width: TWidth) => unsafeCSS(`padding-inline-start: var(--_${size}-${width}-leading-space);padding-inline-end: var(--_${size}-${width}-trailing-space)`)
        const sizedPadding = (width: TWidth) => unsafeCSS(`
            .container.${width} {
                &.extra-small {${paddingField('extra-small', width)};}
                &.small {${paddingField('small', width)};}
                &.medium {${paddingField('medium', width)};}
                &.large {${paddingField('large', width)};}
                &.extra-large {${paddingField('extra-large', width)};}
            }
        `)
        return css`${sizedPadding('narrow')}${sizedPadding('default')}${sizedPadding('wide')}`
    }

    const getWidth = () => {
        const widthField = (size: TSize, width: TWidth) => unsafeCSS(`min-width: calc(var(--_${size}-${width}-leading-space) + var(--_${size}-${width}-trailing-space) + var(--_${size}-icon-size))`)
        const sizedWidth = (width: TWidth) => unsafeCSS(`
            .container.${width} {
                &.extra-small {${widthField('extra-small', width)};}
                &.small {${widthField('small', width)};}
                &.medium {${widthField('medium', width)};}
                &.large {${widthField('large', width)};}
                &.extra-large {${widthField('extra-large', width)};}
            }
        `)

        return css`${sizedWidth('narrow')}${sizedWidth('default')}${sizedWidth('wide')}`
    }

    return css`${getHeightStyle()}${getPaddingStyle()}${getWidth()}`
}

const ContainerColor = css`
    .container:is(.filled, .filled-tonal):not(.disabled, .soft-disabled) .background {
        background: var(--_enabled-container-color);
    }
    .container:is(.filled, .filled-tonal):not(.disabled, .soft-disabled).togglable.unselected .background {
        background: var(--_enabled-container-color-toggle-unselected);
    }
    .container:is(.filled, .filled-tonal):not(.disabled, .soft-disabled).togglable.selected .background {
        background: var(--_enabled-container-color-toggle-selected);
    }
    .container:is(.filled, .filled-tonal):is(.disabled, .soft-disabled) .background {
        background: var(--_disabled-container-color);
        opacity: var(--_disabled-container-opacity);
    }

    .container.outlined:not(.disabled, .soft-disabled) .background {
        background: var(--_enabled-container-color);
    }
    .container.outlined.togglable.unselected .background {
        background: var(--_enabled-container-color-toggle-unselected);
    }
    .container.outlined.togglable.selected .background {
        background: var(--_enabled-container-color-toggle-selected);
    }
    .container.outlined:not(.togglable):is(.disabled, .soft-disabled) .background {
        background: var(--_disabled-container-color);
    }
    .container.outlined.togglable:is(.disabled, .soft-disabled) {
        &.unselected .background {
            background: var(--_disabled-container-color-toggle-unselected);
        }
        &.selected .background {
            background: var(--_disabled-container-color-toggle-selected);
        }
    }
`
const OutlineStyle = css`
    .outline {
        all: unset;
        border-radius: inherit;
        position: absolute;
        inset: 0;
        height: 100%;
        width: 100%;
        z-index: -1;
        box-sizing: border-box;
        border-style: solid;
        background: transparent;
    }
    .container:not(.outlined) .outline {
        display: none;
    }

    .container.outlined.extra-small .outline {
        border-width: var(--_extra-small-outline-width);
    }
    .container.outlined.small .outline {
        border-width: var(--_small-outline-width);
    }
    .container.outlined.medium .outline {
        border-width: var(--_medium-outline-width);
    }
    .container.outlined.large .outline {
        border-width: var(--_large-outline-width);
    }
    .container.outlined.extra-large .outline {
        border-width: var(--_extra-large-outline-width);
    }

    .container.outlined:not(.disabled, .soft-disabled) .outline {
        border-color: var(--_enabled-outline-color);
    }
    .container.outlined:not(.disabled, .soft-disabled).togglable.unselected .outline {
        border-color: var(--_enabled-outline-color-toggle-unselected);
    }
    .container.outlined:not(.disabled, .soft-disabled).togglable.selected .outline {
        border-color: var(--_enabled-outline-color-toggle-selected);
    }

    .container.outlined:is(.disabled, .soft-disabled) .outline {
        outline-color: var(--_disabled-outline-color);
    }
    .container.outlined:is(.disabled, .soft-disabled).togglable.unselected .outline {
        outline-color: var(--_disabled-outline-color-toggle-unselected);
    }
    .container.outlined:is(.disabled, .soft-disabled).togglable.selected .outline {
        outline-color: var(--_disabled-outline-color-toggle-selected);
    }
`

const ButtonSharedStyle = css`
    :host {
        display: inline-flex;
        vertical-align: top;
        border: none;
        outline: none;
        justify-content: center;
        user-select: none;
        -webkit-tap-highlight-color: transparent;
    }

    :host(:is([disabled], [soft-disabled])),
    :host(:is([disabled], [soft-disabled])) button,
    :host(:is([disabled], [soft-disabled])) input,
    .container:is(.disabled, .soft-disabled),
    .container:is(.disabled, .soft-disabled) button,
    .container:is(.disabled, .soft-disabled) input {
        cursor: default;
    }

    .container.disabled,
    .container.disabled button,
    .container.disabled input {
        pointer-events: none;
    }

    :host([disabled-cursor]) button,
    :host([disabled-cursor]) input,
    :host([disabled-cursor]) .container {
        cursor: not-allowed;
    }

    ::slotted(*) {
        font-weight: inherit;
        fill: currentColor;
        user-select: none;
    }

    input {
        all: unset;
        appearance: none;
        position: absolute;
        inset: 0;
        height: 100%;
        width: 100%;
        margin: 0;
        opacity: 0;
        outline: none;
        border: none;
        z-index: 1;
        cursor: inherit;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
    }

    .container {
        padding: 0;
        margin: 0;
        cursor: pointer;
        position: relative;
        display: grid;
        place-content: center;
        flex-grow: var(--_mdc-swipe-action-grow, 0);
        flex-shrink: 0;
        border: none;
        text-decoration: none;
        user-select: none;
        outline: none;
        appearance: none;
        background: transparent;
        user-select: none;
        z-index: 0;
    }

    .background {
        user-select: none;
        border-radius: inherit;
        height: 100%;
        width: 100%;
        z-index: -1;
        position: absolute;
        inset: 0px;
    }

    .container,
    mdc-focus-ring {
        /* Add border-radius so the focus ring morphs alongside the
           container; preserve opacity so the closing transition still runs. */
        transition-property: border-radius, opacity;
        transition-duration: 350ms;
        transition-timing-function: cubic-bezier(0.42, 1.67, 0.21, 0.9);
    }

    .touch-target {
        position: absolute;
        top: 50%;
        left: 50%;
        height: max(48px, 100%);
        width: max(48px, 100%);
        transform: translate(-50%, -50%);
        z-index: 0;
    }
`

const IconColorStyle = css`
    .container:not(.disabled, .soft-disabled) {
        color: var(--_enabled-icon-color);
    }
    .container:not(.disabled, .soft-disabled).togglable.unselected {
        color: var(--_enabled-icon-color-toggle-unselected);
    }
    .container:not(.disabled, .soft-disabled).togglable.selected {
        color: var(--_enabled-icon-color-toggle-selected);
    }

    .container:not(.disabled, .soft-disabled):hover {
        color: var(--_hovered-icon-color);
    }
    .container:not(.disabled, .soft-disabled).togglable.unselected:hover {
        color: var(--_hovered-icon-color-toggle-unselected);
    }
    .container:not(.disabled, .soft-disabled).togglable.selected:hover {
        color: var(--_hovered-icon-color-toggle-selected);
    }

    .container:not(.disabled, .soft-disabled):focus-within {
        color: var(--_focused-icon-color);
    }
    .container:not(.disabled, .soft-disabled).togglable.unselected:focus-within {
        color: var(--_focused-icon-color-toggle-unselected);
    }
    .container:not(.disabled, .soft-disabled).togglable.selected:focus-within {
        color: var(--_focused-icon-color-toggle-selected);
    }

    .container:not(.disabled, .soft-disabled):active {
        color: var(--_pressed-icon-color);
    }
    .container:not(.disabled, .soft-disabled).togglable.unselected:active {
        color: var(--_pressed-icon-color-toggle-unselected);
    }
    .container:not(.disabled, .soft-disabled).togglable.selected:active {
        color: var(--_pressed-icon-color-toggle-selected);
    }

    .container:is(.disabled, .soft-disabled) {
        color: var(--_disabled-icon-color);
        opacity: var(--_disabled-icon-opacity);
    }
`

const IconSizeStyle = css`
    .container.extra-small ::slotted(*) {
        font-size: var(--_extra-small-icon-size);
        height: var(--_extra-small-icon-size);
        width: var(--_extra-small-icon-size);
    }
    .container.small ::slotted(*) {
        font-size: var(--_small-icon-size);
        height: var(--_small-icon-size);
        width: var(--_small-icon-size);
    }
    .container.medium ::slotted(*) {
        font-size: var(--_medium-icon-size);
        height: var(--_medium-icon-size);
        width: var(--_medium-icon-size);
    }
    .container.large ::slotted(*) {
        font-size: var(--_large-icon-size);
        height: var(--_large-icon-size);
        width: var(--_large-icon-size);
    }
    .container.extra-large ::slotted(*) {
        font-size: var(--_extra-large-icon-size);
        height: var(--_extra-large-icon-size);
        width: var(--_extra-large-icon-size);
    }

    .container.extra-small .icon {${overrideTokens<typeof IconDefinition>('--mdc-icon')({ 'enabled-size': 'var(--_extra-small-icon-size)' })()};}
    .container.small .icon {${overrideTokens<typeof IconDefinition>('--mdc-icon')({ 'enabled-size': 'var(--_small-icon-size)' })()};}
    .container.medium .icon {${overrideTokens<typeof IconDefinition>('--mdc-icon')({ 'enabled-size': 'var(--_medium-icon-size)' })()};}
    .container.large .icon {${overrideTokens<typeof IconDefinition>('--mdc-icon')({ 'enabled-size': 'var(--_large-icon-size)' })()};}
    .container.extra-large .icon {${overrideTokens<typeof IconDefinition>('--mdc-icon')({ 'enabled-size': 'var(--_extra-large-icon-size)' })()};}
`

const IconSlotStyle = css`
    .icon {
        grid-row: 1/2;
        grid-column: 1/2;
    }

    /* Dynamic swipe-action pill fade driven by enclosing mdc-list-item during reveal. */
    ::slotted(*) {
        opacity: var(--_mdc-swipe-action-icon-opacity, 1);
        transition: opacity var(--_mdc-swipe-action-icon-transition, 0ms) linear;
    }

    /* For Checkable IconButton */
    .icon:is(.active-icon, .inactive-icon, .default-icon) {
        display: none;
    }

    .container.togglable.selected.has-active-icon .icon.active-icon {
        display: flex;
    }
    .container.togglable.selected:not(.has-active-icon) .icon.default-icon {
        display: flex;
    }

    .container.togglable.unselected.has-inactive-icon .icon.inactive-icon {
        display: flex;
    }
    .container.togglable.unselected:not(.has-inactive-icon) .icon.default-icon {
        display: flex;
    }
`

const Variant = css`
    :host:has(.container.filled) {${FilledString};}
    :host:has(.container.filled-tonal) {${FilledTonalString};}
    :host:has(.container.outlined) {${OutlinedString};}
    :host:has(.container.standard) {${StandardString};}
`

const A11y = css`
    @media (forced-colors: active) {
        .container {
            border: 1px solid ButtonText;
            background: ButtonFace;
            color: ButtonText;
        }

        :host(:is([disabled], [soft-disabled])) {
            opacity: 1;
        }

        :host(:is([disabled], [soft-disabled])) .container {
            border-color: GrayText;
            color: GrayText;
        }

        .container .icon,
        ::slotted(*) {
            color: ButtonText;
        }

        :host(:is([disabled], [soft-disabled])) .container .icon,
        :host(:is([disabled], [soft-disabled])) ::slotted(*) {
            color: GrayText;
        }

        mdc-ripple {
            display: none;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .container,
        .container *,
        ::slotted(*) {
            transition: none;
            animation: none;
        }
    }

    @media (prefers-contrast: more) {
        .container {
            outline: 2px solid CanvasText;
        }
        .container .icon,
        ::slotted(*) {
            color: CanvasText;
        }
    }

    @media (prefers-contrast: less) {
        .container {
            outline: 1px solid GrayText;
        }
    }
`

export const IconButtonStyles = [
    DensityStyles,
    getContainerShapes(),
    getRippleStyle(),
    getFocusRingStyles(),
    getContainerSize(),
    ContainerColor,
    OutlineStyle,
    ButtonSharedStyle,
    IconColorStyle,
    IconSizeStyle,
    IconSlotStyle,
    Variant,
    A11y,
    DisabledCursorStyles,
]
