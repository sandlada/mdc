/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

export interface ComponentFixtureEntry {
    tag: string
    selector: string
    markup: string
    /** Whether the element itself has non-zero bounding box by default. */
    visibleByDefault?: boolean
}

export interface ComponentGroup {
    name: string
    entries: ComponentFixtureEntry[]
}

export const MediaComponentGroups: ComponentGroup[] = [
    {
        name: 'buttons-and-actions',
        entries: [
            {
                tag: 'mdc-button',
                selector: '#btn-default',
                markup: `<mdc-button id="btn-default" variant="outlined">Action</mdc-button>`,
            },
            {
                tag: 'mdc-toggle-button',
                selector: '#toggle-btn-default',
                markup: `<mdc-toggle-button id="toggle-btn-default" variant="outlined">Toggle</mdc-toggle-button>`,
            },
            {
                tag: 'mdc-button-group',
                selector: '#btn-group',
                markup: `<mdc-button-group id="btn-group"><mdc-button>One</mdc-button><mdc-button>Two</mdc-button></mdc-button-group>`,
            },
            {
                tag: 'mdc-icon-button',
                selector: '#icon-btn-default',
                markup: `<mdc-icon-button id="icon-btn-default" variant="outlined" aria-label="Favorite"><mdc-icon>favorite</mdc-icon></mdc-icon-button>`,
            },
            {
                tag: 'mdc-toggle-icon-button',
                selector: '#toggle-icon-btn',
                markup: `<mdc-toggle-icon-button id="toggle-icon-btn" variant="outlined" aria-label="Star"><mdc-icon>star</mdc-icon></mdc-toggle-icon-button>`,
            },
            {
                tag: 'mdc-fab',
                selector: '#fab-default',
                markup: `<mdc-fab id="fab-default" show aria-label="Add"><mdc-icon slot="icon">add</mdc-icon></mdc-fab>`,
            },
            {
                tag: 'mdc-fab-menu',
                selector: '#fab-menu-default',
                markup: `<mdc-fab-menu id="fab-menu-default" aria-label="Actions"><mdc-fab-menu-item>Edit</mdc-fab-menu-item></mdc-fab-menu>`,
            },
            {
                tag: 'mdc-fab-menu-item',
                selector: '#fab-menu-item-standalone',
                markup: `<mdc-fab-menu-item id="fab-menu-item-standalone">Share</mdc-fab-menu-item>`,
            },
            {
                tag: 'mdc-segmented-button-set',
                selector: '#seg-set',
                markup: `<mdc-segmented-button-set id="seg-set"><mdc-segmented-button id="seg-btn">Day</mdc-segmented-button><mdc-segmented-button selected>Week</mdc-segmented-button></mdc-segmented-button-set>`,
            },
            {
                tag: 'mdc-segmented-button',
                selector: '#seg-btn',
                markup: ``,
            },
            {
                tag: 'mdc-split-button',
                selector: '#split-btn',
                markup: `<mdc-split-button id="split-btn">Save</mdc-split-button>`,
            },
        ],
    },
    {
        name: 'selection-and-inputs',
        entries: [
            {
                tag: 'mdc-checkbox',
                selector: '#cb-default',
                markup: `<mdc-checkbox id="cb-default" aria-label="Accept"></mdc-checkbox>`,
            },
            {
                tag: 'mdc-radio-button',
                selector: '#rb-default',
                markup: `<mdc-radio-button id="rb-default" name="opt" value="1" aria-label="Option 1"></mdc-radio-button>`,
            },
            {
                tag: 'mdc-switch',
                selector: '#sw-default',
                markup: `<mdc-switch id="sw-default" aria-label="Enable"></mdc-switch>`,
            },
            {
                tag: 'mdc-slider',
                selector: '#sl-default',
                markup: `<mdc-slider id="sl-default" value="50" aria-label="Volume"></mdc-slider>`,
            },
            {
                tag: 'mdc-legacy-slider',
                selector: '#lsl-default',
                markup: `<mdc-legacy-slider id="lsl-default" value="40" aria-label="Legacy"></mdc-legacy-slider>`,
            },
            {
                tag: 'mdc-field',
                selector: '#fld-default',
                markup: `<mdc-field id="fld-default" label="Name" variant="outlined"><input aria-label="Name" /></mdc-field>`,
            },
            {
                tag: 'mdc-text-field',
                selector: '#tf-default',
                markup: `<mdc-text-field id="tf-default" label="Email" variant="outlined"></mdc-text-field>`,
            },
            {
                tag: 'mdc-select',
                selector: '#sel-default',
                markup: `<mdc-select id="sel-default" label="Fruit"><mdc-select-option id="sel-opt" value="apple">Apple</mdc-select-option></mdc-select>`,
            },
            {
                tag: 'mdc-select-option',
                selector: '#sel-opt',
                markup: ``,
                visibleByDefault: false,
            },
            {
                tag: 'mdc-chip-set',
                selector: '#chip-set',
                markup: `<mdc-chip-set id="chip-set"><mdc-chip id="chip-default" label="Filter"></mdc-chip></mdc-chip-set>`,
            },
            {
                tag: 'mdc-chip',
                selector: '#chip-default',
                markup: ``,
            },
            {
                tag: 'mdc-search-bar',
                selector: '#search-bar',
                markup: `<mdc-search-bar id="search-bar" placeholder="Search"></mdc-search-bar>`,
            },
            {
                tag: 'mdc-search-view',
                selector: '#search-view',
                markup: `<mdc-search-view id="search-view" open placeholder="Search view"><div>Result</div></mdc-search-view>`,
            },
            {
                tag: 'mdc-date-picker',
                selector: '#date-picker',
                markup: `<mdc-date-picker id="date-picker" variant="docked" open></mdc-date-picker>`,
            },
            {
                tag: 'mdc-time-picker',
                selector: '#time-picker',
                markup: `<mdc-time-picker id="time-picker" open></mdc-time-picker>`,
                visibleByDefault: false,
            },
        ],
    },
    {
        name: 'navigation-and-layout',
        entries: [
            {
                tag: 'mdc-appbar',
                selector: '#appbar',
                markup: `<mdc-appbar id="appbar"><span slot="title">Title</span></mdc-appbar>`,
            },
            {
                tag: 'mdc-bottom-appbar',
                selector: '#bottom-appbar',
                markup: `<mdc-bottom-appbar id="bottom-appbar"><mdc-icon-button aria-label="Menu"><mdc-icon>menu</mdc-icon></mdc-icon-button></mdc-bottom-appbar>`,
            },
            {
                tag: 'mdc-breadcrumbs',
                selector: '#breadcrumbs',
                markup: `<mdc-breadcrumbs id="breadcrumbs"><mdc-breadcrumb-item id="bc-item" href="#">Home</mdc-breadcrumb-item><mdc-breadcrumb-item>Page</mdc-breadcrumb-item></mdc-breadcrumbs>`,
            },
            {
                tag: 'mdc-breadcrumb-item',
                selector: '#bc-item',
                markup: ``,
            },
            {
                tag: 'mdc-navigation-bar',
                selector: '#nav-bar',
                markup: `<mdc-navigation-bar id="nav-bar"><mdc-navigation-tab id="nav-tab" label="Home" active><mdc-icon slot="icon">home</mdc-icon></mdc-navigation-tab></mdc-navigation-bar>`,
            },
            {
                tag: 'mdc-navigation-tab',
                selector: '#nav-tab',
                markup: ``,
            },
            {
                tag: 'mdc-navigation-rail',
                selector: '#nav-rail',
                markup: `<mdc-navigation-rail id="nav-rail" expanded><mdc-navigation-rail-section id="nav-rail-sec"><mdc-navigation-rail-section-header id="nav-rail-hdr">Main</mdc-navigation-rail-section-header><mdc-navigation-tab label="Inbox"><mdc-icon slot="icon">inbox</mdc-icon></mdc-navigation-tab></mdc-navigation-rail-section></mdc-navigation-rail>`,
            },
            {
                tag: 'mdc-navigation-rail-section',
                selector: '#nav-rail-sec',
                markup: ``,
            },
            {
                tag: 'mdc-navigation-rail-section-header',
                selector: '#nav-rail-hdr',
                markup: ``,
                visibleByDefault: false,
            },
            {
                tag: 'mdc-navigation-drawer',
                selector: '#nav-drawer',
                markup: `<mdc-navigation-drawer id="nav-drawer" open><div>Drawer</div></mdc-navigation-drawer>`,
            },
            {
                tag: 'mdc-tabs',
                selector: '#tabs',
                markup: `<mdc-tabs id="tabs" active-tab-index="0"><mdc-tab id="tab-item">Tab 1</mdc-tab><mdc-tab>Tab 2</mdc-tab></mdc-tabs>`,
            },
            {
                tag: 'mdc-tab',
                selector: '#tab-item',
                markup: ``,
            },
            {
                tag: 'mdc-pagination',
                selector: '#pagination',
                markup: `<mdc-pagination id="pagination" total="50" page-size="10" page="1"></mdc-pagination>`,
            },
            {
                tag: 'mdc-on-this-page',
                selector: '#otp',
                markup: `<mdc-on-this-page id="otp"><mdc-on-this-page-item id="otp-item" href="#sec" active>Section</mdc-on-this-page-item></mdc-on-this-page>`,
            },
            {
                tag: 'mdc-on-this-page-item',
                selector: '#otp-item',
                markup: ``,
            },
            {
                tag: 'mdc-docked-toolbar',
                selector: '#docked-toolbar',
                markup: `<mdc-docked-toolbar id="docked-toolbar"><mdc-docked-toolbar-action id="docked-action" label="Edit"><mdc-icon slot="icon">edit</mdc-icon></mdc-docked-toolbar-action></mdc-docked-toolbar>`,
            },
            {
                tag: 'mdc-docked-toolbar-action',
                selector: '#docked-action',
                markup: ``,
            },
            {
                tag: 'mdc-floating-toolbar',
                selector: '#floating-toolbar',
                markup: `<mdc-floating-toolbar id="floating-toolbar"><mdc-icon-button aria-label="Share"><mdc-icon>share</mdc-icon></mdc-icon-button></mdc-floating-toolbar>`,
            },
            {
                tag: 'mdc-pane-scaffold',
                selector: '#pane-scaffold',
                markup: `<mdc-pane-scaffold id="pane-scaffold" style="height: 120px;"><div>Pane</div></mdc-pane-scaffold>`,
            },
            {
                tag: 'mdc-scaffold',
                selector: '#scaffold',
                markup: `<mdc-scaffold id="scaffold" style="height: 120px;"><div>Scaffold</div></mdc-scaffold>`,
            },
        ],
    },
    {
        name: 'containers-and-display',
        entries: [
            {
                tag: 'mdc-accordion',
                selector: '#accordion',
                markup: `<mdc-accordion id="accordion"><mdc-expansion-panel id="exp-panel" open><span slot="header">Panel</span><div>Body</div></mdc-expansion-panel></mdc-accordion>`,
            },
            {
                tag: 'mdc-expansion-panel',
                selector: '#exp-panel',
                markup: ``,
            },
            {
                tag: 'mdc-avatar',
                selector: '#avatar',
                markup: `<mdc-avatar id="avatar" initials="AB"></mdc-avatar>`,
            },
            {
                tag: 'mdc-avatar-group',
                selector: '#avatar-group',
                markup: `<mdc-avatar-group id="avatar-group"><mdc-avatar initials="A"></mdc-avatar><mdc-avatar initials="B"></mdc-avatar></mdc-avatar-group>`,
            },
            {
                tag: 'mdc-badge',
                selector: '#badge',
                markup: `<mdc-badge id="badge" value="3"></mdc-badge>`,
            },
            {
                tag: 'mdc-banner',
                selector: '#banner',
                markup: `<mdc-banner id="banner" open>Notice<mdc-button slot="action">OK</mdc-button></mdc-banner>`,
            },
            {
                tag: 'mdc-card',
                selector: '#card',
                markup: `<mdc-card id="card" variant="outlined" style="width: 120px; height: 80px;">Card</mdc-card>`,
            },
            {
                tag: 'mdc-carousel',
                selector: '#carousel',
                markup: `<mdc-carousel id="carousel" style="width: 240px; height: 120px;"><mdc-carousel-item id="carousel-item">Slide 1</mdc-carousel-item></mdc-carousel>`,
            },
            {
                tag: 'mdc-carousel-item',
                selector: '#carousel-item',
                markup: ``,
            },
            {
                tag: 'mdc-data-table',
                selector: '#data-table',
                markup: `<mdc-data-table id="data-table"><table><thead><tr><th>Col</th></tr></thead><tbody><tr><td>Val</td></tr></tbody></table></mdc-data-table>`,
            },
            {
                tag: 'mdc-divider',
                selector: '#divider',
                markup: `<mdc-divider id="divider"></mdc-divider>`,
            },
            {
                tag: 'mdc-empty-state',
                selector: '#empty-state',
                markup: `<mdc-empty-state id="empty-state" headline="Empty"></mdc-empty-state>`,
            },
            {
                tag: 'mdc-icon',
                selector: '#icon',
                markup: `<mdc-icon id="icon">home</mdc-icon>`,
            },
            {
                tag: 'mdc-list',
                selector: '#list',
                markup: `<mdc-list id="list"><mdc-list-item id="list-item">Item 1</mdc-list-item></mdc-list>`,
            },
            {
                tag: 'mdc-list-item',
                selector: '#list-item',
                markup: ``,
            },
            {
                tag: 'mdc-pull-to-refresh',
                selector: '#ptr',
                markup: `<mdc-pull-to-refresh id="ptr" style="height: 80px;"><div>Content</div></mdc-pull-to-refresh>`,
            },
            {
                tag: 'mdc-shape',
                selector: '#shape',
                markup: `<mdc-shape id="shape" style="width: 48px; height: 48px;"></mdc-shape>`,
            },
            {
                tag: 'mdc-typography',
                selector: '#typo',
                markup: `<mdc-typography id="typo" variant="body-medium">Text</mdc-typography>`,
            },
        ],
    },
    {
        name: 'progress-and-primitives',
        entries: [
            {
                tag: 'mdc-progress-indicator',
                selector: '#prog',
                markup: `<mdc-progress-indicator id="prog" value="0.5"></mdc-progress-indicator>`,
            },
            {
                tag: 'mdc-expressive-progress-indicator',
                selector: '#exp-prog',
                markup: `<mdc-expressive-progress-indicator id="exp-prog" value="0.5"></mdc-expressive-progress-indicator>`,
            },
            {
                tag: 'mdc-wavy-progress-indicator',
                selector: '#wavy-prog',
                markup: `<mdc-wavy-progress-indicator id="wavy-prog" value="0.5"></mdc-wavy-progress-indicator>`,
            },
            {
                tag: 'mdc-loading-indicator',
                selector: '#loading-ind',
                markup: `<mdc-loading-indicator id="loading-ind"></mdc-loading-indicator>`,
            },
            {
                tag: 'mdc-skeleton-group',
                selector: '#skel-group',
                markup: `<mdc-skeleton-group id="skel-group" loading style="display: block; width: 120px; height: 24px;"><mdc-skeleton id="skel" active style="width: 100px; height: 20px;"></mdc-skeleton></mdc-skeleton-group>`,
            },
            {
                tag: 'mdc-skeleton',
                selector: '#skel',
                markup: ``,
            },
            {
                tag: 'mdc-elevation',
                selector: '#elev',
                markup: `<div style="position: relative; width: 48px; height: 48px;"><mdc-elevation id="elev" level="2"></mdc-elevation></div>`,
            },
            {
                tag: 'mdc-focus-ring',
                selector: '#fring',
                markup: `<div style="position: relative; width: 48px; height: 48px;"><mdc-focus-ring id="fring" visible></mdc-focus-ring></div>`,
                visibleByDefault: false,
            },
            {
                tag: 'mdc-ripple',
                selector: '#ripple',
                markup: `<div style="position: relative; width: 48px; height: 48px;"><mdc-ripple id="ripple"></mdc-ripple></div>`,
                visibleByDefault: false,
            },
            {
                tag: 'mdc-backdrop',
                selector: '#backdrop',
                markup: `<mdc-backdrop id="backdrop" visible style="position: relative; width: 48px; height: 48px;"></mdc-backdrop>`,
                visibleByDefault: false,
            },
        ],
    },
    {
        name: 'overlays-and-menus',
        entries: [
            {
                tag: 'mdc-basic-dialog',
                selector: '#basic-dialog',
                markup: `<mdc-basic-dialog id="basic-dialog" open><span slot="headline">Dialog</span><div slot="content">Body</div></mdc-basic-dialog>`,
            },
            {
                tag: 'mdc-fullscreen-dialog',
                selector: '#fs-dialog',
                markup: `<mdc-fullscreen-dialog id="fs-dialog" open><span slot="headline">Fullscreen</span><div slot="content">Body</div></mdc-fullscreen-dialog>`,
            },
            {
                tag: 'mdc-bottom-sheet',
                selector: '#bottom-sheet',
                markup: `<mdc-bottom-sheet id="bottom-sheet" open><div>Sheet</div></mdc-bottom-sheet>`,
            },
            {
                tag: 'mdc-side-sheet',
                selector: '#side-sheet',
                markup: `<mdc-side-sheet id="side-sheet" open><div>Side</div></mdc-side-sheet>`,
            },
            {
                tag: 'mdc-menu',
                selector: '#menu',
                markup: `<mdc-menu id="menu" open><mdc-menu-group id="menu-group"><mdc-menu-item id="menu-item">Item</mdc-menu-item></mdc-menu-group><mdc-menu-submenu id="menu-submenu"><mdc-menu-item slot="item">Sub</mdc-menu-item><mdc-menu slot="menu"><mdc-menu-item>Child</mdc-menu-item></mdc-menu></mdc-menu-submenu></mdc-menu>`,
                visibleByDefault: false,
            },
            {
                tag: 'mdc-menu-group',
                selector: '#menu-group',
                markup: ``,
                visibleByDefault: false,
            },
            {
                tag: 'mdc-menu-item',
                selector: '#menu-item',
                markup: ``,
                visibleByDefault: false,
            },
            {
                tag: 'mdc-menu-submenu',
                selector: '#menu-submenu',
                markup: ``,
                visibleByDefault: false,
            },
            {
                tag: 'mdc-legacy-menu',
                selector: '#legacy-menu',
                markup: `<mdc-legacy-menu id="legacy-menu" open><mdc-legacy-menu-item id="legacy-menu-item">Legacy</mdc-legacy-menu-item><mdc-legacy-menu-submenu id="legacy-menu-submenu"><mdc-legacy-menu-item slot="item">Sub</mdc-legacy-menu-item></mdc-legacy-menu-submenu></mdc-legacy-menu>`,
                visibleByDefault: false,
            },
            {
                tag: 'mdc-legacy-menu-item',
                selector: '#legacy-menu-item',
                markup: ``,
                visibleByDefault: false,
            },
            {
                tag: 'mdc-legacy-menu-submenu',
                selector: '#legacy-menu-submenu',
                markup: ``,
                visibleByDefault: false,
            },
            {
                tag: 'mdc-context-menu',
                selector: '#context-menu',
                markup: `<mdc-context-menu id="context-menu"><div>Target</div><mdc-menu slot="menu"><mdc-menu-item>Copy</mdc-menu-item></mdc-menu></mdc-context-menu>`,
            },
            {
                tag: 'mdc-popover',
                selector: '#popover',
                markup: `<button id="pop-anchor">Anchor</button><mdc-popover id="popover" for="pop-anchor" open>Popover</mdc-popover>`,
                visibleByDefault: false,
            },
            {
                tag: 'mdc-snackbar-host',
                selector: '#snackbar-host',
                markup: `<mdc-snackbar-host id="snackbar-host"><mdc-snackbar id="snackbar" open message="Saved"></mdc-snackbar></mdc-snackbar-host>`,
                visibleByDefault: false,
            },
            {
                tag: 'mdc-snackbar',
                selector: '#snackbar',
                markup: ``,
                visibleByDefault: false,
            },
            {
                tag: 'mdc-tooltip',
                selector: '#tooltip',
                markup: `<button id="tt-anchor">Hover</button><mdc-tooltip id="tooltip" for="tt-anchor" open>Tip</mdc-tooltip>`,
            },
            {
                tag: 'mdc-tooltip-box',
                selector: '#tooltip-box',
                markup: `<mdc-tooltip-box id="tooltip-box">Plain tip</mdc-tooltip-box>`,
            },
        ],
    },
]
