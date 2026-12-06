/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import {
    type IMDCSelectOption,
    type IMDCSelectOptionGroup,
    type SelectMenuColorStyle,
    SelectOptionRequestSelectionEvent,
} from '../select.interface'

const SelectFocusKeys = new Set(['Tab', 'Escape'])

const isOptionDisabled = (option: IMDCSelectOption): boolean => {
    return option.disabled || option.groupDisabled
}

export interface ISelectOptionsControllerOptions {
    getOptions: () => IMDCSelectOption[]
    getGroups: () => IMDCSelectOptionGroup[]
    getTriggerElement: () => HTMLElement | null
    isMultiple: () => boolean
    getCloseOnSelect: () => boolean
    getValue: () => string
    setValue: (value: string) => void
    getValues: () => string[]
    setValues: (values: string[]) => void
    getSelectedIndex: () => number
    setSelectedIndex: (index: number) => void
    setDisplayText: (text: string) => void
    getMenuColorStyle: () => SelectMenuColorStyle
    getTypeaheadDelay: () => number
    isOpen: () => boolean
    isDisabled: () => boolean
    onSelectionApplied: (changed: boolean, dispatchEvents: boolean) => void
    onSelectionAnnounce?: (info: {
        multiple: boolean
        selectedCount: number
        selectedLabel: string
        cleared: boolean
    }) => void
    onTypeaheadNoMatch?: () => void
    onRequestShow: () => void
    onRequestClose: () => void
}

/**
 * Lit `ReactiveController` managing `mdc-select` option synchronization,
 * single & multiple selection, active-descendant tracking, keyboard navigation,
 * typeahead search, and option selection events.
 */
export class SelectOptionsController implements ReactiveController {
    private readonly host: ReactiveControllerHost & HTMLElement
    private readonly options: ISelectOptionsControllerOptions

    private activeIndexValue = -1
    private typeaheadBuffer = ''
    private typeaheadTimer: ReturnType<typeof setTimeout> | null = null
    private hasInitializedOptions = false

    public constructor(
        host: ReactiveControllerHost & HTMLElement,
        options: ISelectOptionsControllerOptions,
    ) {
        this.host = host
        this.options = options
        host.addController(this)
    }

    public get activeIndex(): number {
        return this.activeIndexValue
    }

    public hostConnected(): void {
        this.host.addEventListener(SelectOptionRequestSelectionEvent, this.handleOptionRequestSelection)
    }

    public hostDisconnected(): void {
        this.host.removeEventListener(SelectOptionRequestSelectionEvent, this.handleOptionRequestSelection)
        this.clearTypeahead()
    }

    // ── Option Synchronization ──────────────────────────────────────────────

    public readonly handleSlotChange = (): void => {
        const opts = this.options.getOptions()
        this.propagateColorStyleToOptions()
        this.propagateMultipleToOptions()
        if (this.options.isOpen()) {
            this.setInitialActiveOption()
        }

        if (!this.hasInitializedOptions) {
            this.hasInitializedOptions = true
            if (this.options.isMultiple()) {
                if (this.options.getValues().length > 0) {
                    this.syncOptionsFromValues()
                    return
                }
                if (this.options.getValue()) {
                    this.options.setValues([this.options.getValue()])
                    this.syncOptionsFromValues()
                    return
                }
                const preselected = opts.filter((option) => option.selected).map((option) => option.value)
                if (preselected.length > 0) {
                    this.options.setValues(preselected)
                    this.syncOptionsFromValues()
                }
                return
            }

            if (this.options.getValue()) {
                this.syncOptionsFromValue()
                return
            }
            if (this.options.getSelectedIndex() >= 0) {
                this.syncOptionsFromIndex()
                return
            }
            const preselectedIndex = opts.findIndex((option) => option.selected)
            if (preselectedIndex >= 0) {
                this.applySelection(preselectedIndex, false)
            }
            return
        }

        if (this.options.isMultiple()) {
            this.syncOptionsFromValues()
            return
        }

        if (this.options.getValue()) {
            this.syncOptionsFromValue()
        } else if (this.options.getSelectedIndex() >= 0) {
            this.syncOptionsFromIndex()
        }
    }

