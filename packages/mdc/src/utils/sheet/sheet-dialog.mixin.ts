/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html, type LitElement, type TemplateResult } from 'lit'
import { property } from 'lit/decorators.js'
import { defineMixin, type MixinBase, type MixinReturn } from '../compose-mixin'
import { SheetBooleanAttributeConverter } from './sheet-converters'

export type SheetDialogCancelReason = 'escape' | 'scrim'

export type SheetDialogCloseReason =
    | 'programmatic'
    | 'light-dismiss'
    | 'drag'
    | 'close-button'
    | 'back-button'
    | SheetDialogCancelReason

/**
 * Optional host contract read by {@link mixinSheetDialog}.
 */
export interface ISheetDialogHost extends LitElement {
    variant?: string
    hide?: () => Promise<void>
}

/**
 * Contract exposed by {@link mixinSheetDialog}.
 */
export interface ISheetDialogMixin {
    open: boolean
    quick: boolean
    cancelable: boolean
    noFocusTrap: boolean
    returnValue: string
    draggable: boolean
}

/**
 * Type shape for {@link mixinSheetDialog} including `protected` lifecycle,
 * focus-trap, and dismissal helpers available to subclasses.
 */
export declare abstract class SheetDialogMixinMembers implements ISheetDialogMixin {
    public open: boolean
    public quick: boolean
    public cancelable: boolean
    public noFocusTrap: boolean
    public returnValue: string
    public draggable: boolean
    protected lastCloseReason: SheetDialogCloseReason
    protected previouslyFocused: Element | null
    protected cancelAnimations?: AbortController
    protected session: number
    protected getCancelEventName(): string
    protected closeDialog(): void
    protected focusFirstInside(fallback?: HTMLElement | null): void
    protected restoreFocus(): void
    protected getFocusableElements(): HTMLElement[]
    protected renderFocusTrap(position: 'first' | 'last'): TemplateResult
    protected handleNativeCancel(event: Event): void
    protected handleHostClick(event: MouseEvent): void
    protected handleFirstFocusTrapFocus(): void
    protected handleLastFocusTrapFocus(): void
}

/**
 * Shared dialog lifecycle, focus-trap, and dismissal mixin for sheet
 * components (`mdc-bottom-sheet`, `mdc-side-sheet`).
 */
export const mixinSheetDialog = defineMixin<ISheetDialogHost, SheetDialogMixinMembers>(
    'mdc:sheet-dialog',
    <T extends MixinBase<ISheetDialogHost>>(base: T) => {
        abstract class SheetDialogMixin extends base implements ISheetDialogMixin {
            @property({ type: Boolean, reflect: true })
            public open: boolean = false

            @property({ type: Boolean })
            public quick: boolean = false

            @property({
                attribute: 'cancelable',
                converter: SheetBooleanAttributeConverter,
            })
            public cancelable: boolean = true

            @property({ type: Boolean, attribute: 'no-focus-trap' })
            public noFocusTrap: boolean = false

            @property({ type: String, attribute: 'return-value' })
            public returnValue: string = ''

            @property({
                attribute: 'draggable',
                converter: SheetBooleanAttributeConverter,
            })
            public override draggable: boolean = true

            protected lastCloseReason: SheetDialogCloseReason = 'programmatic'
            protected previouslyFocused: Element | null = null
            protected cancelAnimations?: AbortController
            protected session = 0

            public override disconnectedCallback(): void {
                super.disconnectedCallback()
                this.cancelAnimations?.abort()
            }

            /**
             * Event name dispatched when a modal sheet is dismissed via Esc or scrim.
             * Subclasses override this to provide their component-specific event name.
             */
            protected getCancelEventName(): string {
                return ''
            }

            /**
             * Close the native `<dialog>` element, removing it from the top layer.
             * Safe to call multiple times — no-ops if the dialog is already closed.
             */
            protected closeDialog(): void {
                const dialog = this.renderRoot?.querySelector<HTMLDialogElement>('dialog')
                if (!dialog?.open) return
                dialog.close(this.returnValue)
            }

            /**
             * Focus the first focusable element inside `.container`, or `fallback` if none.
             */
            protected focusFirstInside(fallback?: HTMLElement | null): void {
                const focusable = this.getFocusableElements()
                const target = focusable[0] ?? fallback
                target?.focus({ preventScroll: true })
            }

            /**
             * Restore focus to the element that was active before the sheet opened.
             */
            protected restoreFocus(): void {
                const previous = this.previouslyFocused
                if (previous && 'focus' in previous && previous instanceof HTMLElement) {
                    previous.focus()
                }
                this.previouslyFocused = null
            }

            /**
             * Collect keyboard-focusable descendants inside `.container`, excluding
             * disabled, inert, hidden, `aria-hidden="true"`, `.focus-trap`,
             * `.drag-handle`, and `display: none` / `visibility: hidden` elements.
             */
            protected getFocusableElements(): HTMLElement[] {
                const container = this.renderRoot?.querySelector<HTMLElement>('.container')
                if (!container) return []
                const candidates = container.querySelectorAll<HTMLElement>(
                    'a[href], button, textarea, input, select, [tabindex]:not([tabindex="-1"])',
                )
                return Array.from(candidates).filter((el) => {
                    if (
                        el.hasAttribute('disabled')
                        || el.inert
                        || el.closest('[inert], [hidden]') !== null
                        || el.getAttribute('aria-hidden') === 'true'
                        || el.classList.contains('focus-trap')
                        || el.classList.contains('drag-handle')
                    ) {
                        return false
                    }
                    const style = typeof getComputedStyle === 'function' ? getComputedStyle(el) : null
                    if (style && (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse')) {
                        return false
                    }
                    return true
                })
            }

            protected renderFocusTrap(position: 'first' | 'last'): TemplateResult {
                return html`
                    <div class="focus-trap focus-trap-${position}"
                        tabindex="0"
                        @focus=${position === 'first'
                            ? this.handleFirstFocusTrapFocus
                            : this.handleLastFocusTrapFocus}>
                    </div>
                `
            }

            protected handleNativeCancel(event: Event): void {
                event.preventDefault()
                if (!this.isModalDialog() || !this.cancelable || !this.open) return
                this.dismissFromUser('escape')
            }

            protected handleHostClick(event: MouseEvent): void {
                if (!this.isModalDialog() || !this.cancelable || !this.open) return
                const path = event.composedPath()
                if (path.some((node) => (node as Element).classList?.contains?.('scrim'))) {
                    this.dismissFromUser('scrim')
                }
            }

            protected handleFirstFocusTrapFocus(): void {
                const focusable = this.getFocusableElements()
                if (focusable.length > 0) {
                    focusable[focusable.length - 1].focus({ preventScroll: true })
                }
            }

            protected handleLastFocusTrapFocus(): void {
                const focusable = this.getFocusableElements()
                if (focusable.length > 0) {
                    focusable[0].focus({ preventScroll: true })
                }
            }

            private isModalDialog(): boolean {
                return this.variant === 'modal'
            }

            private dismissFromUser(reason: SheetDialogCancelReason): void {
                this.lastCloseReason = reason
                const eventName = this.getCancelEventName()
                if (eventName) {
                    this.dispatchEvent(new CustomEvent(eventName, {
                        bubbles: true,
                        composed: true,
                        detail: { reason },
                    }))
                }
                void this.hide?.()
            }
        }

        return SheetDialogMixin as unknown as MixinReturn<T, SheetDialogMixinMembers>
    },
)
