// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { afterEach, describe, expect, it } from 'vitest'
import '../../components/button/button'
import '../../components/button/toggle-button'
import '../../components/checkbox/checkbox'
import '../../components/dialog/basic-dialog'
import '../../components/dialog/fullscreen-dialog'
import '../../components/icon-button/icon-button'
import '../../components/icon-button/toggle-icon-button'
import '../../components/select/select'
import '../../components/select/select-option'
import '../../components/snackbar/snackbar'
import '../../components/switch/switch'
import '../../components/tabs/tab'
import '../../components/tabs/tabs'
import '../../components/text-field/text-field'
import type { MDCButton } from '../../components/button/button'
import type { MDCTogglableButton } from '../../components/button/toggle-button'
import type { MDCCheckbox } from '../../components/checkbox/checkbox'
import type { BasicDialog } from '../../components/dialog/basic-dialog'
import type { FullscreenDialog } from '../../components/dialog/fullscreen-dialog'
import type { MDCIconButton } from '../../components/icon-button/icon-button'
import type { MDCSelect } from '../../components/select/select'
import type { MDCSnackbar } from '../../components/snackbar/snackbar'
import type { MDCSwitch } from '../../components/switch/switch'
import type { Tab } from '../../components/tabs/tab'
import type { Tabs } from '../../components/tabs/tabs'
import type { MDCTextField } from '../../components/text-field/text-field'
import { GlobalMDCContextProvider } from './index'