    public syncOptionsFromValue(): void {
        const opts = this.options.getOptions()
        if (opts.length === 0) {
            this.options.setDisplayText('')
            return
        }
        const currentValue = this.options.getValue()
        let matchedIndex = -1
        for (let i = 0; i < opts.length; i++) {
            const isMatch = opts[i].value === currentValue && matchedIndex === -1
            opts[i].selected = isMatch
            if (isMatch) {
                matchedIndex = i
            }
        }
        this.options.setSelectedIndex(matchedIndex)
        this.options.setValues(matchedIndex >= 0 ? [opts[matchedIndex].value] : [])
        this.options.setDisplayText(matchedIndex >= 0 ? opts[matchedIndex].headlineText : '')
    }

    public syncOptionsFromValues(): void {
        const opts = this.options.getOptions()
        const selectedSet = new Set(this.options.getValues())
        if (opts.length === 0) {
            this.options.setDisplayText('')
            this.options.setSelectedIndex(-1)
            this.options.setValue(this.options.getValues()[0] ?? '')
            return
        }
        let firstIndex = -1
        const selectedHeadlines: string[] = []
        const syncedValues: string[] = []
        for (let i = 0; i < opts.length; i++) {
            const isMatch = selectedSet.has(opts[i].value)
            opts[i].selected = isMatch
            if (isMatch) {
                if (firstIndex === -1) {
                    firstIndex = i
                }
                syncedValues.push(opts[i].value)
                selectedHeadlines.push(opts[i].headlineText)
            }
        }
        this.options.setSelectedIndex(firstIndex)
        this.options.setValue(syncedValues[0] ?? '')
        this.options.setDisplayText(selectedHeadlines.join(', '))
    }

    public syncOptionsFromIndex(): void {
        const opts = this.options.getOptions()
        if (opts.length === 0) {
            this.options.setDisplayText('')
            return
        }
        const index = this.options.getSelectedIndex()
        if (index < 0 || index >= opts.length) {
            for (const opt of opts) {
                opt.selected = false
            }
            this.options.setSelectedIndex(-1)
            this.options.setValue('')
            this.options.setValues([])
            this.options.setDisplayText('')
            return
        }
        for (let i = 0; i < opts.length; i++) {
            opts[i].selected = i === index
        }
        this.options.setValue(opts[index].value)
        this.options.setValues([opts[index].value])
        this.options.setDisplayText(opts[index].headlineText)
    }

    public applySelection(index: number, dispatchEvents: boolean): void {
        if (this.options.isMultiple()) {
            const opts = this.options.getOptions()
            if (index < 0 || index >= opts.length) {
                this.clearSelection(dispatchEvents)
                return
            }
            const previousValues = this.options.getValues()
            opts[index].selected = true
            const selectedOpts = opts.filter((opt) => opt.selected)
            const nextValues = selectedOpts.map((opt) => opt.value)
            const firstIndex = opts.findIndex((opt) => opt.selected)
            this.options.setValues(nextValues)
            this.options.setValue(nextValues[0] ?? '')
            this.options.setSelectedIndex(firstIndex)
            this.options.setDisplayText(selectedOpts.map((opt) => opt.headlineText).join(', '))
            const changed = previousValues.length !== nextValues.length
                || previousValues.some((v, i) => v !== nextValues[i])
            this.options.onSelectionApplied(changed, dispatchEvents)
            if (dispatchEvents && changed) {
                this.options.onSelectionAnnounce?.({
                    multiple: true,
                    selectedCount: nextValues.length,
                    selectedLabel: selectedOpts[0]?.headlineText ?? '',
                    cleared: nextValues.length === 0,
                })
            }
            return
        }

        const opts = this.options.getOptions()
        const previousValue = this.options.getValue()
        const previousIndex = this.options.getSelectedIndex()

        for (let i = 0; i < opts.length; i++) {
            opts[i].selected = i === index
        }

        let nextValue = ''
        let nextIndex = -1
        if (index >= 0 && index < opts.length) {
            nextIndex = index
            nextValue = opts[index].value
            this.options.setSelectedIndex(index)
            this.options.setValue(nextValue)
            this.options.setValues([nextValue])
            this.options.setDisplayText(opts[index].headlineText)
        } else {
            this.options.setSelectedIndex(-1)
            this.options.setValue('')
            this.options.setValues([])
            this.options.setDisplayText('')
        }

        const changed = previousValue !== nextValue || previousIndex !== nextIndex
        this.options.onSelectionApplied(changed, dispatchEvents)
        if (dispatchEvents && changed) {
            this.options.onSelectionAnnounce?.({
                multiple: false,
                selectedCount: nextIndex >= 0 ? 1 : 0,
                selectedLabel: nextIndex >= 0 ? opts[nextIndex].headlineText : '',
                cleared: nextIndex < 0,
            })
        }
    }

