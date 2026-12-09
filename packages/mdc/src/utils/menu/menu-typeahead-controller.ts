/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { findMenuTypeaheadIndex } from './internal/menu-navigation'
import { isMenuRovingFocusable } from './internal/menu-dom'
import {
    MenuTypeaheadStrategies,
    type IMenuRovingItem,
    type IMenuTypeaheadCollaborator,
} from './menu-types'

const DefaultTypeaheadResetMs = 500

export interface IMenuTypeaheadControllerOptions<TItem> {
    readonly getItems: () => readonly TItem[]
    readonly getLabel: (item: TItem) => string
    readonly isFocusable?: (item: TItem) => boolean
    readonly getDelay?: () => number
    readonly getStrategy?: () => MenuTypeaheadStrategies
    readonly getCurrentIndex?: () => number
    readonly onMatch?: (item: TItem, index: number) => void
}

/**
 * Coordinates printable-key typeahead buffering with configurable reset delay,
 * `.unref?.()` timer hygiene, single-character fallback when a multi-character
 * buffer yields no match, and `'from-start'` / `'from-current'` search strategies.
 */
export class MenuTypeaheadController<TItem = IMenuRovingItem>
implements ReactiveController, IMenuTypeaheadCollaborator<TItem> {
    private readonly options: IMenuTypeaheadControllerOptions<TItem>

    private typeaheadBuffer = ''
    private typeaheadTimer: ReturnType<typeof setTimeout> | null = null

    public constructor(
        host: ReactiveControllerHost | null,
        options: IMenuTypeaheadControllerOptions<TItem>,
    ) {
        this.options = options
        host?.addController(this)
    }

    public get buffer(): string {
        return this.typeaheadBuffer
    }

    public hostDisconnected(): void {
        this.reset()
    }

    public handleCharacter(char: string): TItem | undefined {
        const normalizedChar = char.toLowerCase()
        if (normalizedChar.trim().length === 0 && this.typeaheadBuffer.length === 0) {
            return undefined
        }

        const items = this.options.getItems()
        const isFocusable = this.options.isFocusable ?? ((item: TItem) => isMenuRovingFocusable(item as IMenuRovingItem))
        const strategy = this.options.getStrategy?.() ?? MenuTypeaheadStrategies.FromStart
        const currentIndex = this.options.getCurrentIndex?.() ?? -1

        const nextBuffer = `${this.typeaheadBuffer}${normalizedChar}`
        let resolvedBuffer = nextBuffer
        let matchIndex = findMenuTypeaheadIndex(nextBuffer, {
            strategy,
            currentIndex,
            isFocusable,
            getLabel: this.options.getLabel,
        })(items)

        if (matchIndex === -1 && nextBuffer.length > 1) {
            resolvedBuffer = normalizedChar
            matchIndex = findMenuTypeaheadIndex(resolvedBuffer, {
                strategy,
                currentIndex,
                isFocusable,
                getLabel: this.options.getLabel,
            })(items)
        }

        this.typeaheadBuffer = resolvedBuffer
        this.scheduleReset()

        if (matchIndex === -1) {
            return undefined
        }
        const matched = items[matchIndex]
        this.options.onMatch?.(matched, matchIndex)
        return matched
    }

    public reset(): void {
        this.typeaheadBuffer = ''
        this.clearTimer()
    }

    private scheduleReset(): void {
        const delay = this.options.getDelay?.() ?? DefaultTypeaheadResetMs
        if (!Number.isFinite(delay) || delay < 0) {
            throw new Error(`[MenuTypeaheadController] Typeahead delay must be a non-negative finite number, received ${delay}.`)
        }
        this.clearTimer()
        if (typeof setTimeout === 'function') {
            const timer = setTimeout(() => {
                this.typeaheadBuffer = ''
                this.typeaheadTimer = null
            }, delay)
            const withUnref = timer as unknown as { unref?: () => void }
            if (typeof withUnref.unref === 'function') {
                withUnref.unref()
            }
            this.typeaheadTimer = timer
        }
    }

    private clearTimer(): void {
        if (this.typeaheadTimer !== null) {
            clearTimeout(this.typeaheadTimer)
            this.typeaheadTimer = null
        }
    }
}
