/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import type { CemPropertyDoc, CemTagDoc } from './cem'

export interface PlaygroundControl {
    name: string
    attribute: string
    kind: 'enum' | 'boolean' | 'string' | 'number'
    label: string
    options?: string[]
    defaultValue: string | boolean | number
    initialValue: string | boolean | number
    isPriority: boolean
    isMixin: boolean
    description?: string
}

export type PlaygroundSetupKind = 'data-table' | 'context-menu' | 'navigation-suite' | 'menu-anchor'

export interface PlaygroundConfig {
    componentName: string
    tagName: string
    innerHtml: string
    wrapperHtml?: string
    defaultStyle?: string
    setupKind?: PlaygroundSetupKind
    initialAttrs: Record<string, string | boolean | number>
    controls: PlaygroundControl[]
    events: string[]
}

interface CuratedPreset {
    tagName?: string
    innerHtml?: string
    wrapperHtml?: string
    defaultStyle?: string
    setupKind?: PlaygroundSetupKind
    initialAttrs?: Record<string, string | boolean | number>
}

const CuratedPresets: Record<string, CuratedPreset> = {
    accordion: {
        initialAttrs: { variant: 'outlined', mode: 'single', connected: true },
        innerHtml: [
            '<mdc-expansion-panel headline="General" supporting-text="Language and region" icon="tune" expanded>',
            '    <p style="margin: 0;">Configure general workspace preferences.</p>',
            '</mdc-expansion-panel>',
            '<mdc-expansion-panel headline="Security" supporting-text="Passkeys and 2FA" icon="security">',
            '    <p style="margin: 0;">Manage active sessions and recovery codes.</p>',
            '</mdc-expansion-panel>',
        ].join('\n'),
    },
    appbar: {
        initialAttrs: { headline: 'Page Title', subtitle: 'Supporting subtitle', alignment: 'start' },
        innerHtml: [
            '<mdc-icon-button slot="leading" aria-label="Back"><mdc-icon>arrow_back</mdc-icon></mdc-icon-button>',
            '<mdc-icon-button slot="trailing" aria-label="Search"><mdc-icon>search</mdc-icon></mdc-icon-button>',
        ].join('\n'),
    },
    avatar: {
        initialAttrs: { name: 'Kai Orion', 'auto-color': true },
    },
    backdrop: {
        initialAttrs: { blurred: true },
        wrapperHtml:
            '<div style="display:flex;align-items:center;gap:12px;">\n  <mdc-button variant="outlined" onclick="this.nextElementSibling.show()"><span>Open Backdrop</span></mdc-button>\n  {ELEMENT}\n</div>',
        innerHtml: '<mdc-loading-indicator></mdc-loading-indicator>',
    },
    badge: {
        initialAttrs: { value: '8' },
    },
    banner: {
        initialAttrs: {
            open: true,
            icon: 'credit_card',
            'primary-action': 'Update',
            'secondary-action': 'Dismiss',
        },
        innerHtml: 'Your subscription payment method requires attention.',
    },
    'bottom-appbar': {
        innerHtml: [
            '<mdc-icon-button aria-label="Menu"><mdc-icon>menu</mdc-icon></mdc-icon-button>',
            '<mdc-icon-button aria-label="Search"><mdc-icon>search</mdc-icon></mdc-icon-button>',
            '<mdc-icon-button aria-label="Favorite"><mdc-icon>favorite</mdc-icon></mdc-icon-button>',
            '<mdc-fab slot="fab" open aria-label="Add"><mdc-icon slot="icon">add</mdc-icon></mdc-fab>',
        ].join('\n'),
    },
    'bottom-sheet': {
        initialAttrs: { variant: 'modal', cancelable: true },
        wrapperHtml:
            '<div style="display:flex;align-items:center;gap:12px;">\n  <mdc-button variant="filled" onclick="this.nextElementSibling.show()"><span>Open Bottom Sheet</span></mdc-button>\n  {ELEMENT}\n</div>',
        innerHtml:
            '<h3 style="margin:0 0 8px;">Bottom Sheet</h3>\n<p style="margin:0;">Press Esc or click the scrim to dismiss.</p>',
    },
    breadcrumbs: {
        initialAttrs: { 'max-items': 4 },
        innerHtml: [
            '<mdc-breadcrumb-item href="#home" icon="home">Home</mdc-breadcrumb-item>',
            '<mdc-breadcrumb-item href="#components">Components</mdc-breadcrumb-item>',
            '<mdc-breadcrumb-item>Breadcrumbs</mdc-breadcrumb-item>',
        ].join('\n'),
    },
    button: {
        initialAttrs: { variant: 'filled', size: 'small', shape: 'round' },
        innerHtml: '<mdc-icon slot="icon">send</mdc-icon>\n<span>Button</span>',
    },
    'button-group': {
        initialAttrs: { variant: 'connected' },
        innerHtml: [
            '<mdc-button variant="outlined"><span>Day</span></mdc-button>',
            '<mdc-button variant="outlined"><span>Week</span></mdc-button>',
            '<mdc-button variant="outlined"><span>Month</span></mdc-button>',
        ].join('\n'),
    },
    card: {
        initialAttrs: { variant: 'outlined', interactive: true },
        defaultStyle: 'padding: 20px; width: min(320px, 100%);',
        innerHtml:
            '<h3 style="margin: 0 0 8px;">Material Card</h3>\n<p style="margin: 0;">Interactive surface container with elevation and shape tokens.</p>',
    },
    carousel: {
        defaultStyle: 'width: 100%; max-width: 560px;',
        innerHtml: [
            '<mdc-carousel-item style="height:160px;background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container);display:grid;place-items:center;border-radius:16px;">Slide 1</mdc-carousel-item>',
            '<mdc-carousel-item style="height:160px;background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container);display:grid;place-items:center;border-radius:16px;">Slide 2</mdc-carousel-item>',
            '<mdc-carousel-item style="height:160px;background:var(--md-sys-color-tertiary-container);color:var(--md-sys-color-on-tertiary-container);display:grid;place-items:center;border-radius:16px;">Slide 3</mdc-carousel-item>',
        ].join('\n'),
    },
    checkbox: {
        initialAttrs: { checked: true },
    },
    chip: {
        initialAttrs: { variant: 'assist', label: 'Assist chip' },
        innerHtml: '<mdc-icon slot="icon">event</mdc-icon>',
    },
    combobox: {
        initialAttrs: { label: 'Fruit', value: 'banana', clearable: true },
        innerHtml: [
            '<mdc-select-option value="apple">Apple</mdc-select-option>',
            '<mdc-select-option value="banana">Banana</mdc-select-option>',
            '<mdc-select-option value="cherry">Cherry</mdc-select-option>',
        ].join('\n'),
    },
    'context-menu': {
        innerHtml:
            '<mdc-card variant="outlined" style="max-width:340px;padding:16px;cursor:context-menu;">Right-click or press Shift+F10</mdc-card>',
        setupKind: 'context-menu',
    },
    'data-table': {
        initialAttrs: { title: 'Nutrition', 'column-menu': true },
        defaultStyle: 'width: 100%;',
        setupKind: 'data-table',
    },
    'date-picker': {
        initialAttrs: { variant: 'modal', 'supporting-text': 'Select date', 'clear-label': 'Clear' },
        wrapperHtml:
            '<div style="display:flex;align-items:center;gap:12px;">\n  <mdc-button variant="filled" onclick="this.nextElementSibling.show()"><span>Open Date Picker</span></mdc-button>\n  {ELEMENT}\n</div>',
    },
    dialog: {
        tagName: 'mdc-basic-dialog',
        wrapperHtml:
            '<div style="display:flex;align-items:center;gap:12px;">\n  <mdc-button variant="filled" onclick="this.nextElementSibling.show()"><span>Open Dialog</span></mdc-button>\n  {ELEMENT}\n</div>',
        innerHtml: [
            '<span slot="headline">Discard draft?</span>',
            '<p slot="content" style="margin:0;">Changes made in this session will not be saved.</p>',
            '<mdc-button slot="actions" variant="text" onclick="this.closest(\'mdc-basic-dialog\').close(\'cancel\')"><span>Cancel</span></mdc-button>',
            '<mdc-button slot="actions" variant="filled" onclick="this.closest(\'mdc-basic-dialog\').close(\'confirm\')"><span>Discard</span></mdc-button>',
        ].join('\n'),
    },
    divider: {
        defaultStyle: 'width: 100%; max-width: 360px;',
    },
    'draggable-modal': {
        initialAttrs: { position: 'absolute', 'boundary-protection': true },
        wrapperHtml:
            '<div style="position:relative;width:320px;height:200px;border:1px dashed var(--md-sys-color-outline-variant);border-radius:12px;overflow:hidden;">\n  {ELEMENT}\n</div>',
        innerHtml:
            '<div style="width:160px;padding:12px;border-radius:12px;background:var(--md-sys-color-surface-container-high);box-shadow:0 2px 8px rgb(0 0 0 / 0.16);"><div data-drag-handle style="cursor:grab;font-weight:600;margin-bottom:4px;">Drag Handle</div><div style="font-size:12px;">Clamped inside box</div></div>',
    },
    elevation: {
        defaultStyle: '--mdc-elevation-level: 3;',
        wrapperHtml:
            '<div style="position:relative;width:120px;height:72px;border-radius:12px;background:var(--md-sys-color-surface-container-low);display:grid;place-items:center;font-size:12px;">\n  {ELEMENT}\n  <span>Elevated Box</span>\n</div>',
    },
    'empty-state': {
        innerHtml: [
            '<mdc-icon slot="illustration" name="search_off" aria-hidden="true"></mdc-icon>',
            '<h3 slot="headline">No matching results</h3>',
            '<p slot="supporting-text">Try adjusting your filters or search query.</p>',
            '<mdc-button slot="actions" variant="filled"><span>Reset filters</span></mdc-button>',
        ].join('\n'),
    },
    'expressive-progress-indicator': {
        initialAttrs: { variant: 'linear', indeterminate: true },
    },
    fab: {
        initialAttrs: { open: true, variant: 'primary', size: 'medium' },
        innerHtml: '<mdc-icon slot="icon">add</mdc-icon>\n<span>Create</span>',
    },
    'fab-menu': {
        defaultStyle: 'margin: 180px 24px 12px 24px;',
        innerHtml: [
            '<mdc-fab-menu-item><mdc-icon slot="icon">edit</mdc-icon>Compose</mdc-fab-menu-item>',
            '<mdc-fab-menu-item><mdc-icon slot="icon">share</mdc-icon>Share</mdc-fab-menu-item>',
            '<mdc-fab-menu-item><mdc-icon slot="icon">bookmark</mdc-icon>Save</mdc-fab-menu-item>',
        ].join('\n'),
    },
    field: {
        initialAttrs: { label: 'Field label', variant: 'filled', populated: true },
        innerHtml: '<input type="text" value="Sample value" aria-label="Field label" style="border:none;outline:none;background:transparent;font:inherit;color:inherit;width:100%;" />',
    },
    'focus-ring': {
        wrapperHtml:
            '<button type="button" style="position:relative;min-height:40px;padding:8px 16px;border-radius:12px;border:1px solid var(--md-sys-color-outline);background:var(--md-sys-color-surface-container-low);color:inherit;cursor:pointer;">\n  <span>Tab or click to focus</span>\n  {ELEMENT}\n</button>',
    },
    icon: {
        innerHtml: 'star',
    },
    'icon-button': {
        initialAttrs: { variant: 'standard' },
        innerHtml: '<mdc-icon>favorite</mdc-icon>',
    },
    'legacy-menu': {
        initialAttrs: { open: false },
        wrapperHtml:
            '<div style="position:relative;display:inline-block;">\n  <mdc-button id="pg-menu-anchor" variant="outlined" onclick="this.nextElementSibling.show()"><span>Open Legacy Menu</span></mdc-button>\n  {ELEMENT}\n</div>',
        innerHtml: [
            '<mdc-legacy-menu-item>Cut</mdc-legacy-menu-item>',
            '<mdc-legacy-menu-item>Copy</mdc-legacy-menu-item>',
            '<mdc-legacy-menu-item>Paste</mdc-legacy-menu-item>',
        ].join('\n'),
        setupKind: 'menu-anchor',
    },
    'legacy-slider': {
        initialAttrs: { value: 50, min: 0, max: 100 },
    },
    list: {
        defaultStyle: 'width: 100%; max-width: 360px;',
        innerHtml: [
            '<mdc-list-item><mdc-icon slot="start">inbox</mdc-icon>Inbox</mdc-list-item>',
            '<mdc-list-item><mdc-icon slot="start">send</mdc-icon>Sent</mdc-list-item>',
            '<mdc-list-item><mdc-icon slot="start">drafts</mdc-icon>Drafts</mdc-list-item>',
        ].join('\n'),
    },
    'loading-indicator': {
        initialAttrs: { variant: 'default' },
    },
    menu: {
        wrapperHtml:
            '<div style="position:relative;display:inline-block;">\n  <mdc-button id="pg-menu-anchor" variant="outlined" onclick="this.nextElementSibling.show()"><span>Open Menu</span></mdc-button>\n  {ELEMENT}\n</div>',
        innerHtml: [
            '<mdc-menu-item><mdc-icon slot="leading-icon">edit</mdc-icon>Rename</mdc-menu-item>',
            '<mdc-menu-item><mdc-icon slot="leading-icon">content_copy</mdc-icon>Duplicate</mdc-menu-item>',
            '<mdc-menu-item><mdc-icon slot="leading-icon">delete</mdc-icon>Delete</mdc-menu-item>',
        ].join('\n'),
        setupKind: 'menu-anchor',
    },
    'navigation-bar': {
        initialAttrs: { open: true },
        defaultStyle: 'width: 100%; max-width: 480px;',
        innerHtml: [
            '<mdc-navigation-tab name="pg-nav" value="/home" checked label="Home"><mdc-icon slot="inactive-icon">home</mdc-icon><mdc-icon slot="active-icon" filled>home</mdc-icon></mdc-navigation-tab>',
            '<mdc-navigation-tab name="pg-nav" value="/explore" label="Explore"><mdc-icon slot="inactive-icon">explore</mdc-icon><mdc-icon slot="active-icon" filled>explore</mdc-icon></mdc-navigation-tab>',
            '<mdc-navigation-tab name="pg-nav" value="/saved" label="Saved"><mdc-icon slot="inactive-icon">bookmark</mdc-icon><mdc-icon slot="active-icon" filled>bookmark</mdc-icon></mdc-navigation-tab>',
        ].join('\n'),
    },
    'navigation-drawer': {
        initialAttrs: { variant: 'standard', open: true, headline: 'Mail' },
        defaultStyle: 'height: 260px;',
        innerHtml: [
            '<mdc-navigation-tab name="pg-drawer" value="/inbox" checked label="Inbox"><mdc-icon slot="inactive-icon">inbox</mdc-icon><mdc-icon slot="active-icon" filled>inbox</mdc-icon></mdc-navigation-tab>',
            '<mdc-navigation-tab name="pg-drawer" value="/outbox" label="Outbox"><mdc-icon slot="inactive-icon">send</mdc-icon><mdc-icon slot="active-icon" filled>send</mdc-icon></mdc-navigation-tab>',
        ].join('\n'),
    },
    'navigation-rail': {
        initialAttrs: { variant: 'collapsed' },
        defaultStyle: 'height: 300px;',
        innerHtml: [
            '<mdc-navigation-tab name="pg-rail" value="/home" checked label="Home"><mdc-icon slot="inactive-icon">home</mdc-icon><mdc-icon slot="active-icon" filled>home</mdc-icon></mdc-navigation-tab>',
            '<mdc-navigation-tab name="pg-rail" value="/search" label="Search"><mdc-icon slot="inactive-icon">search</mdc-icon><mdc-icon slot="active-icon" filled>search</mdc-icon></mdc-navigation-tab>',
        ].join('\n'),
    },
    'navigation-suite': {
        defaultStyle: 'width: 100%; min-height: 240px; border: 1px solid var(--md-sys-color-outline-variant);',
        setupKind: 'navigation-suite',
        innerHtml: '<div style="padding:16px;">Navigation suite content area</div>',
    },
    'navigation-tab': {
        initialAttrs: { name: 'pg-tab', value: '/inbox', label: 'Inbox', badge: '3', checked: true },
        innerHtml:
            '<mdc-icon slot="inactive-icon">inbox</mdc-icon>\n<mdc-icon slot="active-icon" filled>inbox</mdc-icon>',
    },
    'number-field': {
        initialAttrs: { label: 'Quantity', value: '2', min: 0, max: 20, step: 1 },
    },
    'on-this-page': {
        initialAttrs: { caption: 'On this page', headline: 'Overview' },
        innerHtml: [
            '<mdc-on-this-page-item href="#overview" active>Overview</mdc-on-this-page-item>',
            '<mdc-on-this-page-item href="#variants">Variants</mdc-on-this-page-item>',
            '<mdc-on-this-page-item href="#tokens">Tokens</mdc-on-this-page-item>',
        ].join('\n'),
    },
    'otp-input': {
        initialAttrs: { 'aria-label': 'Verification code', length: 6 },
        slotContent: [
            '<div style="display:flex;align-items:center;gap:8px;">',
            '  <div data-otp-slot style="display:grid;place-items:center;inline-size:44px;block-size:52px;border:1px solid var(--md-sys-color-outline,#79747e);border-radius:12px;font-size:20px;font-weight:500;"></div>',
            '  <div data-otp-slot style="display:grid;place-items:center;inline-size:44px;block-size:52px;border:1px solid var(--md-sys-color-outline,#79747e);border-radius:12px;font-size:20px;font-weight:500;"></div>',
            '  <div data-otp-slot style="display:grid;place-items:center;inline-size:44px;block-size:52px;border:1px solid var(--md-sys-color-outline,#79747e);border-radius:12px;font-size:20px;font-weight:500;"></div>',
            '  <span aria-hidden="true">-</span>',
            '  <div data-otp-slot style="display:grid;place-items:center;inline-size:44px;block-size:52px;border:1px solid var(--md-sys-color-outline,#79747e);border-radius:12px;font-size:20px;font-weight:500;"></div>',
            '  <div data-otp-slot style="display:grid;place-items:center;inline-size:44px;block-size:52px;border:1px solid var(--md-sys-color-outline,#79747e);border-radius:12px;font-size:20px;font-weight:500;"></div>',
            '  <div data-otp-slot style="display:grid;place-items:center;inline-size:44px;block-size:52px;border:1px solid var(--md-sys-color-outline,#79747e);border-radius:12px;font-size:20px;font-weight:500;"></div>',
            '</div>',
        ].join('\n'),
    },
    pagination: {
        initialAttrs: { variant: 'dots', page: 1, 'total-pages': 5 },
    },
    'pane-scaffold': {
        defaultStyle: 'width: 100%; height: 260px; border: 1px solid var(--md-sys-color-outline-variant);',
        innerHtml: [
            '<div slot="primary" style="padding:16px;">Primary pane</div>',
            '<div slot="secondary" style="padding:16px;">Supporting pane</div>',
        ].join('\n'),
    },
    popover: {
        initialAttrs: { placement: 'bottom-start', arrow: true },
        innerHtml: [
            '<mdc-button slot="trigger" variant="filled"><span>Toggle Popover</span></mdc-button>',
            '<span slot="header">Popover Header</span>',
            '<p style="margin:0;">Anchored popover content.</p>',
        ].join('\n'),
    },
    'popup-controller': {
        innerHtml: [
            '<mdc-button slot="trigger" variant="filled"><span>Toggle Popup</span></mdc-button>',
            '<div slot="surface" style="padding:12px 16px;border-radius:12px;background:var(--md-sys-color-surface-container);box-shadow:0 2px 8px rgb(0 0 0 / 0.16);">Popup surface content</div>',
        ].join('\n'),
    },
    'progress-indicator': {
        initialAttrs: { variant: 'linear', indeterminate: true },
    },
    'pull-to-refresh': {
        initialAttrs: { indicator: 'expressive' },
        defaultStyle: 'width: 100%; height: 220px; border: 1px solid var(--md-sys-color-outline-variant); border-radius: 12px;',
        innerHtml: '<div style="padding:16px;">Pull down inside this container to trigger refresh.</div>',
    },
    'radio-button': {
        initialAttrs: { name: 'pg-radio', value: 'a', checked: true },
    },
    rating: {
        initialAttrs: { label: 'Rating', value: 3.5, 'allow-half': true },
    },
    ripple: {
        wrapperHtml:
            '<div tabindex="0" style="position:relative;width:140px;height:64px;border-radius:12px;border:1px solid var(--md-sys-color-outline);display:grid;place-items:center;cursor:pointer;user-select:none;">\n  {ELEMENT}\n  <span>Click or focus</span>\n</div>',
    },
    scaffold: {
        defaultStyle: 'width: 100%; height: 300px; border: 1px solid var(--md-sys-color-outline-variant);',
        innerHtml: [
            '<mdc-appbar slot="appbar" headline="Scaffold"></mdc-appbar>',
            '<div style="padding:16px;">Main content region</div>',
        ].join('\n'),
    },
    search: {
        tagName: 'mdc-search-bar',
        initialAttrs: { 'supporting-text': 'Search components' },
    },
    'segmented-button': {
        tagName: 'mdc-segmented-button-set',
        innerHtml: [
            '<mdc-segmented-button>Day</mdc-segmented-button>',
            '<mdc-segmented-button selected>Week</mdc-segmented-button>',
            '<mdc-segmented-button>Month</mdc-segmented-button>',
        ].join('\n'),
    },
    select: {
        initialAttrs: { label: 'Country', value: 'us', clearable: true },
        innerHtml: [
            '<mdc-select-option value="cn">China</mdc-select-option>',
            '<mdc-select-option value="de">Germany</mdc-select-option>',
            '<mdc-select-option value="us">United States</mdc-select-option>',
        ].join('\n'),
    },
    shape: {
        initialAttrs: { variant: 'filled', color: 'primary', size: 'large', autoplay: true },
    },
    'side-sheet': {
        initialAttrs: { variant: 'modal' },
        wrapperHtml:
            '<div style="display:flex;align-items:center;gap:12px;">\n  <mdc-button variant="filled" onclick="this.nextElementSibling.show()"><span>Open Side Sheet</span></mdc-button>\n  {ELEMENT}\n</div>',
        innerHtml: [
            '<span slot="headline">Details</span>',
            '<p style="margin:0;">Side sheet body content.</p>',
            '<mdc-button slot="actions" variant="text" onclick="this.closest(\'mdc-side-sheet\').close(\'cancel\')"><span>Close</span></mdc-button>',
        ].join('\n'),
    },
    skeleton: {
        initialAttrs: { variant: 'rounded', animation: 'pulse', height: '56px' },
        defaultStyle: 'width: 100%; max-width: 320px;',
    },
    slider: {
        initialAttrs: { value: 40, min: 0, max: 100, labeled: true },
        defaultStyle: 'width: 100%; max-width: 360px;',
    },
    snackbar: {
        initialAttrs: { message: 'Changes saved', 'action-label': 'Undo', open: true },
    },
    'split-button': {
        initialAttrs: { variant: 'filled', size: 'small' },
        innerHtml: 'Save\n<mdc-icon slot="trailing-icon">arrow_drop_down</mdc-icon>',
    },
    stepper: {
        initialAttrs: { linear: true, 'active-step-index': 0 },
        defaultStyle: 'width: 100%;',
        innerHtml: [
            '<mdc-step label="Cart" completed></mdc-step>',
            '<div slot="step-content-0">Your cart items are ready.</div>',
            '<mdc-step label="Shipping"></mdc-step>',
            '<div slot="step-content-1">Select a delivery address.</div>',
            '<mdc-step label="Payment"></mdc-step>',
            '<div slot="step-content-2">Confirm payment method.</div>',
        ].join('\n'),
    },
    switch: {
        initialAttrs: { selected: true },
    },
    tabs: {
        initialAttrs: { variant: 'primary', 'active-tab-index': 0, label: 'Sections' },
        defaultStyle: 'width: 100%;',
        innerHtml: [
            '<mdc-tab><mdc-icon slot="icon">flight</mdc-icon><span>Flights</span></mdc-tab>',
            '<mdc-tab><mdc-icon slot="icon">hotel</mdc-icon><span>Hotels</span></mdc-tab>',
            '<mdc-tab><mdc-icon slot="icon">explore</mdc-icon><span>Explore</span></mdc-tab>',
        ].join('\n'),
    },
    'text-field': {
        initialAttrs: { label: 'Email', placeholder: 'name@example.com', clearable: true },
    },
    'time-picker': {
        initialAttrs: { variant: 'dial', headline: 'Select time' },
        wrapperHtml:
            '<div style="display:flex;align-items:center;gap:12px;">\n  <mdc-button variant="filled" onclick="this.nextElementSibling.show()"><span>Open Time Picker</span></mdc-button>\n  {ELEMENT}\n</div>',
    },
    toolbar: {
        tagName: 'mdc-docked-toolbar',
        initialAttrs: { variant: 'standard' },
        innerHtml: [
            '<mdc-icon-button aria-label="Add"><mdc-icon>add</mdc-icon></mdc-icon-button>',
            '<mdc-icon-button aria-label="Edit"><mdc-icon>edit</mdc-icon></mdc-icon-button>',
            '<mdc-icon-button aria-label="Share"><mdc-icon>share</mdc-icon></mdc-icon-button>',
        ].join('\n'),
    },
    tooltip: {
        initialAttrs: { open: true },
        wrapperHtml:
            '<div style="position:relative;padding:36px 24px;display:inline-flex;align-items:center;">\n  {ELEMENT}\n</div>',
        innerHtml: 'Tooltip label',
    },
    'tooltip-box': {
        initialAttrs: { placement: 'top', caret: true },
        wrapperHtml: '<div style="padding:36px 24px;">\n  {ELEMENT}\n</div>',
        innerHtml: [
            '<mdc-button variant="outlined"><span>Hover or focus me</span></mdc-button>',
            '<mdc-tooltip slot="tooltip">Add to favorites</mdc-tooltip>',
        ].join('\n'),
    },
    'tree-view': {
        defaultStyle: 'width: 100%; max-width: 320px;',
        innerHtml: [
            '<mdc-tree-item value="inbox" label="Inbox" expanded>',
            '    <mdc-tree-item value="invoice" label="Invoice"></mdc-tree-item>',
            '    <mdc-tree-item value="receipt" label="Receipt"></mdc-tree-item>',
            '</mdc-tree-item>',
            '<mdc-tree-item value="sent" label="Sent"></mdc-tree-item>',
        ].join('\n'),
    },
    typography: {
        initialAttrs: { variant: 'headline-medium', block: true },
        innerHtml: 'Material Design 3 Typography',
    },
    'wavy-progress-indicator': {
        initialAttrs: { variant: 'linear', indeterminate: true },
    },
}