    public toggleSelection(index: number, dispatchEvents: boolean): void {
        const opts = this.options.getOptions()
        if (index < 0 || index >= opts.length || isOptionDisabled(opts[index])) {
            return
        }
        const previousValues = this.options.getValues()
        opts[index].selected = !opts[index].selected
        const selectedOpts = opts.filter((opt) => opt.selected)
        const nextValues = selectedOpts.map((opt) => opt.value)
        const firstIndex = opts.findIndex((opt) => opt.selected)

        this.options.setValues(nextValues)
        this.options.setValue(nextValues[0] ?? '')
        this.options.setSelectedIndex(firstIndex)
        this.options.setDisplayText(selectedOpts.map((opt) => opt.headlineText).join(', '))

        const changed = previousValues.length !== nextValues.length
            || previousValues.some((v, i) => v !== nextValues[i])
        this.options.onSelectionApplied(changed, dispatchEvents)
        if (dispatchEvents && changed) {
            this.options.onSelectionAnnounce?.({
                multiple: true,
                selectedCount: nextValues.length,
                selectedLabel: opts[index].headlineText,
                cleared: nextValues.length === 0,
            })
        }
    }

    public deselectValue(value: string, dispatchEvents: boolean): void {
        const opts = this.options.getOptions()
        const previousValues = this.options.getValues()
        for (const opt of opts) {
            if (opt.value === value) {
                opt.selected = false
            }
        }
        const nextValues = previousValues.filter((v) => v !== value)
        const selectedOpts = opts.filter((opt) => nextValues.includes(opt.value))
        const firstIndex = opts.findIndex((opt) => opt.selected)

        this.options.setValues(nextValues)
        this.options.setValue(nextValues[0] ?? '')
        this.options.setSelectedIndex(firstIndex)
        this.options.setDisplayText(selectedOpts.map((opt) => opt.headlineText).join(', '))

        const changed = previousValues.length !== nextValues.length
        this.options.onSelectionApplied(changed, dispatchEvents)
        if (dispatchEvents && changed) {
            this.options.onSelectionAnnounce?.({
                multiple: this.options.isMultiple(),
                selectedCount: nextValues.length,
                selectedLabel: '',
                cleared: nextValues.length === 0,
            })
        }
    }

    public clearSelection(dispatchEvents: boolean): void {
        const opts = this.options.getOptions()
        const hadSelection = this.options.getValue().length > 0
            || this.options.getValues().length > 0
            || this.options.getSelectedIndex() >= 0

        for (const opt of opts) {
            opt.selected = false
        }
        this.options.setValues([])
        this.options.setValue('')
        this.options.setSelectedIndex(-1)
        this.options.setDisplayText('')
        this.options.onSelectionApplied(hadSelection, dispatchEvents)
        if (dispatchEvents && hadSelection) {
            this.options.onSelectionAnnounce?.({
                multiple: this.options.isMultiple(),
                selectedCount: 0,
                selectedLabel: '',
                cleared: true,
            })
        }
    }

    public selectIndex(index: number): void {
        const opts = this.options.getOptions()
        if (index < 0 || index >= opts.length) {
            this.applySelection(-1, false)
            return
        }
        this.applySelection(index, false)
    }

