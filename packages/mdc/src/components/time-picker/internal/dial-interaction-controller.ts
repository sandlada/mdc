/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import type { ITimeOfDay, TimeSelection } from '../time-picker.interface'
import {
    resolveDialPointerTime,
    resolveDialTrackLength,
    resolveShortestHandAngle,
    resolveTargetHandAngle,
    stepDialTime,
} from './time-picker-logic'
import {
    DefaultDialGeometry,
    type IDialGeometry,
} from './time-utils'

export interface IDialInteractionHost extends ReactiveControllerHost {
    readonly is24Hour: boolean
    readonly selection: TimeSelection
    readonly autoSwitchToMinute: boolean
    readonly isDisabledOrSoftDisabled: boolean
    readonly pendingTime: ITimeOfDay
    getDialElement(): HTMLElement | null
    onDialTimeChange(time: ITimeOfDay): void
    onDialAutoAdvance(): void
}

/**
 * Manages clock-dial pointer dragging, shortest-arc hand rotation,
 * auto-advance from hour to minute, and keyboard arrow stepping.
 */
export class DialInteractionController implements ReactiveController {
    public dragging = false
    public readonly geometry: IDialGeometry = DefaultDialGeometry
    private readonly host: IDialInteractionHost
    private runningHandAngle: number | null = null

    public constructor(host: IDialInteractionHost) {
        this.host = host
        host.addController(this)
    }

    public hostConnected(): void {
        // Lifecycle hook required by ReactiveController
    }

    public resolveHandAngle(): number {
        const target = resolveTargetHandAngle({
            time: this.host.pendingTime,
            selection: this.host.selection,
            is24Hour: this.host.is24Hour,
        })
        const next = resolveShortestHandAngle(this.runningHandAngle, target)
        this.runningHandAngle = next
        return next
    }

    public resolveTrackLength(): number {
        return resolveDialTrackLength({
            geometry: this.geometry,
            is24Hour: this.host.is24Hour,
            selection: this.host.selection,
            hour: this.host.pendingTime.hour,
        })
    }

    public handlePointerDown(event: PointerEvent): void {
        if (this.host.isDisabledOrSoftDisabled) return
        // Ignore direct clicks on dial-label buttons; button @click handles exact selection.
        if ((event.target as HTMLElement | null)?.closest('.dial-label')) return
        this.dragging = true
        this.host.getDialElement()?.setPointerCapture?.(event.pointerId)
        this.updateFromPointer(event)
        this.host.requestUpdate()
    }

    public handlePointerMove(event: PointerEvent): void {
        if (!this.dragging) return
        this.updateFromPointer(event)
    }

    public handlePointerUp(): void {
        if (!this.dragging) return
        this.dragging = false
        if (this.host.selection === 'hour' && this.host.autoSwitchToMinute) {
            this.host.onDialAutoAdvance()
        }
        this.host.requestUpdate()
    }

    public handleKeydown(event: KeyboardEvent): void {
        if (this.host.isDisabledOrSoftDisabled) return
        const next = stepDialTime({
            currentTime: this.host.pendingTime,
            selection: this.host.selection,
            key: event.key,
            shiftKey: event.shiftKey,
        })
        if (!next) return
        event.preventDefault()
        this.host.onDialTimeChange(next)
    }

    private updateFromPointer(event: PointerEvent): void {
        const dial = this.host.getDialElement()
        if (!dial || this.host.isDisabledOrSoftDisabled) return
        const rect = dial.getBoundingClientRect()
        const offsetX = event.clientX - (rect.left + rect.width / 2)
        const offsetY = event.clientY - (rect.top + rect.height / 2)
        const next = resolveDialPointerTime({
            offsetX,
            offsetY,
            geometry: this.geometry,
            is24Hour: this.host.is24Hour,
            selection: this.host.selection,
            currentTime: this.host.pendingTime,
        })
        this.host.onDialTimeChange(next)
    }
}