describe('GlobalMDCContext.defaults integration across core components (DOM)', () => {
    afterEach(() => {
        GlobalMDCContextProvider.reset()
        document.body.innerHTML = ''
    })

    it('applies defaults across all 9 core interactive components and preserves explicit attributes & properties', async () => {
        GlobalMDCContextProvider.attach({
            defaults: {
                'mdc-button': { variant: 'outlined', size: 'medium', shape: 'square' },
                'mdc-toggle-button': { variant: 'filled-tonal', size: 'large' },
                'mdc-icon-button': { variant: 'filled', shape: 'square', width: 'wide' },
                'mdc-text-field': { variant: 'outlined', 'floating-label-behavior': 'always', clearable: true },
                'mdc-select': { variant: 'outlined', quick: true, 'floating-label-behavior': 'always' },
                'mdc-checkbox': { required: true, tristate: true },
                'mdc-switch': { showUnselectedIcon: true, hideSelectedIcon: true },
                'mdc-basic-dialog': { quick: true, 'no-focus-trap': true },
                'mdc-fullscreen-dialog': { quick: true, 'close-label': 'Dismiss' },
                'mdc-snackbar': { variant: 'error', 'has-close-icon': true, 'swipe-to-dismiss': false },
                'mdc-tabs': { mode: 'scrollable', 'no-divider': true, variant: 'floating' },
                'mdc-tab': { variant: 'secondary' },
            },
        })

        // 1. mdc-button & mdc-toggle-button
        const btn = document.createElement('mdc-button') as MDCButton
        btn.textContent = 'Save'
        document.body.appendChild(btn)
        await btn.updateComplete
        expect(btn.variant).toBe('outlined')
        expect(btn.size).toBe('medium')
        expect(btn.shape).toBe('square')

        const explicitBtn = document.createElement('mdc-button') as MDCButton
        explicitBtn.setAttribute('variant', 'filled')
        explicitBtn.size = 'small'
        document.body.appendChild(explicitBtn)
        await explicitBtn.updateComplete
        expect(explicitBtn.variant).toBe('filled')
        expect(explicitBtn.size).toBe('small')
        expect(explicitBtn.shape).toBe('square')

        const toggleBtn = document.createElement('mdc-toggle-button') as MDCTogglableButton
        document.body.appendChild(toggleBtn)
        await toggleBtn.updateComplete
        expect(toggleBtn.variant).toBe('filled-tonal')
        expect(toggleBtn.size).toBe('large')

        // 2. mdc-icon-button
        const iconBtn = document.createElement('mdc-icon-button') as MDCIconButton
        document.body.appendChild(iconBtn)
        await iconBtn.updateComplete
        expect(iconBtn.variant).toBe('filled')
        expect(iconBtn.shape).toBe('square')
        expect(iconBtn.width).toBe('wide')

        // 3. mdc-text-field
        const tf = document.createElement('mdc-text-field') as MDCTextField
        document.body.appendChild(tf)
        await tf.updateComplete
        expect(tf.variant).toBe('outlined')
        expect(tf.floatingLabelBehavior).toBe('always')
        expect(tf.clearable).toBe(true)

        const explicitTf = document.createElement('mdc-text-field') as MDCTextField
        explicitTf.variant = 'filled'
        document.body.appendChild(explicitTf)
        await explicitTf.updateComplete
        expect(explicitTf.variant).toBe('filled')
        expect(explicitTf.clearable).toBe(true)

        // 4. mdc-select
        const select = document.createElement('mdc-select') as MDCSelect
        document.body.appendChild(select)
        await select.updateComplete
        expect(select.variant).toBe('outlined')
        expect(select.quick).toBe(true)
        expect(select.floatingLabelBehavior).toBe('always')

        // 5. mdc-checkbox
        const checkbox = document.createElement('mdc-checkbox') as MDCCheckbox
        document.body.appendChild(checkbox)
        await checkbox.updateComplete
        expect(checkbox.required).toBe(true)
        expect(checkbox.tristate).toBe(true)

        // 6. mdc-switch
        const sw = document.createElement('mdc-switch') as MDCSwitch
        document.body.appendChild(sw)
        await sw.updateComplete
        expect(sw.showUnselectedIcon).toBe(true)
        expect(sw.hideSelectedIcon).toBe(true)

        // 7. mdc-basic-dialog & mdc-fullscreen-dialog
        const basicDialog = document.createElement('mdc-basic-dialog') as BasicDialog
        document.body.appendChild(basicDialog)
        await basicDialog.updateComplete
        expect(basicDialog.quick).toBe(true)
        expect(basicDialog.noFocusTrap).toBe(true)

        const fsDialog = document.createElement('mdc-fullscreen-dialog') as FullscreenDialog
        document.body.appendChild(fsDialog)
        await fsDialog.updateComplete
        expect(fsDialog.quick).toBe(true)
        expect(fsDialog.closeLabel).toBe('Dismiss')

        // 8. mdc-snackbar
        const snackbar = document.createElement('mdc-snackbar') as MDCSnackbar
        document.body.appendChild(snackbar)
        await snackbar.updateComplete
        expect(snackbar.variant).toBe('error')
        expect(snackbar.hasCloseIcon).toBe(true)
        expect(snackbar.swipeToDismiss).toBe(false)

        // 9. mdc-tabs & mdc-tab
        const tabs = document.createElement('mdc-tabs') as Tabs
        document.body.appendChild(tabs)
        await tabs.updateComplete
        expect(tabs.mode).toBe('scrollable')
        expect(tabs.noDivider).toBe(true)
        expect(tabs.variant).toBe('floating')

        const standaloneTab = document.createElement('mdc-tab') as Tab
        document.body.appendChild(standaloneTab)
        await standaloneTab.updateComplete
        expect(standaloneTab.variant).toBe('secondary')
    })

    it('reactively updates core components on setConfig unless explicitly overridden', async () => {
        GlobalMDCContextProvider.attach({
            defaults: {
                'mdc-button': { variant: 'outlined' },
            },
        })

        const implicitBtn = document.createElement('mdc-button') as MDCButton
        const explicitBtn = document.createElement('mdc-button') as MDCButton
        explicitBtn.variant = 'elevated'
        document.body.append(implicitBtn, explicitBtn)
        await Promise.all([implicitBtn.updateComplete, explicitBtn.updateComplete])

        expect(implicitBtn.variant).toBe('outlined')
        expect(explicitBtn.variant).toBe('elevated')

        GlobalMDCContextProvider.setConfig({
            defaults: {
                'mdc-button': { variant: 'text' },
            },
        })
        await Promise.all([implicitBtn.updateComplete, explicitBtn.updateComplete])

        expect(implicitBtn.variant).toBe('text')
        expect(explicitBtn.variant).toBe('elevated')
    })
})