    public select(value: string): void {
        const opts = this.options.getOptions()
        const index = opts.findIndex((option) => option.value === value)
        this.applySelection(index, false)
    }

    public reset(initialValue: string | null): void {
        const opts = this.options.getOptions()
        if (this.options.isMultiple()) {
            const initialValues = initialValue ? [initialValue] : []
            this.options.setValues(initialValues)
            this.syncOptionsFromValues()
            return
        }
        if (initialValue !== null) {
            const idx = opts.findIndex((option) => option.value === initialValue)
            if (idx >= 0) {
                this.applySelection(idx, false)
            } else {
                this.options.setValue(initialValue)
                this.options.setValues(initialValue ? [initialValue] : [])
                this.options.setSelectedIndex(-1)
                this.options.setDisplayText('')
                this.syncOptionsFromValue()
            }
        } else {
            this.options.setValue('')
            this.options.setValues([])
            this.options.setSelectedIndex(-1)
            this.options.setDisplayText('')
            for (const option of opts) {
                option.selected = false
            }
        }
    }

    public propagateColorStyleToOptions(): void {
        const colorStyle = this.options.getMenuColorStyle()
        for (const group of this.options.getGroups()) {
            group.variant = colorStyle
        }
        for (const option of this.options.getOptions()) {
            option.variant = colorStyle
        }
    }

    public propagateMultipleToOptions(): void {
        const multiple = this.options.isMultiple()
        for (const option of this.options.getOptions()) {
            option.multiple = multiple
        }
    }

    // ── Active Option & Keyboard Navigation ─────────────────────────────────

    public setInitialActiveOption(): void {
        const opts = this.options.getOptions()
        const selectedIndex = this.options.getSelectedIndex()
        if (selectedIndex >= 0 && selectedIndex < opts.length && !isOptionDisabled(opts[selectedIndex])) {
            this.setActiveIndex(selectedIndex)
            return
        }
        const firstEnabled = opts.findIndex((option) => !isOptionDisabled(option))
        this.setActiveIndex(firstEnabled)
    }

    public setActiveIndex(index: number): void {
        const opts = this.options.getOptions()
        this.activeIndexValue = index
        const trigger = this.options.getTriggerElement()
        if (trigger) {
            trigger.ariaActiveDescendantElement = opts[index] ?? null
        }
        for (let i = 0; i < opts.length; i++) {
            opts[i].active = i === index
        }
    }

    public clearActiveOption(): void {
        this.activeIndexValue = -1
        const trigger = this.options.getTriggerElement()
        if (trigger) {
            trigger.ariaActiveDescendantElement = null
        }
        for (const option of this.options.getOptions()) {
            option.active = false
        }
    }

    public scrollActiveOptionIntoView(): void {
        const opts = this.options.getOptions()
        if (this.activeIndexValue >= 0 && this.activeIndexValue < opts.length) {
            opts[this.activeIndexValue].scrollIntoView?.({ block: 'nearest' })
        }
    }

    public readonly handleTriggerKeydown = (event: KeyboardEvent): void => {
        if (this.options.isDisabled()) {
            if (!SelectFocusKeys.has(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
                event.preventDefault()
            }
            return
        }

        if (!this.options.isOpen()) {
            if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault()
                this.options.onRequestShow()
                return
            }
            if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
                this.handleTypeahead(event.key)
            }
            return
        }

