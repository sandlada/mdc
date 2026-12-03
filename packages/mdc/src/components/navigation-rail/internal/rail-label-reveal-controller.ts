/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import type { NavigationRailVariant } from '../navigation-rail.interface'
import { NavigationRailTransitionDuration } from '../navigation-rail.style'

export interface IRailLabelRevealOptions {
    getVariant: () => NavigationRailVariant
    isQuick: () => boolean
    getContainer: () => HTMLElement | null
}

/**
 * Hides destination labels during docked rail width transitions and reveals
 * them once the `.container` width transition completes (or after a fallback
 * timeout when no transition runs).
 */
export class RailLabelRevealController implements ReactiveController {
    private readonly host: ReactiveControllerHost & HTMLElement
    private readonly options: IRailLabelRevealOptions
    private hasCompletedInitialUpdate: boolean = false
    private observedVariant?: NavigationRailVariant
    private labelRevealTimer: ReturnType<typeof setTimeout> | null = null
    private hasContainerTransitionEndListener: boolean = false

    constructor(host: ReactiveControllerHost & HTMLElement, options: IRailLabelRevealOptions) {
        this.host = host
        this.options = options
        host.addController(this)
    }

    public hostConnected(): void {
        void this.host.updateComplete.then(() => {
            if (!this.host.isConnected) return
            this.bindContainerTransitionEnd()
        })
    }

    public hostUpdated(): void {
        const currentVariant = this.options.getVariant()
        const variantChanged = this.observedVariant !== currentVariant
        this.observedVariant = currentVariant

        if (variantChanged && this.hasCompletedInitialUpdate && !this.options.isQuick()) {
            this.setTabLabelsHidden(true)
            this.scheduleLabelReveal()
        }

        this.hasCompletedInitialUpdate = true
    }

    public hostDisconnected(): void {
        this.options.getContainer()?.removeEventListener('transitionend', this.handleContainerTransitionEnd)
        this.hasContainerTransitionEndListener = false
        this.clearLabelRevealTimer()
        this.setTabLabelsHidden(false)
    }

    private bindContainerTransitionEnd(): void {
        const container = this.options.getContainer()
        if (!container || this.hasContainerTransitionEndListener) {
            return
        }
        container.addEventListener('transitionend', this.handleContainerTransitionEnd)
        this.hasContainerTransitionEndListener = true
    }

    private setTabLabelsHidden(hidden: boolean): void {
        if (hidden) {
            this.host.style.setProperty('--mdc-navigation-tab-enabled-label-opacity', '0')
            this.host.style.setProperty('--mdc-navigation-tab-enabled-label-visibility', 'hidden')
            return
        }
        this.host.style.removeProperty('--mdc-navigation-tab-enabled-label-opacity')
        this.host.style.removeProperty('--mdc-navigation-tab-enabled-label-visibility')
    }

    /**
     * Reveals the labels once the width transition finished. The timeout is a
     * fallback for the cases where no transition runs at all (e.g. a hidden
     * rail) and therefore no `transitionend` event is dispatched.
     */
    private scheduleLabelReveal(): void {
        this.clearLabelRevealTimer()
        this.labelRevealTimer = setTimeout(() => {
            this.labelRevealTimer = null
            this.setTabLabelsHidden(false)
        }, NavigationRailTransitionDuration + 50)
    }

    private clearLabelRevealTimer(): void {
        if (this.labelRevealTimer === null) {
            return
        }
        clearTimeout(this.labelRevealTimer)
        this.labelRevealTimer = null
    }

    private readonly handleContainerTransitionEnd = (event: TransitionEvent): void => {
        if (event.target !== this.options.getContainer()) {
            return
        }
        if (event.propertyName !== 'width') {
            return
        }
        this.clearLabelRevealTimer()
        this.setTabLabelsHidden(false)
    }
}
