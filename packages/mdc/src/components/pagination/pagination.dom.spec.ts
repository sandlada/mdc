// @vitest-environment happy-dom
/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { html } from 'lit'
import { describe, expect, it, vi } from 'vitest'
import { fixture, oneEvent } from '../../utils/testing/fixture'
import './index'
import type { MDCPagination } from './pagination'

describe('mdc-pagination (DOM)', () => {
    it('renders standard page buttons and marks current page with aria-current', async () => {
        const el = await fixture<MDCPagination>(html`
            <mdc-pagination page="3" total-pages="10"></mdc-pagination>
        `)

        const selected = el.shadowRoot?.querySelector('button.page-button.selected')
        expect(selected?.textContent?.trim()).toBe('3')
        expect(selected?.getAttribute('aria-current')).toBe('page')
        expect(el.hasPreviousPage).toBe(true)
        expect(el.hasNextPage).toBe(true)
    })

    it('disables previous/first controls on page 1 and next/last on final page', async () => {
        const el = await fixture<MDCPagination>(html`
            <mdc-pagination page="1" total-pages="5" show-edges></mdc-pagination>
        `)

        const controls = Array.from(el.shadowRoot?.querySelectorAll('button.control-button') ?? []) as HTMLButtonElement[]
        expect(controls).toHaveLength(4)
        expect(controls[0].disabled).toBe(true)
        expect(controls[1].disabled).toBe(true)
        expect(controls[2].disabled).toBe(false)
        expect(controls[3].disabled).toBe(false)

        el.last()
        await el.updateComplete
        expect(el.page).toBe(5)
        expect(controls[0].disabled).toBe(false)
        expect(controls[1].disabled).toBe(false)
        expect(controls[2].disabled).toBe(true)
        expect(controls[3].disabled).toBe(true)
    })

    it('supports cancelable page-change event', async () => {
        const el = await fixture<MDCPagination>(html`
            <mdc-pagination page="2" total-pages="5"></mdc-pagination>
        `)

        el.addEventListener('page-change', (e) => {
            e.preventDefault()
        }, { once: true })

        const committed = el.next()
        expect(committed).toBe(false)
        expect(el.page).toBe(2)

        const eventPromise = oneEvent<CustomEvent>(el, 'page-change')
        expect(el.next()).toBe(true)
        const evt = await eventPromise
        expect(evt.detail).toEqual({
            page: 3,
            oldPage: 2,
            pageSize: 10,
            totalPages: 5,
        })
    })

    it('supports item-based paging and custom formatter functions', async () => {
        const el = await fixture<MDCPagination>(html`
            <mdc-pagination total-items="95" page-size="10" page="2" show-range></mdc-pagination>
        `)

        expect(el.effectiveTotalPages).toBe(10)
        expect(el.shadowRoot?.querySelector('.range-text')?.textContent).toBe('11–20 of 95')

        el.rangeFormatter = ({ start, end, total }) => `第 ${start}-${end} 条，共 ${total} 条`
        el.pageTextFormatter = (p) => `P${p}`
        el.pageAriaLabelFormatter = (p, selected) => (selected ? `当前第${p}页` : `第${p}页`)
        await el.updateComplete

        expect(el.shadowRoot?.querySelector('.range-text')?.textContent).toBe('第 11-20 条，共 95 条')
        const selected = el.shadowRoot?.querySelector('button.page-button.selected')
        expect(selected?.textContent?.trim()).toBe('P2')
        expect(selected?.getAttribute('aria-label')).toBe('当前第2页')
    })

    it('renders compact, simple, and dots variants', async () => {
        const el = await fixture<MDCPagination>(html`
            <mdc-pagination variant="compact" total-items="45" page-size="10" page="1"></mdc-pagination>
        `)
        expect(el.shadowRoot?.querySelector('mdc-select.page-size-select')).not.toBeNull()
        expect(el.shadowRoot?.querySelector('.range-text')?.textContent).toBe('1–10 of 45')

        el.variant = 'simple'
        await el.updateComplete
        expect(el.shadowRoot?.querySelector('.simple-status')?.textContent?.trim()).toBe('1 / 5')

        el.variant = 'dots'
        await el.updateComplete
        const dots = el.shadowRoot?.querySelectorAll('button.dot-button')
        expect(dots).toHaveLength(5)
        expect(dots?.[0].classList.contains('scale-active')).toBe(true)
    })

    it('handles quick jumper Enter submission', async () => {
        const el = await fixture<MDCPagination>(html`
            <mdc-pagination page="1" total-pages="12" show-quick-jumper></mdc-pagination>
        `)
        const onChange = vi.fn()
        el.addEventListener('page-change', onChange)

        const input = el.shadowRoot?.querySelector('.jumper-input') as HTMLInputElement
        input.value = '7'
        input.dispatchEvent(new Event('input'))
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        await el.updateComplete

        expect(el.page).toBe(7)
        expect(onChange).toHaveBeenCalledTimes(1)
    })

    it('supports soft-disabled and disabled-cursor without native button disabled', async () => {
        const el = await fixture<MDCPagination>(html`
            <mdc-pagination page="2" total-pages="5" soft-disabled disabled-cursor></mdc-pagination>
        `)
        const onChange = vi.fn()
        el.addEventListener('page-change', onChange)

        const pageBtn = el.shadowRoot?.querySelector('button.page-button') as HTMLButtonElement | null
        expect(pageBtn).not.toBeNull()
        expect(pageBtn?.disabled).toBe(false)
        expect(pageBtn?.getAttribute('aria-disabled')).toBe('true')
        expect(pageBtn?.classList.contains('soft-disabled')).toBe(true)

        pageBtn?.click()
        await el.updateComplete
        expect(el.page).toBe(2)
        expect(onChange).not.toHaveBeenCalled()
    })

    it('renders nav landmark with aria-label and supports button focus and keyboard navigation', async () => {
        const el = await fixture<MDCPagination>(html`
            <mdc-pagination page="2" total-pages="5" label="Search results pagination"></mdc-pagination>
        `)
        const nav = el.shadowRoot?.querySelector('nav')
        expect(nav).not.toBeNull()
        expect(nav?.getAttribute('aria-label')).toBe('Search results pagination')

        const pageButtons = Array.from(el.shadowRoot?.querySelectorAll('button.page-button') ?? []) as HTMLButtonElement[]
        expect(pageButtons.length).toBeGreaterThan(2)

        pageButtons[2].focus()
        expect(el.shadowRoot?.activeElement).toBe(pageButtons[2])

        pageButtons[2].click()
        await el.updateComplete
        expect(el.page).toBe(3)
        expect(pageButtons[2].getAttribute('aria-current')).toBe('page')
    })

    it('renders ellipses for large page counts and respects sibling-count, boundary-count, and show-controls=false', async () => {
        const el = await fixture<MDCPagination>(html`
            <mdc-pagination
                page="10"
                total-pages="20"
                sibling-count="1"
                boundary-count="1"
                show-range
            ></mdc-pagination>
        `)
        const ellipses = el.shadowRoot?.querySelectorAll('.ellipsis')
        expect(ellipses?.length).toBe(2)
        expect(el.shadowRoot?.querySelector('.range-text')?.textContent).toBe('10 / 20')

        el.showControls = false
        await el.updateComplete
        expect(el.shadowRoot?.querySelectorAll('button.control-button')).toHaveLength(0)
    })

    it('supports keyboard ArrowLeft, ArrowRight, Home, and End navigation inside page-list and dots-list', async () => {
        const el = await fixture<MDCPagination>(html`
            <mdc-pagination page="2" total-pages="5"></mdc-pagination>
        `)
        const list = el.shadowRoot!.querySelector('.page-list')!
        const buttons = Array.from(list.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
        expect(buttons.length).toBeGreaterThanOrEqual(5)

        buttons[0].focus()
        list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        expect(el.shadowRoot?.activeElement).toBe(buttons[0])

        list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        expect(el.shadowRoot?.activeElement).toBe(buttons[1])

        list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
        expect(el.shadowRoot?.activeElement).toBe(buttons[0])

        list.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
        expect(el.shadowRoot?.activeElement).toBe(buttons[buttons.length - 1])

        list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
        expect(el.shadowRoot?.activeElement).toBe(buttons[0])

        // Dots keyboard & click navigation
        el.variant = 'dots'
        await el.updateComplete
        const dots = Array.from(el.shadowRoot!.querySelectorAll<HTMLButtonElement>('button.dot-button'))
        dots[3].click()
        await el.updateComplete
        expect(el.page).toBe(4)
    })

    it('handles page-size changes, custom labels, empty states, and disabled boundary guards', async () => {
        const el = await fixture<MDCPagination>(html`
            <mdc-pagination
                total-items="95"
                page-size="10"
                page-size-options="5, 10, 20"
                page="10"
                show-page-size
                show-quick-jumper
                label="Pages"
                prev-label="Back"
                next-label="Forward"
                first-label="Start"
                last-label="Finish"
                items-per-page-label="Per page"
                go-to-label="Jump"
            ></mdc-pagination>
        `)

        expect(el.label).toBe('Pages')
        expect(el.prevLabel).toBe('Back')
        expect(el.nextLabel).toBe('Forward')
        expect(el.firstLabel).toBe('Start')
        expect(el.lastLabel).toBe('Finish')
        expect(el.itemsPerPageLabel).toBe('Per page')
        expect(el.goToLabel).toBe('Jump')
        expect(el.pageSizeOptions).toEqual([5, 10, 20])

        // At last page, next() / last() return false; goToPage(current) returns false
        expect(el.next()).toBe(false)
        expect(el.last()).toBe(false)
        expect(el.goToPage(10)).toBe(false)
        expect(el.previous()).toBe(true)
        expect(el.page).toBe(9)
        expect(el.first()).toBe(true)
        expect(el.page).toBe(1)
        expect(el.previous()).toBe(false)
        expect(el.first()).toBe(false)

        // Page size change updates totalPages and clamps page
        el.page = 10
        await el.updateComplete
        const sizePromise = oneEvent<CustomEvent>(el, 'page-size-change')
        const select = el.shadowRoot!.querySelector('mdc-select.page-size-select') as HTMLElement & { value: string }
        select.value = '20'
        select.dispatchEvent(new Event('change', { bubbles: true }))
        const sizeEvt = await sizePromise
        expect(sizeEvt.detail).toEqual({
            pageSize: 20,
            oldPageSize: 10,
            page: 5,
            totalPages: 5,
        })
        expect(el.pageSize).toBe(20)
        expect(el.page).toBe(5)

        // Ignoring same pageSize or invalid jumper input on blur
        select.dispatchEvent(new Event('change', { bubbles: true }))
        const jumper = el.shadowRoot!.querySelector('.jumper-input') as HTMLInputElement
        jumper.value = '-3'
        jumper.dispatchEvent(new Event('input'))
        jumper.dispatchEvent(new Event('blur'))
        await el.updateComplete
        expect(el.page).toBe(5)

        // Disabled blocks goToPage, pageSize change, and jumper
        el.disabled = true
        await el.updateComplete
        expect(el.goToPage(2)).toBe(false)
        jumper.value = '2'
        jumper.dispatchEvent(new Event('input'))
        jumper.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        expect(el.page).toBe(5)

        // Empty total-items and zero total-pages states
        el.disabled = false
        el.totalItems = 0
        el.showRange = true
        await el.updateComplete
        expect(el.effectiveTotalPages).toBe(0)
        expect(el.goToPage(1)).toBe(false)
        expect(el.shadowRoot?.querySelector('.range-text')?.textContent).toBe('0 of 0')

        el.variant = 'simple'
        await el.updateComplete
        expect(el.shadowRoot?.querySelector('.simple-status')?.textContent?.trim()).toBe('0 / 0')

        el.totalItems = null
        el.totalPages = 0
        el.variant = 'standard'
        await el.updateComplete
        expect(el.shadowRoot?.querySelector('.range-text')?.textContent).toBe('0 / 0')

        // Custom rangeFormatter when totalItems is null
        el.rangeFormatter = ({ page, totalPages }) => `${page}/${totalPages}`
        await el.updateComplete
        expect(el.shadowRoot?.querySelector('.range-text')?.textContent).toBe('0/0')
    })
})