        switch (event.key) {
            case 'ArrowDown':
                event.preventDefault()
                this.moveActiveOption(1)
                break
            case 'ArrowUp':
                event.preventDefault()
                this.moveActiveOption(-1)
                break
            case 'Home':
                event.preventDefault()
                this.moveActiveToEdge('first')
                break
            case 'End':
                event.preventDefault()
                this.moveActiveToEdge('last')
                break
            case 'Enter':
            case ' ':
                event.preventDefault()
                if (this.activeIndexValue >= 0) {
                    const activeOpt = this.options.getOptions()[this.activeIndexValue]
                    if (activeOpt && !isOptionDisabled(activeOpt)) {
                        if (this.options.isMultiple()) {
                            this.toggleSelection(this.activeIndexValue, true)
                        } else {
                            this.applySelection(this.activeIndexValue, true)
                        }
                    }
                }
                if (!this.options.isMultiple() || this.options.getCloseOnSelect()) {
                    this.options.onRequestClose()
                    this.options.getTriggerElement()?.focus()
                }
                break
            case 'Escape':
                event.preventDefault()
                this.options.onRequestClose()
                this.options.getTriggerElement()?.focus()
                break
            case 'Tab':
                this.options.onRequestClose()
                break
            default:
                if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
                    this.handleTypeahead(event.key)
                }
                break
        }
    }

    private moveActiveOption(delta: 1 | -1): void {
        const opts = this.options.getOptions()
        const enabledIndices = opts
            .map((opt, idx) => (isOptionDisabled(opt) ? -1 : idx))
            .filter((idx) => idx !== -1)

        if (enabledIndices.length === 0) {
            return
        }

        const currentPos = enabledIndices.indexOf(this.activeIndexValue)
        let nextPos: number
        if (currentPos === -1) {
            nextPos = delta === 1 ? 0 : enabledIndices.length - 1
        } else {
            nextPos = (currentPos + delta + enabledIndices.length) % enabledIndices.length
        }

        this.setActiveIndex(enabledIndices[nextPos])
        this.scrollActiveOptionIntoView()
    }

    private moveActiveToEdge(edge: 'first' | 'last'): void {
        const opts = this.options.getOptions()
        const enabledIndices = opts
            .map((opt, idx) => (isOptionDisabled(opt) ? -1 : idx))
            .filter((idx) => idx !== -1)

        if (enabledIndices.length === 0) {
            return
        }
        const target = edge === 'first' ? enabledIndices[0] : enabledIndices[enabledIndices.length - 1]
        this.setActiveIndex(target)
        this.scrollActiveOptionIntoView()
    }

    private handleTypeahead(key: string): void {
        this.typeaheadBuffer += key.toLowerCase()
        if (this.typeaheadTimer !== null) {
            clearTimeout(this.typeaheadTimer)
        }
        this.typeaheadTimer = setTimeout(() => {
            this.typeaheadBuffer = ''
            this.typeaheadTimer = null
        }, this.options.getTypeaheadDelay())

        const opts = this.options.getOptions()
        const start = this.activeIndexValue >= 0 ? this.activeIndexValue : 0
        let matched = false
        for (let offsetIdx = 0; offsetIdx < opts.length; offsetIdx++) {
            const idx = (start + offsetIdx) % opts.length
            const opt = opts[idx]
            if (isOptionDisabled(opt)) {
                continue
            }
            if (opt.headlineText.toLowerCase().startsWith(this.typeaheadBuffer)) {
                matched = true
                if (this.options.isOpen()) {
                    this.setActiveIndex(idx)
                    this.scrollActiveOptionIntoView()
                } else if (!this.options.isMultiple()) {
                    this.applySelection(idx, true)
                }
                break
            }
        }
        if (!matched) {
            this.options.onTypeaheadNoMatch?.()
        }
    }

    private clearTypeahead(): void {
        if (this.typeaheadTimer !== null) {
            clearTimeout(this.typeaheadTimer)
            this.typeaheadTimer = null
        }
        this.typeaheadBuffer = ''
    }

    private readonly handleOptionRequestSelection = (event: Event): void => {
        const option = (event as CustomEvent<{ option: IMDCSelectOption }>).detail?.option
        if (!option || isOptionDisabled(option)) {
            return
        }
        event.stopPropagation()
        const index = this.options.getOptions().indexOf(option)
        if (index >= 0) {
            if (this.options.isMultiple()) {
                this.toggleSelection(index, true)
            } else {
                this.applySelection(index, true)
            }
        }
        if (!this.options.isMultiple() || this.options.getCloseOnSelect()) {
            this.options.onRequestClose()
            this.options.getTriggerElement()?.focus()
        }
    }
}
