/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import { stringifyTokens } from '../../utils/style'
import { MDCBackdrop } from './backdrop'
import { BackdropDefinition } from './backdrop.definition'
import { BackdropDismissReasons } from './backdrop.interface'
import { BackdropStyles } from './backdrop.style'

describe('MDCBackdrop', () => {
    describe('defaults and properties', () => {
        it('instantiates with expected default property values', () => {
            const backdrop = new MDCBackdrop()
            expect(backdrop.open).toBe(false)
            expect(backdrop.invisible).toBe(false)
            expect(backdrop.blurred).toBe(false)
            expect(backdrop.dismissible).toBe(true)
            expect(backdrop.dismissOnEscape).toBe(true)
            expect(backdrop.lockScroll).toBe(true)
            expect(backdrop.quick).toBe(false)
            expect(backdrop.topLayer).toBe(true)
            expect(MDCBackdrop.styles).toBe(BackdropStyles)
        })

        it('allows updating boolean configuration properties', () => {
            const backdrop = new MDCBackdrop()
            backdrop.invisible = true
            backdrop.blurred = true
            backdrop.dismissible = false
            backdrop.dismissOnEscape = false
            backdrop.lockScroll = false
            backdrop.quick = true
            backdrop.topLayer = false

            expect(backdrop.invisible).toBe(true)
            expect(backdrop.blurred).toBe(true)
            expect(backdrop.dismissible).toBe(false)
            expect(backdrop.dismissOnEscape).toBe(false)
            expect(backdrop.lockScroll).toBe(false)
            expect(backdrop.quick).toBe(true)
            expect(backdrop.topLayer).toBe(false)
        })

        it('exposes BackdropDismissReasons values', () => {
            expect(BackdropDismissReasons).toEqual({
                BackdropClick: 'backdrop-click',
                Escape: 'escape',
                Programmatic: 'programmatic',
            })
        })
    })

    describe('definitions & tokens', () => {
        it('defines all required MD3 scrim and motion tokens', () => {
            expect(Object.keys(BackdropDefinition)).toEqual([
                'enabled-scrim-color',
                'enabled-scrim-opacity',
                'enabled-scrim-blur',
                'enabled-container-color',
                'enabled-content-color',
                'enabled-enter-duration',
                'enabled-exit-duration',
                'enabled-enter-easing',
                'enabled-exit-easing',
                'enabled-z-index',
            ])

            expect(BackdropDefinition['enabled-scrim-opacity']).toBe('0.32')
            expect(BackdropDefinition['enabled-scrim-blur']).toBe('4px')
            expect(BackdropDefinition['enabled-container-color']).toBe('transparent')
            expect(BackdropDefinition['enabled-z-index']).toBe('1')
        })

        it('serializes --mdc-backdrop-* public tokens to --_* private CSS variables', () => {
            const tokenCss = stringifyTokens('--mdc-backdrop')(BackdropDefinition).cssText
            for (const key of Object.keys(BackdropDefinition)) {
                expect(tokenCss).toContain(`--_${key}: var(--mdc-backdrop-${key},`)
            }
        })
    })

    describe('BackdropStyles CSS regression', () => {
        const cssText = BackdropStyles.map((s) => s.cssText).join('\n')

        it('organizes styles into variable, component, and a11y layers', () => {
            expect(cssText).toContain('@layer mdc.backdrop.variable')
            expect(cssText).toContain('@layer mdc.backdrop.component')
            expect(cssText).toContain('@layer mdc.backdrop.a11y')
        })

        it('consumes private --_* variables without inline fallback arguments', () => {
            expect(cssText).not.toMatch(/var\(--_[^,)]+,/)
            expect(cssText).toContain('var(--_enabled-container-color)')
            expect(cssText).toContain('var(--_enabled-content-color)')
            expect(cssText).toContain('var(--_enabled-z-index)')
            expect(cssText).toContain('var(--_enabled-scrim-color)')
            expect(cssText).toContain('var(--_enabled-scrim-opacity)')
            expect(cssText).toContain('var(--_enabled-scrim-blur)')
        })

        it('enforces isolation: isolate and strict z-index bounds (-1, 0, 1)', () => {
            expect(cssText).toContain('isolation: isolate')
            expect(Number(BackdropDefinition['enabled-z-index'])).toBe(1)
            const zMatches = [...cssText.matchAll(/z-index:\s*(-?\d+)/g)].map((m) => Number(m[1]))
            expect(zMatches.length).toBeGreaterThan(0)
            for (const z of zMatches) {
                expect([-1, 0, 1]).toContain(z)
            }
        })

        it('preserves blurred, invisible, hidden, closing, and ::backdrop rules', () => {
            expect(cssText).toContain(':host([blurred]:not([invisible])) .scrim')
            expect(cssText).toContain('backdrop-filter: blur(var(--_enabled-scrim-blur))')
            expect(cssText).toContain(':host([invisible]) .scrim')
            expect(cssText).toContain('.overlay[hidden]')
            expect(cssText).toContain('.overlay:not(.mounted)')
            expect(cssText).toContain('.overlay.closing')
            expect(cssText).toContain('.overlay::backdrop')
        })

        it('enforces WCAG 2.2+ accessibility media queries', () => {
            expect(cssText).toContain('@media (prefers-reduced-motion: reduce)')
            expect(cssText).toContain('@media (prefers-reduced-transparency: reduce)')
            expect(cssText).toContain('@media (prefers-contrast: more)')
            expect(cssText).toContain('@media (prefers-contrast: less)')
            expect(cssText).toContain('@media (forced-colors: active)')
            expect(cssText).toMatch(/@media \(forced-colors: active\)\s*\{[\s\S]*?color:\s*CanvasText/)
            expect(cssText).toMatch(/@media \(forced-colors: active\)\s*\{[\s\S]*?background-color:\s*Canvas/)
            expect(cssText).toMatch(/@media \(forced-colors: active\)\s*\{[\s\S]*?outline:\s*2px solid Highlight/)
        })
    })
})
