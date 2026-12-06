/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from 'vitest'
import { isServer, type TemplateResult } from 'lit'
import { MDCStep } from './step'
import { MDCStepper } from './stepper'
import { StepperStyles } from './stepper.style'
import { canActivateStep } from './internal/stepper-utils'

describe('stepper utilities', () => {
    const Steps = [
        { completed: true, optional: false, disabled: false },
        { completed: false, optional: false, disabled: false },
        { completed: false, optional: true, disabled: false },
    ]

    it('allows every step in non-linear mode except disabled or out-of-range steps', () => {
        expect(canActivateStep({
            linear: false,
            activeStepIndex: 0,
            steps: Steps,
        })(2)).toBe(true)
        expect(canActivateStep({
            linear: false,
            activeStepIndex: 0,
            steps: [{ completed: false, optional: false, disabled: true }],
        })(0)).toBe(false)
        expect(canActivateStep({
            linear: false,
            activeStepIndex: 0,
            steps: Steps,
        })(-1)).toBe(false)
        expect(canActivateStep({
            linear: false,
            activeStepIndex: 0,
            steps: Steps,
        })(99)).toBe(false)
    })

    it('allows backwards and adjacent completed paths in linear mode', () => {
        const can = canActivateStep({
            linear: true,
            activeStepIndex: 1,
            steps: Steps,
        })
        expect(can(0)).toBe(true)
        expect(can(1)).toBe(true)
        expect(can(2)).toBe(false)
    })

    it('blocks skipping an incomplete required step in linear mode', () => {
        expect(canActivateStep({
            linear: true,
            activeStepIndex: 0,
            steps: Steps,
        })(2)).toBe(false)
    })

    it('allows optional steps to be skipped in linear mode', () => {
        const optionalSteps = [
            { completed: true, optional: false, disabled: false },
            { completed: false, optional: true, disabled: false },
            { completed: false, optional: false, disabled: false },
        ]
        expect(canActivateStep({
            linear: true,
            activeStepIndex: 0,
            steps: optionalSteps,
        })(2)).toBe(true)
    })

    it('includes WCAG 2.2+ media queries without private var() fallbacks', () => {
        const cssText = StepperStyles.map((s) => s.cssText).join('\n')
        expect(cssText).toContain('forced-colors: active')
        expect(cssText).toContain('prefers-contrast: more')
        expect(cssText).toContain('prefers-contrast: less')
        expect(cssText).toContain('prefers-reduced-motion: reduce')
        expect(cssText).toContain('prefers-reduced-transparency: reduce')
        expect(cssText).not.toMatch(/var\(--_[^),]+,/)
    })

    it('runs willUpdate and render safely under isServer without querySelectorAll', () => {
        expect(isServer).toBe(true)

        const stepper = new MDCStepper()
        stepper.activeStepIndex = 2
        const step = new MDCStep()
        step.label = 'Account'

        for (const el of [stepper, step]) {
            const internal = el as unknown as {
                willUpdate(changed: Map<PropertyKey, unknown>): void
                render(): TemplateResult
            }
            internal.willUpdate(new Map([['activeStepIndex', 0]]))
            const result = internal.render()
            expect(result).toBeDefined()
        }
        expect(stepper.activeStepIndex).toBe(2)
    })
})
