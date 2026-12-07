/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

export interface IMDCCommonMessages {
    close: string
    ok: string
    cancel: string
    clear: string
    save: string
}

export interface IMDCDatePickerMessages {
    supportingText: string
    fieldLabel: string
    endDateLabel: string
    enterDate: string
    enterDates: string
    selectMonth: string
    selectYear: string
    previousMonth: string
    nextMonth: string
    previousYear: string
    nextYear: string
    backToCalendar: string
    switchToInput: string
    switchToCalendar: string
    requiredError: string
    displayedMonth: string
    selectedDate: string
    rangeStartSelected: string
    rangeSelected: string
    selectionCleared: string
    invalidFormatError: string
    outOfRangeError: string
    notSelectableError: string
    invalidRangeError: string
    openCalendar: string
}

export interface IMDCTimePickerMessages {
    headline: string
    inputHeadline: string
    selectHours: string
    selectMinutes: string
    selectHour: string
    selectMinute: string
    selectPeriod: string
    hour: string
    minute: string
    switchToInput: string
    switchToDial: string
    hourOptionLabel: string
    minuteOptionLabel: string
    oclockOptionLabel: string
    invalidTimeError: string
    invalidHourError: string
    invalidMinuteError: string
}

export interface IMDCPaginationMessages {
    label: string
    previousPage: string
    nextPage: string
    firstPage: string
    lastPage: string
    itemsPerPage: string
    goTo: string
    rangeOf: string
    emptyRange: string
    pageOfTotal: string
    currentPageLabel: string
    goToPageLabel: string
}

export interface IMDCDataTableMessages {
    emptyText: string
    selectAll: string
    clearSelection: string
    selectedCount: string
    expandRow: string
    collapseRow: string
    selectRow: string
    configureColumns: string
    resizeColumn: string
    sortAscending: string
    sortDescending: string
    sortCleared: string
    filterResults: string
    noResults: string
    pageChanged: string
}

export interface IMDCSearchMessages {
    barSupportingText: string
    viewSupportingText: string
    closeSearch: string
    clearSearch: string
    account: string
}

export interface IMDCDialogMessages {
    close: string
}

export interface IMDCSnackbarMessages {
    close: string
}

export interface IMDCSelectMessages {
    clear: string
    selectedCount: string
    selectedOption: string
    selectionCleared: string
    noOptions: string
}

export interface IMDCTextFieldMessages {
    clear: string
    showPassword: string
    hidePassword: string
}

export interface IMDCComboboxMessages {
    clear: string
    noOptions: string
    loading: string
    removeItem: string
    resultsCount: string
    selectedOption: string
    selectedCount: string
    removedItem: string
    selectionCleared: string
}

export interface IMDCNumberFieldMessages {
    increase: string
    decrease: string
}

export interface IMDCOtpInputMessages {
    instruction: string
}

export interface IMDCRatingMessages {
    valueText: string
}

export interface IMDCStepperMessages {
    optional: string
}

export interface IMDCTreeViewMessages {
    expandItem: string
    collapseItem: string
}

export interface IMDCPullToRefreshMessages {
    pull: string
    release: string
    refreshing: string
    complete: string
}

export interface IMDCLocaleMessages {
    common: IMDCCommonMessages
    datePicker: IMDCDatePickerMessages
    timePicker: IMDCTimePickerMessages
    pagination: IMDCPaginationMessages
    dataTable: IMDCDataTableMessages
    search: IMDCSearchMessages
    dialog: IMDCDialogMessages
    snackbar: IMDCSnackbarMessages
    select: IMDCSelectMessages
    textField: IMDCTextFieldMessages
    combobox: IMDCComboboxMessages
    numberField: IMDCNumberFieldMessages
    otpInput: IMDCOtpInputMessages
    rating: IMDCRatingMessages
    stepper: IMDCStepperMessages
    treeView: IMDCTreeViewMessages
    pullToRefresh: IMDCPullToRefreshMessages
}

export type IMDCLocaleSection = keyof IMDCLocaleMessages

export type DeepPartial<T> = {
    [K in keyof T]?: T[K] extends Record<string, unknown> ? DeepPartial<T[K]> : T[K]
}

export type IMDCLocaleMessageOverrides = DeepPartial<IMDCLocaleMessages>

