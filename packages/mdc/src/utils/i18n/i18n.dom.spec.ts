// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../../components/data-table/data-table'
import '../../components/date-picker/date-picker'
import '../../components/dialog/fullscreen-dialog'
import '../../components/navigation-drawer/navigation-drawer'
import '../../components/navigation-rail/navigation-rail'
import '../../components/pagination/pagination'
import '../../components/popover/popover'
import '../../components/search/search-bar'
import '../../components/search/search-view'
import '../../components/side-sheet/side-sheet'
import '../../components/snackbar/snackbar'
import '../../components/time-picker/time-picker'
import type { MDCDataTable } from '../../components/data-table/data-table'
import type { DatePicker } from '../../components/date-picker/date-picker'
import type { FullscreenDialog } from '../../components/dialog/fullscreen-dialog'
import type { NavigationDrawer } from '../../components/navigation-drawer/navigation-drawer'
import type { NavigationRail } from '../../components/navigation-rail/navigation-rail'
import type { MDCPagination } from '../../components/pagination/pagination'
import type { MDCPopover } from '../../components/popover/popover'
import type { MDCSearchBar } from '../../components/search/search-bar'
import type { MDCSearchView } from '../../components/search/search-view'
import type { SideSheet } from '../../components/side-sheet/side-sheet'
import type { MDCSnackbar } from '../../components/snackbar/snackbar'
import type { TimePicker } from '../../components/time-picker/time-picker'
import { GlobalMDCContextProvider } from '../context-provider'
import { fixture } from '../testing/fixture'
import { resolveEffectiveLocale } from './index'

