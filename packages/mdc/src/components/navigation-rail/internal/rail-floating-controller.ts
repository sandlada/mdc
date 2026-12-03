/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'

export interface IRailFloatingOptions {
    getIsConnectedPromise: () => Promise<void>
    isFloating: () => boolean
    isOpen: () => boolean
    isQuick: () => boolean
    isNoFocusTrap: () => boolean
    getReturnValue: () => string
    getDialog: () => HTMLDialogElement | null
    getContainer: () => HTMLElement | null
    getScroller: () => HTMLElement | null
    setOpenWithoutSync: (open: boolean) => void
    setReturnValue: (returnValue: string) => void
    expand: () => Promise<void>
    collapse: (returnValue?: string) => Promise<void>
}

/**
 * Manages the floating `<dialog>` overlay lifecycle, modal/non-modal state,
 * CSS transition awaiting, Escape/scrim cancellation, and slotted Tab focus
 * trapping for `<mdc-navigation-rail variant="expanded-floating">`.
 */
export class RailFloatingController implements ReactiveController {
    private readonly host: ReactiveControllerHost & HTMLElement
    private readonly options: IRailFloatingOptions
    public isAnimating: boolean = false
    public isFloatingShown: boolean = false
    public handleStateChange: boolean = true
    private previouslyFocused: Element | null = null
    /**
     * Why the floating rail last started closing. Internal only — the public
     * `closed` event carries no detail yet. Kept separate from `returnValue`
     * so a scrim click / Escape never leaks into the dialog return value.
     */
    private lastCloseReason: string = 'programmatic'

    constructor(host: ReactiveControllerHost & HTMLElement, options: IRailFloatingOptions) {
        this.host = host
        this.options = options
        host.addController(this)
    }

    public hostConnected(): void {
        void this.host.updateComplete.then(() => {
            if (!this.host.isConnected) return
            // An initially open floating rail must enter the modal state after
            // the first render, and a reconnected one lost its top-layer state
            // while detached. `show()` guards against a duplicate.
            if (this.options.isFloating() && this.options.isOpen() && !this.isFloatingShown) {
                void this.show()
            }
        })
    }

    public hostDisconnected(): void {
        // Reset the transient lifecycle so a reconnected rail starts clean.
        // The dialog itself is left untouched: closing it here would dispatch
        // focus/close side effects; an open floating rail is re-shown modal in
        // `hostConnected()` instead.
        this.isAnimating = false
        this.isFloatingShown = false
    }

    /**
     * Closes a modal dialog before leaving the floating layout so the native
     * `open` attribute for docked variants stays non-modal and does not keep
     * the page inert.
     */
    public demoteModalOnDocked(): void {
        this.isFloatingShown = false
        const dialog = this.options.getDialog()
        if (dialog?.open && dialog.matches(':modal')) {
            dialog.close(this.options.getReturnValue())
        }
    }

    /**
     * Converts the already shown floating dialog between modal and non-modal
     * when `no-focus-trap` changes while the rail is open.
     */
    public syncDialogModality(): void {
        const dialog = this.options.getDialog()
        if (!dialog?.open) {
            return
        }

        const shouldBeModal = !this.options.isNoFocusTrap()
        if (dialog.matches(':modal') === shouldBeModal) {
            return
        }

        dialog.close(this.options.getReturnValue())
        if (shouldBeModal) {
            dialog.showModal()
        } else {
            // `show()` would run the focusing steps and pull focus back into
            // the rail, defeating the point of disabling the trap.
            dialog.open = true
        }
    }

    public async show(): Promise<void> {
        if (!this.options.isFloating()) {
            await this.options.expand()
            return
        }

        if (this.isAnimating || (this.options.isOpen() && this.isFloatingShown)) {
            return
        }

        const preventOpen = !this.host.dispatchEvent(
            new Event('open', { cancelable: true }),
        )
        if (preventOpen) {
            this.handleStateChange = false
            this.options.setOpenWithoutSync(false)
            this.handleStateChange = true
            return
        }

        this.isAnimating = true
        this.previouslyFocused = this.host.ownerDocument?.activeElement ?? document.activeElement

        this.handleStateChange = false
        this.options.setOpenWithoutSync(true)
        this.handleStateChange = true

        await this.options.getIsConnectedPromise()
        await this.host.updateComplete

        // A state flip during the await means this show request was
        // superseded; do not put a closed (or docked) rail into the top layer.
        if (!this.options.isOpen() || !this.options.isFloating()) {
            this.isAnimating = false
            return
        }

        const dialog = this.options.getDialog()
        const shouldBeModal = !this.options.isNoFocusTrap()
        if (dialog?.isConnected && dialog.open && dialog.matches(':modal') !== shouldBeModal) {
            dialog.close()
        }
        if (dialog?.isConnected && !dialog.open) {
            if (this.options.isNoFocusTrap()) {
                dialog.show()
            } else {
                dialog.showModal()
            }
        }

        const scroller = this.options.getScroller()
        if (scroller) {
            scroller.scrollTop = 0
        }

        if (!this.options.isQuick()) {
            await this.waitForTransitions()
        }

        if (!this.options.isNoFocusTrap()) {
            const autofocusTarget = this.host.querySelector<HTMLElement>('[autofocus]')
            if (autofocusTarget) {
                autofocusTarget.focus()
            } else {
                const firstTab = this.host.querySelector<HTMLElement>(
                    'mdc-navigation-tab, mdc-icon-button, button, [tabindex]:not([tabindex="-1"])',
                )
                firstTab?.focus()
            }
        }

        this.isAnimating = false
        this.isFloatingShown = true
        this.host.dispatchEvent(new Event('opened'))
    }