export const DefaultMDCLocaleMessages: IMDCLocaleMessages = {
    common: {
        close: 'Close',
        ok: 'OK',
        cancel: 'Cancel',
        clear: 'Clear',
        save: 'Save',
    },
    datePicker: {
        supportingText: 'Select date',
        fieldLabel: 'Date',
        endDateLabel: 'End date',
        enterDate: 'Enter date',
        enterDates: 'Enter dates',
        selectMonth: 'Select month',
        selectYear: 'Select year',
        previousMonth: 'Previous month',
        nextMonth: 'Next month',
        previousYear: 'Previous year',
        nextYear: 'Next year',
        backToCalendar: 'Back to calendar',
        switchToInput: 'Switch to input',
        switchToCalendar: 'Switch to calendar',
        requiredError: 'Please select a date',
        displayedMonth: '{month}',
        selectedDate: 'Selected {date}',
        rangeStartSelected: 'Start date {date}',
        rangeSelected: 'Selected range {start} to {end}',
        selectionCleared: 'Selection cleared',
        invalidFormatError: 'Invalid format ({pattern})',
        outOfRangeError: 'Date out of range',
        notSelectableError: 'Date is not selectable',
        invalidRangeError: 'Start date must be before end date',
        openCalendar: 'Open calendar',
    },
    timePicker: {
        headline: 'Select time',
        inputHeadline: 'Enter time',
        selectHours: 'Select hours',
        selectMinutes: 'Select minutes',
        selectHour: 'Select hour',
        selectMinute: 'Select minute',
        selectPeriod: 'Select AM or PM',
        hour: 'Hour',
        minute: 'Minute',
        switchToInput: 'Switch to text input',
        switchToDial: 'Switch to dial',
        hourOptionLabel: '{hour} hours',
        minuteOptionLabel: '{minute} minutes',
        oclockOptionLabel: '{hour} o\'clock',
        invalidTimeError: 'Enter a valid time',
        invalidHourError: 'Enter a valid hour',
        invalidMinuteError: 'Enter a valid minute',
    },
    pagination: {
        label: 'Pagination',
        previousPage: 'Previous page',
        nextPage: 'Next page',
        firstPage: 'First page',
        lastPage: 'Last page',
        itemsPerPage: 'Rows per page:',
        goTo: 'Go to',
        rangeOf: '{start}–{end} of {total}',
        emptyRange: '0 of 0',
        pageOfTotal: '{current} / {total}',
        currentPageLabel: 'Page {page}, current page',
        goToPageLabel: 'Go to page {page}',
    },
    dataTable: {
        emptyText: 'No data available',
        selectAll: 'Select all rows',
        clearSelection: 'Clear selection',
        selectedCount: '{count} selected',
        expandRow: 'Expand row {key}',
        collapseRow: 'Collapse row {key}',
        selectRow: 'Select row {key}',
        configureColumns: 'Configure columns',
        resizeColumn: 'Resize {label}',
        sortAscending: 'Sorted by {label} ascending',
        sortDescending: 'Sorted by {label} descending',
        sortCleared: 'Sorting cleared',
        filterResults: '{count} results',
        noResults: 'No matching results',
        pageChanged: 'Page {page} of {total}',
    },
    search: {
        barSupportingText: 'Type here to search',
        viewSupportingText: 'Search',
        closeSearch: 'Close search',
        clearSearch: 'Clear search',
        account: 'Account',
    },
    dialog: {
        close: 'Close',
    },
    snackbar: {
        close: 'Close',
    },
    select: {
        clear: 'Clear selection',
        selectedCount: '{count} selected',
        selectedOption: '{label} selected',
        selectionCleared: 'Selection cleared',
        noOptions: 'No matching options',
    },
    textField: {
        clear: 'Clear text',
        showPassword: 'Show password',
        hidePassword: 'Hide password',
    },
    combobox: {
        clear: 'Clear',
        noOptions: 'No options',
        loading: 'Loading...',
        removeItem: 'Remove {label}',
        resultsCount: '{count} results available',
        selectedOption: '{label} selected',
        selectedCount: '{count} selected',
        removedItem: '{label} removed',
        selectionCleared: 'Selection cleared',
    },
    numberField: {
        increase: 'Increase value',
        decrease: 'Decrease value',
    },
    otpInput: {
        instruction: 'Enter {count} characters',
    },
    rating: {
        valueText: '{value} of {max} stars',
    },
    stepper: {
        optional: 'Optional',
    },
    treeView: {
        expandItem: 'Expand {label}',
        collapseItem: 'Collapse {label}',
    },
    pullToRefresh: {
        pull: 'Pull to refresh',
        release: 'Release to refresh',
        refreshing: 'Refreshing',
        complete: 'Refresh complete',
    },
}

const PlaceholderRegex = /\{([a-zA-Z0-9_]+)\}/g

/**
 * Replaces `{key}` placeholders in a localized message template.
 */
export const formatMessage = (
    template: string,
) => (
    params: Record<string, string | number>,
): string => {
    if (typeof template !== 'string') {
        throw new Error('Message template must be a string')
    }
    return template.replace(PlaceholderRegex, (match, key: string) => {
        if (Object.hasOwn(params, key)) {
            return String(params[key])
        }
        return match
    })
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Resolves a localized message using strict precedence:
 * `explicit component label prop > GlobalMDCContext.messages override > IMDCLocaleMessages default`.
 *
 * When a section key (e.g. `dialog.close`) is not overridden in `messages.dialog`,
 * an optional fallback section/key (e.g. `common.close`) is checked in `messages`
 * before falling back to `DefaultMDCLocaleMessages`.
 */
export const resolveComponentMessage = <
    S extends IMDCLocaleSection,
    K extends keyof IMDCLocaleMessages[S] & string,
>(
    section: S,
    key: K,
    fallbackSection?: IMDCLocaleSection,
    fallbackKey?: string,
) => (
    messages?: Partial<Record<string, unknown>> | null,
) => (
    explicit?: string | null,
): string => {
    if (explicit !== undefined && explicit !== null) {
        return explicit
    }
    if (isRecord(messages)) {
        const scoped = messages[section]
        if (isRecord(scoped) && typeof scoped[key] === 'string') {
            return scoped[key]
        }
        if (fallbackSection !== undefined && fallbackKey !== undefined) {
            const fallbackScoped = messages[fallbackSection]
            if (isRecord(fallbackScoped) && typeof fallbackScoped[fallbackKey] === 'string') {
                return fallbackScoped[fallbackKey]
            }
        }
    }
    const defaults = DefaultMDCLocaleMessages[section] as Record<K, string>
    return defaults[key]
}