describe('i18n & RTL integration (DOM)', () => {
    beforeEach(() => {
        document.documentElement.removeAttribute('lang')
        document.documentElement.removeAttribute('dir')
        document.body.innerHTML = ''
    })

    afterEach(() => {
        GlobalMDCContextProvider.reset()
        document.documentElement.removeAttribute('lang')
        document.documentElement.removeAttribute('dir')
        document.body.innerHTML = ''
        vi.restoreAllMocks()
    })

    describe('locale resolution chain & reactivity', () => {
        it('follows explicit locale > GlobalMDCContext.locale > closest [lang] > documentElement.lang > navigator.language > en-US', async () => {
            vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB')
            document.documentElement.lang = 'de-DE'

            const wrapper = document.createElement('div')
            wrapper.setAttribute('lang', 'ar-EG')
            wrapper.innerHTML = '<mdc-date-picker open></mdc-date-picker>'
            document.body.appendChild(wrapper)

            const picker = wrapper.querySelector('mdc-date-picker') as DatePicker
            await picker.updateComplete
            // Closest [lang] = ar-EG -> firstDayOfWeek = 6 (Saturday)
            expect(picker.firstDayOfWeek).toBe(6)

            // Dynamic [lang] mutation triggers reactive update
            wrapper.setAttribute('lang', 'zh-CN')
            await new Promise((r) => setTimeout(r, 0))
            await picker.updateComplete
            expect(picker.firstDayOfWeek).toBe(1)

            // GlobalMDCContext.locale overrides closest [lang] and updates reactively via setConfig
            GlobalMDCContextProvider.attach({ locale: 'de-DE' })
            const ctxPicker = document.createElement('mdc-date-picker') as DatePicker
            wrapper.appendChild(ctxPicker)
            await ctxPicker.updateComplete
            expect(ctxPicker.firstDayOfWeek).toBe(1)

            GlobalMDCContextProvider.setConfig({ locale: 'en-US' })
            await ctxPicker.updateComplete
            expect(ctxPicker.firstDayOfWeek).toBe(0)

            // Explicit component locale overrides GlobalMDCContext.locale
            ctxPicker.locale = 'ar-EG'
            await ctxPicker.updateComplete
            expect(ctxPicker.firstDayOfWeek).toBe(6)

            // Verify fallback chain down to navigator.language and 'en-US'
            ctxPicker.locale = ''
            GlobalMDCContextProvider.reset()
            wrapper.removeAttribute('lang')
            await ctxPicker.updateComplete
            expect(resolveEffectiveLocale({ element: ctxPicker })).toBe('de-DE')

            document.documentElement.removeAttribute('lang')
            expect(resolveEffectiveLocale({ element: ctxPicker })).toBe('en-GB')

            vi.spyOn(navigator, 'language', 'get').mockReturnValue('')
            expect(resolveEffectiveLocale({ element: ctxPicker })).toBe('en-US')
        })

        it('inherits [lang] across Shadow DOM boundaries', () => {
            const shadowHost = document.createElement('div')
            shadowHost.setAttribute('lang', 'de-DE')
            const shadow = shadowHost.attachShadow({ mode: 'open' })
            const inner = document.createElement('div')
            shadow.appendChild(inner)
            document.body.appendChild(shadowHost)

            expect(resolveEffectiveLocale({ element: inner })).toBe('de-DE')
        })
    })

    describe('mdc-date-picker localization', () => {
        it('localizes weekdays, month names, input formatting/parsing, and keeps ISO submit value', async () => {
            const aug17 = Date.UTC(2025, 7, 17)
            const el = await fixture<DatePicker>(html`
                <mdc-date-picker
                    locale="de-DE"
                    display-mode="input"
                    .value=${aug17}
                    open
                ></mdc-date-picker>
            `)
            await el.updateComplete

            expect(el.firstDayOfWeek).toBe(1)
            const input = el.shadowRoot!.querySelector('.input-field input') as HTMLInputElement
            expect(input.placeholder).toBe('dd.mm.yyyy')
            expect(input.value).toBe('17.08.2025')

            // User types German localized date -> parses into UTC millis, submits ISO YYYY-MM-DD
            input.value = '05.10.2026'
            input.dispatchEvent(new Event('input', { bubbles: true }))
            await el.confirm()
            expect(el.value).toBe(Date.UTC(2026, 9, 5))
            expect((el as unknown as { getSubmitValue: () => string | null }).getSubmitValue()).toBe('2026-10-05')
        })

        it('localizes docked placeholder and month/weekday names for zh-CN', async () => {
            const el = await fixture<DatePicker>(html`
                <mdc-date-picker variant="docked" locale="zh-CN" open></mdc-date-picker>
            `)
            await el.updateComplete

            expect(el.firstDayOfWeek).toBe(1)
            expect(el.shadowRoot!.querySelector('.field-supporting')?.textContent?.trim()).toBe('YYYY/MM/DD')
            const headers = Array.from(el.shadowRoot!.querySelectorAll('.weekday')).map((n) => n.textContent?.trim())
            expect(headers[0]).toBe('一')
            expect(headers[6]).toBe('日')
        })

        it('applies GlobalMDCContext.messages overrides and respects explicit label props', async () => {
            GlobalMDCContextProvider.attach({
                locale: 'zh-CN',
                messages: {
                    common: { ok: '确定', cancel: '取消', clear: '清除' },
                    datePicker: {
                        supportingText: '选择日期',
                        previousMonth: '上个月',
                        nextMonth: '下个月',
                    },
                },
            })

            const el = await fixture<DatePicker>(html`
                <mdc-date-picker open confirm-label="确认"></mdc-date-picker>
            `)
            await el.updateComplete

            expect(el.supportingText).toBe('选择日期')
            expect(el.confirmLabel).toBe('确认')
            expect(el.dismissLabel).toBe('取消')
            expect(el.clearLabel).toBe('清除')

            const prevBtn = el.shadowRoot!.querySelector('.nav-buttons mdc-icon-button:first-child')
            const nextBtn = el.shadowRoot!.querySelector('.nav-buttons mdc-icon-button:last-child')
            expect(prevBtn?.getAttribute('aria-label')).toBe('上个月')
            expect(nextBtn?.getAttribute('aria-label')).toBe('下个月')
        })
    })

    describe('mdc-time-picker localization', () => {
        it('auto-detects 24h from locale and localizes AM/PM day periods and dial labels', async () => {
            const el = await fixture<TimePicker>(html`<mdc-time-picker locale="de-DE" open></mdc-time-picker>`)
            await el.updateComplete

            expect(el.is24Hour).toBe(true)
            expect(el.hasAttribute('is-24-hour')).toBe(true)
            expect(el.shadowRoot!.querySelector('.period')).toBeNull()
            const dialLabels = el.shadowRoot!.querySelectorAll('.dial-label')
            expect(dialLabels[1]?.getAttribute('aria-label')).toBe('1 Stunde')
            expect(dialLabels[13]?.getAttribute('aria-label')).toBe('13 Stunden')

            // Arabic 12-hour periods
            el.locale = 'ar-EG'
            await el.updateComplete
            expect(el.is24Hour).toBe(false)
            expect(el.hasAttribute('is-24-hour')).toBe(false)
            const periodBtns = Array.from(el.shadowRoot!.querySelectorAll('.period-button')).map((b) =>
                b.textContent?.trim(),
            )
            expect(periodBtns).toEqual(['ص', 'م'])

            // Explicit is-24-hour wins over locale
            el.is24Hour = true
            await el.updateComplete
            expect(el.is24Hour).toBe(true)
            expect(el.shadowRoot!.querySelector('.period')).toBeNull()
        })

        it('applies GlobalMDCContext.messages overrides for time-picker', async () => {
            GlobalMDCContextProvider.attach({
                locale: 'zh-CN',
                messages: {
                    common: { ok: '确定', cancel: '取消' },
                    timePicker: {
                        headline: '选择时间',
                        selectHours: '选择小时',
                        hour: '时',
                        minute: '分',
                    },
                },
            })

            const el = await fixture<TimePicker>(html`<mdc-time-picker variant="dial" open></mdc-time-picker>`)
            await el.updateComplete
            expect(el.headline).toBe('选择时间')
            expect(el.confirmLabel).toBe('确定')
            expect(el.dismissLabel).toBe('取消')
            expect(el.shadowRoot!.querySelector('.dial')?.getAttribute('aria-label')).toBe('选择小时')
        })
    })

    describe('popover, snackbar, dialog, pagination, data-table, and search localization', () => {
        it('localizes close aria-labels on popover, snackbar, and fullscreen-dialog', async () => {
            GlobalMDCContextProvider.attach({
                messages: {
                    common: { close: 'Schließen' },
                    snackbar: { close: 'Hinweis schließen' },
                },
            })

            const popover = await fixture<MDCPopover>(html`<mdc-popover closable open quick><p>Hi</p></mdc-popover>`)
            expect(popover.shadowRoot!.querySelector('.close-btn')?.getAttribute('aria-label')).toBe('Schließen')

            const snackbar = await fixture<MDCSnackbar>(html`<mdc-snackbar has-close-icon open>Saved</mdc-snackbar>`)
            expect(snackbar.shadowRoot!.querySelector('.close-icon')?.getAttribute('aria-label')).toBe('Hinweis schließen')

            const dialog = await fixture<FullscreenDialog>(html`<mdc-fullscreen-dialog open quick></mdc-fullscreen-dialog>`)
            expect(dialog.closeLabel).toBe('Schließen')

            const explicitDialog = await fixture<FullscreenDialog>(html`
                <mdc-fullscreen-dialog open quick close-label="Dismiss"></mdc-fullscreen-dialog>
            `)
            expect(explicitDialog.closeLabel).toBe('Dismiss')
        })

        it('localizes pagination, data-table, and search via GlobalMDCContext.messages', async () => {
            GlobalMDCContextProvider.attach({
                locale: 'zh-CN',
                messages: {
                    pagination: {
                        label: '分页导航',
                        previousPage: '上一页',
                        nextPage: '下一页',
                        itemsPerPage: '每页行数：',
                        rangeOf: '第 {start}-{end} 条，共 {total} 条',
                        currentPageLabel: '第 {page} 页（当前）',
                        goToPageLabel: '跳至第 {page} 页',
                    },
                    dataTable: {
                        emptyText: '暂无数据',
                        selectAll: '全选',
                        clearSelection: '清除选择',
                        selectedCount: '已选 {count} 项',
                        selectRow: '选择第 {key} 行',
                    },
                    search: {
                        barSupportingText: '输入关键词搜索',
                        viewSupportingText: '搜索',
                        closeSearch: '关闭搜索',
                        clearSearch: '清空搜索',
                        account: '账户',
                    },
                },
            })

            const pagination = await fixture<MDCPagination>(html`
                <mdc-pagination page="1" total-items="35" page-size="10" show-range show-page-size></mdc-pagination>
            `)
            await pagination.updateComplete
            expect(pagination.shadowRoot!.querySelector('nav')?.getAttribute('aria-label')).toBe('分页导航')
            expect(pagination.shadowRoot!.querySelector('.range-text')?.textContent?.trim()).toBe('第 1-10 条，共 35 条')
            expect(pagination.shadowRoot!.querySelector('.page-button.selected')?.getAttribute('aria-label')).toBe('第 1 页（当前）')

            const table = await fixture<MDCDataTable>(html`
                <mdc-data-table
                    selection-mode="multiple"
                    .columns=${[{ key: 'name', label: 'Name' }]}
                    .rows=${[{ id: '1', name: 'Item A' }]}
                    .selectedKeys=${['1']}
                ></mdc-data-table>
            `)
            await table.updateComplete
            expect(table.shadowRoot!.querySelector('.selection-count')?.textContent?.trim()).toBe('已选 1 项')
            expect(table.shadowRoot!.querySelector('thead mdc-checkbox')?.getAttribute('aria-label')).toBe('全选')
            expect(table.shadowRoot!.querySelector('tbody mdc-checkbox')?.getAttribute('aria-label')).toBe('选择第 1 行')
            expect(table.shadowRoot!.querySelector('.toolbar-end mdc-icon-button')?.getAttribute('aria-label')).toBe('清除选择')

            const searchBar = await fixture<MDCSearchBar>(html`<mdc-search-bar></mdc-search-bar>`)
            await searchBar.updateComplete
            expect(searchBar.shadowRoot!.querySelector('input')?.placeholder).toBe('输入关键词搜索')
            expect(searchBar.shadowRoot!.querySelector('.avatar')?.getAttribute('aria-label')).toBe('账户')

            const searchView = await fixture<MDCSearchView>(html`<mdc-search-view value="abc"></mdc-search-view>`)
            await searchView.updateComplete
            expect(searchView.shadowRoot!.querySelector('input')?.placeholder).toBe('搜索')
            expect(searchView.shadowRoot!.querySelector('.back-button')?.getAttribute('aria-label')).toBe('关闭搜索')
            expect(searchView.shadowRoot!.querySelector('.clear-button')?.getAttribute('aria-label')).toBe('清空搜索')
        })
    })

    describe('RTL dir="rtl" layout verification', () => {
        it('renders date-picker, navigation-drawer, and navigation-rail in dir="rtl" with logical CSS offsets', async () => {
            const aug10 = Date.UTC(2025, 7, 10)
            const aug15 = Date.UTC(2025, 7, 15)
            const rtlRoot = document.createElement('div')
            rtlRoot.setAttribute('dir', 'rtl')
            rtlRoot.setAttribute('lang', 'ar-EG')

            const dp = document.createElement('mdc-date-picker') as DatePicker
            dp.id = 'rtl-dp'
            dp.selection = 'range'
            dp.rangeStart = aug10
            dp.rangeEnd = aug15
            dp.displayedMonth = Date.UTC(2025, 7, 1)
            dp.open = true

            const drawer = document.createElement('mdc-navigation-drawer') as NavigationDrawer
            drawer.id = 'rtl-drawer'
            drawer.open = true

            const rail = document.createElement('mdc-navigation-rail') as NavigationRail
            rail.id = 'rtl-rail'

            const sheet = document.createElement('mdc-side-sheet') as SideSheet
            sheet.id = 'rtl-sheet'
            sheet.position = 'right'
            sheet.open = true
            sheet.quick = true

            rtlRoot.append(dp, drawer, rail, sheet)
            document.body.appendChild(rtlRoot)
            await Promise.all([dp.updateComplete, drawer.updateComplete, rail.updateComplete, sheet.updateComplete])

            expect(dp.closest('[dir]')?.getAttribute('dir')).toBe('rtl')
            expect(dp.firstDayOfWeek).toBe(6)
            expect(dp.shadowRoot!.querySelectorAll('.day.range-start').length).toBe(1)
            expect(dp.shadowRoot!.querySelectorAll('.day.in-range').length).toBe(4)
            expect(dp.shadowRoot!.querySelectorAll('.day.range-end').length).toBe(1)

            const flattenCssText = (styles: unknown): string => {
                if (Array.isArray(styles)) {
                    return styles.map((s) => flattenCssText(s)).join('\n')
                }
                if (styles && typeof styles === 'object' && 'cssText' in styles) {
                    return String((styles as { cssText: string }).cssText)
                }
                return String(styles ?? '')
            }

            const dpStyles = flattenCssText((dp.constructor as typeof DatePicker).styles)
            expect(dpStyles).toContain('inset-inline-start')
            expect(dpStyles).toContain('inset-inline-end')
            expect(dpStyles).toContain('border-start-start-radius')
            expect(dpStyles).toContain('border-end-end-radius')
            expect(dpStyles).not.toMatch(/\bright\s*:/)

            const drawerStyles = flattenCssText((drawer.constructor as typeof NavigationDrawer).styles)
            expect(drawerStyles).toContain('inset-inline-end')
            expect(drawerStyles).not.toMatch(/\bright\s*:/)

            const railStyles = flattenCssText((rail.constructor as typeof NavigationRail).styles)
            expect(railStyles).toContain('inset-inline-end')
            expect(railStyles).not.toMatch(/\bright\s*:/)

            // Side-sheet remains physical right even under dir="rtl"
            expect(sheet.position).toBe('right')
            const sheetDialog = sheet.shadowRoot!.querySelector('dialog')!
            expect(sheetDialog.classList.contains('right')).toBe(true)
        })
    })
})
