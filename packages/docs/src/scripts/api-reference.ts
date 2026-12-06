/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

async function copyText(text: string): Promise<boolean> {
    if (!text) return false
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text)
            return true
        }
    } catch {
        // Fallback below when clipboard API is restricted
    }
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    let ok = false
    try {
        ok = document.execCommand('copy')
    } finally {
        textarea.remove()
    }
    return ok
}

function bindCopyButtons(root: HTMLElement): void {
    root.addEventListener('click', async (event) => {
        const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button[data-copy]') : null
        if (!target) return
        const value = target.dataset.copy ?? ''
        const copied = await copyText(value)
        if (!copied) return

        const existingTimer = Number(target.dataset.copyTimer ?? '0')
        if (existingTimer) window.clearTimeout(existingTimer)

        target.dataset.copied = 'true'
        const label = target.querySelector<HTMLElement>('[data-copy-label]')
        const originalText = target.dataset.originalLabel ?? label?.textContent ?? ''
        if (!target.dataset.originalLabel && label) {
            target.dataset.originalLabel = originalText
        }
        if (label) {
            label.textContent = 'Copied'
        }

        const timer = window.setTimeout(() => {
            delete target.dataset.copied
            if (label && target.dataset.originalLabel !== undefined) {
                label.textContent = target.dataset.originalLabel
            }
        }, 1500)
        target.dataset.copyTimer = String(timer)
    })
}

function initApiReference(): void {
    const containers = document.querySelectorAll<HTMLElement>('[data-api-reference]')
    for (const root of containers) {
        if (root.dataset.bound === 'true') continue
        root.dataset.bound = 'true'

        bindCopyButtons(root)

        const searchInput = root.querySelector<HTMLInputElement>('[data-api-search]')
        const clearSearchBtn = root.querySelector<HTMLButtonElement>('[data-api-search-clear]')
        const tagButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-tag-filter]'))
        const catButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-category-filter]'))
        const mixinToggle = root.querySelector<HTMLInputElement>('[data-mixin-toggle]')
        const tagSections = Array.from(root.querySelectorAll<HTMLElement>('[data-tag-section]'))
        const emptyBanner = root.querySelector<HTMLElement>('[data-api-empty]')
        const expandButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-expand-css-props]'))

        let activeTag = 'all'
        let activeCategory = 'all'
        let query = ''

        for (const btn of expandButtons) {
            btn.addEventListener('click', () => {
                const block = btn.closest<HTMLElement>('[data-api-category]')
                if (!block) return
                block.dataset.expanded = 'true'
                btn.hidden = true
                applyFilters()
            })
        }

        const applyFilters = (): void => {
            const q = query.trim().toLowerCase()
            const showMixins = mixinToggle?.checked ?? false
            const isSearching = q.length > 0

            if (clearSearchBtn) {
                clearSearchBtn.hidden = q.length === 0
            }

            let anySectionVisible = false

            for (const section of tagSections) {
                const tagName = section.dataset.tagSection ?? ''
                const tagMatch = activeTag === 'all' || activeTag === tagName
                if (!tagMatch) {
                    section.hidden = true
                    continue
                }

                let sectionHasVisibleBlock = false
                const blocks = Array.from(section.querySelectorAll<HTMLElement>('[data-api-category]'))

                for (const block of blocks) {
                    const cat = block.dataset.apiCategory ?? ''
                    const catMatch = activeCategory === 'all' || activeCategory === cat
                    if (!catMatch) {
                        block.hidden = true
                        continue
                    }

                    const rows = Array.from(block.querySelectorAll<HTMLTableRowElement>('tbody tr[data-search-text]'))
                    const isCssProps = cat === 'css-properties'
                    const isExpanded = block.dataset.expanded === 'true' || isSearching || activeCategory === 'css-properties'
                    let visibleCount = 0

                    for (const row of rows) {
                        const isMixin = row.dataset.mixin === 'true'
                        const searchText = row.dataset.searchText ?? ''
                        const textMatch = !isSearching || searchText.includes(q)
                        const mixinMatch = !isMixin || showMixins || isSearching

                        let rowVisible = textMatch && mixinMatch
                        if (rowVisible && isCssProps && !isExpanded && visibleCount >= 25) {
                            rowVisible = false
                        }

                        row.hidden = !rowVisible
                        if (rowVisible) visibleCount += 1
                    }

                    const expandBtn = block.querySelector<HTMLButtonElement>('[data-expand-css-props]')
                    if (expandBtn) {
                        const totalMatching = rows.filter((r) => !isSearching || (r.dataset.searchText ?? '').includes(q)).length
                        expandBtn.hidden = isExpanded || totalMatching <= 25
                    }

                    const countEl = block.querySelector<HTMLElement>('[data-category-count]')
                    if (countEl) {
                        countEl.textContent = String(visibleCount)
                    }

                    block.hidden = visibleCount === 0
                    if (visibleCount > 0) sectionHasVisibleBlock = true
                }

                section.hidden = !sectionHasVisibleBlock
                if (sectionHasVisibleBlock) anySectionVisible = true
            }

            if (emptyBanner) {
                emptyBanner.hidden = anySectionVisible
            }
        }

        searchInput?.addEventListener('input', () => {
            query = searchInput.value
            applyFilters()
        })

        clearSearchBtn?.addEventListener('click', () => {
            if (!searchInput) return
            searchInput.value = ''
            query = ''
            applyFilters()
            searchInput.focus()
        })

        for (const btn of tagButtons) {
            btn.addEventListener('click', () => {
                activeTag = btn.dataset.tagFilter ?? 'all'
                for (const b of tagButtons) {
                    b.setAttribute('aria-pressed', b === btn ? 'true' : 'false')
                }
                applyFilters()
            })
        }

        for (const btn of catButtons) {
            btn.addEventListener('click', () => {
                activeCategory = btn.dataset.categoryFilter ?? 'all'
                for (const b of catButtons) {
                    b.setAttribute('aria-pressed', b === btn ? 'true' : 'false')
                }
                applyFilters()
            })
        }

        mixinToggle?.addEventListener('change', applyFilters)

        applyFilters()
    }
}

document.addEventListener('astro:page-load', initApiReference)