    public async hide(returnValue = this.options.getReturnValue()): Promise<void> {
        if (!this.options.isFloating()) {
            await this.options.collapse(returnValue)
            return
        }

        if (this.isAnimating || (!this.options.isOpen() && !this.isFloatingShown)) {
            return
        }

        const preventClose = !this.host.dispatchEvent(
            new Event('close', { cancelable: true }),
        )
        if (preventClose) {
            return
        }

        this.isAnimating = true
        this.options.setReturnValue(returnValue)

        this.handleStateChange = false
        this.options.setOpenWithoutSync(false)
        this.handleStateChange = true

        await this.host.updateComplete

        if (!this.options.isQuick()) {
            await this.waitForTransitions()
        }

        if (this.options.isOpen() || !this.options.isFloating()) {
            this.isAnimating = false
            return
        }

        const dialog = this.options.getDialog()
        if (dialog?.open) {
            dialog.close(returnValue)
        }

        if (this.previouslyFocused instanceof HTMLElement && document.contains(this.previouslyFocused)) {
            this.previouslyFocused.focus()
            this.previouslyFocused = null
        }

        this.isAnimating = false
        this.isFloatingShown = false
        this.host.dispatchEvent(new Event('closed'))
    }

    public readonly handleScrimClick = (): void => {
        if (!this.options.isFloating() || !this.options.isOpen()) return
        this.requestCancel('scrim')
    }

    public readonly handleDialogClick = (event: MouseEvent): void => {
        if (!this.options.isFloating()) return
        if (event.target === this.options.getDialog()) {
            this.handleScrimClick()
        }
    }

    public readonly handleContentClick = (event: MouseEvent): void => {
        event.stopPropagation()
    }

    public readonly handleKeydown = (event: KeyboardEvent): void => {
        if (!this.options.isFloating() || !this.options.isOpen()) return

        if (event.key === 'Tab' && !this.options.isNoFocusTrap()) {
            this.trapTabKey(event)
            return
        }

        if (event.key !== 'Escape') return

        event.preventDefault()
        this.requestCancel('escape')
    }

    public readonly handleDialogCancel = (event: Event): void => {
        event.preventDefault()
        this.requestCancel('escape')
    }

    private async waitForTransitions(): Promise<void> {
        const animations = [
            ...(this.options.getDialog()?.getAnimations() ?? []),
            ...(this.options.getContainer()?.getAnimations() ?? []),
        ]
        if (animations.length === 0) return
        await Promise.all(
            animations.map((anim) => anim.finished.catch(() => {})),
        )
    }

    private trapTabKey(event: KeyboardEvent): void {
        const focusables = this.getFocusableElements()
        if (focusables.length === 0) {
            event.preventDefault()
            return
        }

        const currentIndex = this.resolveFocusableIndex(
            focusables,
            this.getDeepActiveElement(),
        )
        if (currentIndex === -1) return

        if (!event.shiftKey && currentIndex === focusables.length - 1) {
            event.preventDefault()
            focusables[0].focus()
            return
        }

        if (event.shiftKey && currentIndex === 0) {
            event.preventDefault()
            focusables[focusables.length - 1].focus()
        }
    }

    private getFocusableElements(): HTMLElement[] {
        return Array.from(this.host.querySelectorAll<HTMLElement>(
            'mdc-navigation-tab, mdc-icon-button, mdc-fab, mdc-extended-fab, button, a[href], [tabindex]:not([tabindex="-1"])',
        )).filter((element) => {
            if (element.hasAttribute('disabled')) return false
            if (element.closest('[inert]')) return false
            if (element.getClientRects().length === 0) return false
            if (element.tabIndex >= 0) return true
            return this.hasTabbableShadowControl(element)
        })
    }

    private hasTabbableShadowControl(element: HTMLElement): boolean {
        const controls = element.shadowRoot?.querySelectorAll<HTMLElement>(
            'button, a[href], [tabindex]',
        )
        if (!controls) return false

        return Array.from(controls).some(
            (control) => !control.hasAttribute('disabled') && control.tabIndex >= 0,
        )
    }

    private getDeepActiveElement(): Element | null {
        let active = this.host.ownerDocument?.activeElement ?? null
        while (active?.shadowRoot?.activeElement) {
            active = active.shadowRoot.activeElement
        }
        return active
    }

    private resolveFocusableIndex(focusables: HTMLElement[], active: Element | null): number {
        let candidate: Element | null = active
        while (candidate) {
            const index = focusables.indexOf(candidate as HTMLElement)
            if (index !== -1) return index

            const root = candidate.getRootNode()
            candidate = root instanceof ShadowRoot ? root.host : candidate.parentElement
        }
        return -1
    }

    private requestCancel(reason: string): void {
        if (!this.options.isOpen() || this.isAnimating) return

        const preventCancel = !this.host.dispatchEvent(
            new Event('cancel', { cancelable: true }),
        )
        if (preventCancel) return

        this.lastCloseReason = reason
        void this.hide(this.options.getReturnValue())
    }
}