const PriorityPropOrder = [
    'variant',
    'size',
    'shape',
    'mode',
    'type',
    'disabled',
    'checked',
    'defaultChecked',
    'selected',
    'defaultSelected',
    'open',
    'extended',
    'required',
    'readonly',
    'clearable',
    'indeterminate',
    'elevated',
    'outlined',
    'label',
    'headline',
    'supportingText',
    'placeholder',
    'value',
]

function camelToKebab(value: string): string {
    return value.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`)
}

function humanizePropName(name: string): string {
    return name
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/[-_]/g, ' ')
        .replace(/^./, (ch) => ch.toUpperCase())
}

function parseDefaultLiteral(
    rawDefault: string | undefined,
    kind: PlaygroundControl['kind'],
): string | boolean | number {
    const trimmed = rawDefault?.trim() ?? ''
    if (kind === 'boolean') {
        return trimmed === 'true'
    }
    if (kind === 'number') {
        const parsed = Number(trimmed)
        return Number.isFinite(parsed) ? parsed : 0
    }
    if ((trimmed.startsWith("'") && trimmed.endsWith("'")) || (trimmed.startsWith('"') && trimmed.endsWith('"'))) {
        return trimmed.slice(1, -1)
    }
    if (!trimmed || trimmed === 'undefined' || trimmed === 'null') {
        return ''
    }
    return trimmed
}

function classifyPropertyControl(
    prop: CemPropertyDoc,
    initialAttrs: Record<string, string | boolean | number>,
): PlaygroundControl | null {
    // Skip complex/DOM-ref/array/object properties that cannot be edited via simple controls.
    const t = prop.type.trim()
    if (
        t.includes('[]') ||
        t.includes('=>') ||
        t.includes('Element') ||
        t.includes('HTMLElement') ||
        t.includes('Record<') ||
        t.includes('ReadonlyArray') ||
        t.includes('Array<') ||
        t.includes('Map<') ||
        t.includes('Set<') ||
        t === 'unknown' ||
        t === 'object' ||
        t === 'Date' ||
        t === 'Date | null'
    ) {
        return null
    }

    // Require an attribute name (or known boolean/string attributes that map 1:1).
    const attribute = prop.attribute || camelToKebab(prop.name)
    if (!attribute) return null

    let kind: PlaygroundControl['kind'] | null = null
    let options: string[] | undefined

    if (prop.enumValues && prop.enumValues.length >= 2) {
        kind = 'enum'
        options = prop.enumValues
    } else if (t === 'boolean' || t === 'boolean | undefined') {
        kind = 'boolean'
    } else if (t === 'number' || t === 'number | undefined') {
        kind = 'number'
    } else if (t === 'string' || t === 'string | undefined' || t === 'string | null') {
        kind = 'string'
    }

    if (!kind) return null

    const defaultValue = parseDefaultLiteral(prop.default, kind)
    const hasInitial = Object.prototype.hasOwnProperty.call(initialAttrs, attribute)
    let initialValue = hasInitial ? initialAttrs[attribute] : defaultValue
    if (kind === 'enum' && options && (initialValue === '' || initialValue === undefined)) {
        initialValue = options[0]
    }

    const priorityIndex = PriorityPropOrder.indexOf(prop.name)
    return {
        name: prop.name,
        attribute,
        kind,
        label: humanizePropName(prop.name),
        options,
        defaultValue,
        initialValue,
        isPriority: priorityIndex !== -1,
        isMixin: prop.isMixin,
        description: prop.description,
    }
}

function extractFallbackMarkup(
    tagName: string,
    demoHtmls: string[],
    label: string,
): { innerHtml: string; initialAttrs: Record<string, string | boolean | number> } {
    const openRe = new RegExp(`<${tagName}(\\s[^>]*)?>([\\s\\S]*?)</${tagName}>`, 'i')
    for (const html of demoHtmls) {
        const match = openRe.exec(html)
        if (!match) continue
        const attrsText = match[1] ?? ''
        const innerHtml = (match[2] ?? '').trim()
        const initialAttrs: Record<string, string | boolean | number> = {}
        const attrRe = /([a-zA-Z0-9_-]+)(?:="([^"]*)"|='([^']*)')?/g
        for (const attrMatch of attrsText.matchAll(attrRe)) {
            const name = attrMatch[1]
            if (!name || name === 'id' || name === 'class' || name === 'style') continue
            const val = attrMatch[2] ?? attrMatch[3]
            initialAttrs[name] = val === undefined ? true : val
        }
        return { innerHtml, initialAttrs }
    }
    return { innerHtml: label, initialAttrs: {} }
}

export function buildPlaygroundConfig(
    componentName: string,
    label: string,
    tags: CemTagDoc[],
    demoHtmls: string[],
): PlaygroundConfig | null {
    const curated = CuratedPresets[componentName]
    const targetTagName = curated?.tagName
    const tagDoc =
        (targetTagName ? tags.find((t) => t.tagName === targetTagName) : undefined) ??
        tags.find((t) => t.isPrimary) ??
        tags[0]

    if (!tagDoc) return null

    const fallback = extractFallbackMarkup(tagDoc.tagName, demoHtmls, label)
    const initialAttrs: Record<string, string | boolean | number> = {
        ...(curated?.initialAttrs ?? fallback.initialAttrs),
    }

    const controls: PlaygroundControl[] = []
    for (const prop of tagDoc.properties) {
        // Avoid duplicating `locale` / `dir` since environment controls manage them directly.
        if (prop.name === 'locale' || prop.name === 'dir') continue
        const control = classifyPropertyControl(prop, initialAttrs)
        if (control) controls.push(control)
    }

    controls.sort((a, b) => {
        const pa = PriorityPropOrder.indexOf(a.name)
        const pb = PriorityPropOrder.indexOf(b.name)
        if (pa !== -1 && pb !== -1) return pa - pb
        if (pa !== -1) return -1
        if (pb !== -1) return 1
        if (a.isMixin !== b.isMixin) return a.isMixin ? 1 : -1
        const kindWeight = (k: PlaygroundControl['kind']) => (k === 'enum' ? 0 : k === 'boolean' ? 1 : 2)
        const kw = kindWeight(a.kind) - kindWeight(b.kind)
        if (kw !== 0) return kw
        return a.name.localeCompare(b.name)
    })

    return {
        componentName,
        tagName: tagDoc.tagName,
        innerHtml: curated?.innerHtml ?? fallback.innerHtml,
        wrapperHtml: curated?.wrapperHtml,
        defaultStyle: curated?.defaultStyle,
        setupKind: curated?.setupKind,
        initialAttrs,
        controls,
        events: tagDoc.events.map((ev) => ev.name),
    }
}
