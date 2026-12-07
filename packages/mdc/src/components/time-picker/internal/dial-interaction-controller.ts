/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import type { ITimeOfDay, TimeSelection } from '../time-picker.interface'
import {
    angleForHour,
    angleForMinute,
    angleFromOffset,
    DefaultDialGeometry,
    hourFromAngle,
    isInnerRing24Hour,
    minuteFromAngle,
    withHourOfPeriod,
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
        const { hour, minute } = this.host.pendingTime
        const target = this.host.selection === 'minute'
            ? angleForMinute(minute)
            : angleForHour(hour)(this.host.is24Hour)
        if (this.runningHandAngle === null) {
            this.runningHandAngle = target
            return target
        }
        let delta = (target - this.runningHandAngle) % 360
        if (delta > 180) delta -= 360
        if (delta < -180) delta += 360
        this.runningHandAngle += delta
        return this.runningHandAngle
    }

    public resolveTrackLength(): number {
        const isInner = this.host.is24Hour
            && this.host.selection === 'hour'
            && isInnerRing24Hour(this.host.pendingTime.hour)
        return isInner ? this.geometry.innerRadius : this.geometry.outerRadius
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
        const { hour, minute } = this.host.pendingTime
        const step = event.shiftKey ? 5 : 1
        if (this.host.selection === 'minute') {
            if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
                event.preventDefault()
                this.host.onDialTimeChange({ hour, minute: (minute + step) % 60 })
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
                event.preventDefault()
                this.host.onDialTimeChange({ hour, minute: (minute - step + 60) % 60 })
            }
            return
        }
        if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
            event.preventDefault()
            this.host.onDialTimeChange({ hour: (hour + 1) % 24, minute })
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
            event.preventDefault()
            this.host.onDialTimeChange({ hour: (hour + 23) % 24, minute })
        }
    }

    private updateFromPointer(event: PointerEvent): void {
        const dial = this.host.getDialElement()
        if (!dial || this.host.isDisabledOrSoftDisabled) return
        const rect = dial.getBoundingClientRect()
        const x = event.clientX - (rect.left + rect.width / 2)
        const y = event.clientY - (rect.top + rect.height / 2)
        const angle = angleFromOffset(x)(y)
        const dist = Math.hypot(x, y)
        const current = this.host.pendingTime
        if (this.host.selection === 'minute') {
            this.host.onDialTimeChange({ hour: current.hour, minute: minuteFromAngle(angle) })
            return
        }
        if (this.host.is24Hour) {
            const isInner = dist < this.geometry.innerThreshold
            this.host.onDialTimeChange({ hour: hourFromAngle(angle)(true, isInner), minute: current.minute })
            return
        }
        const hour12 = hourFromAngle(angle)(false, false)
        const nextHour = withHourOfPeriod(current)(hour12).hour
        this.host.onDialTimeChange({ hour: nextHour, minute: current.minute })
    }
}
