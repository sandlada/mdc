/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { expect, test, type Page } from '@playwright/test'
import { mountFixture, setupPageGuard } from './helpers/harness'

test.describe('Real-browser keyboard & focus traversal', () => {
    let cleanupGuard: (() => void) | undefined

    test.beforeEach(async ({ page }) => {
        cleanupGuard = setupPageGuard(page)
        await page.emulateMedia({ reducedMotion: 'no-preference' })
    })

    test.afterEach(() => {
        cleanupGuard?.()
    })

    async function getActiveChain(page: Page): Promise<Array<{ tag: string; id: string }>> {
        return page.evaluate(() => {
            const chain: Array<{ tag: string; id: string }> = []
            let current: Element | null = document.activeElement
            while (current) {
                chain.push({ tag: current.tagName.toLowerCase(), id: current.id })
                current = current.shadowRoot?.activeElement ?? null
            }
            return chain
        })
    }

    test.describe('1. Real Tab / Shift+Tab traversal across delegatesFocus Shadow DOM hosts', () => {
        test('mdc-tabs roving focus with Tab and Shift+Tab', async ({ page }) => {
            await mountFixture(
                page,
                `
                <button id="before">Before</button>
                <mdc-tabs id="tabs">
                    <mdc-tab id="t0">One</mdc-tab>
                    <mdc-tab id="t1">Two</mdc-tab>
                </mdc-tabs>
                <button id="after">After</button>
                `,
            )

            await page.locator('#before').focus()
            await page.keyboard.press('Tab')
            let chain = await getActiveChain(page)
            expect(chain.some((el) => el.id === 't0' || el.id === 'tabs')).toBe(true)

            await page.keyboard.press('Tab')
            chain = await getActiveChain(page)
            expect(chain[0]?.id).toBe('after')

            await page.keyboard.press('Shift+Tab')
            chain = await getActiveChain(page)
            expect(chain.some((el) => el.id === 't0' || el.id === 'tabs')).toBe(true)
        })

        test('mdc-navigation-bar roving focus with Tab and Shift+Tab', async ({ page }) => {
            await mountFixture(
                page,
                `
                <button id="before">Before</button>
                <mdc-navigation-bar id="nbar">
                    <mdc-navigation-tab id="nt0" name="nb" value="/a" label="Home" checked>
                        <mdc-icon slot="inactive-icon">home</mdc-icon>
                    </mdc-navigation-tab>
                    <mdc-navigation-tab id="nt1" name="nb" value="/b" label="Search">
                        <mdc-icon slot="inactive-icon">search</mdc-icon>
                    </mdc-navigation-tab>
                </mdc-navigation-bar>
                <button id="after">After</button>
                `,
            )

            await page.locator('#before').focus()
            await page.keyboard.press('Tab')
            let chain = await getActiveChain(page)
            expect(chain.some((el) => el.id === 'nt0' || el.id === 'nbar')).toBe(true)

            await page.keyboard.press('Tab')
            chain = await getActiveChain(page)
            expect(chain[0]?.id).toBe('after')

            await page.keyboard.press('Shift+Tab')
            chain = await getActiveChain(page)
            expect(chain.some((el) => el.id === 'nt0' || el.id === 'nbar')).toBe(true)
        })

        test('mdc-navigation-rail roving focus with Tab and Shift+Tab', async ({ page }) => {
            await mountFixture(
                page,
                `
                <button id="before">Before</button>
                <mdc-navigation-rail id="nrail">
                    <mdc-navigation-rail-section>
                        <mdc-navigation-tab id="nr0" name="nr" value="/a" label="Home" checked>
                            <mdc-icon slot="inactive-icon">home</mdc-icon>
                        </mdc-navigation-tab>
                        <mdc-navigation-tab id="nr1" name="nr" value="/b" label="Mail">
                            <mdc-icon slot="inactive-icon">mail</mdc-icon>
                        </mdc-navigation-tab>
                    </mdc-navigation-rail-section>
                </mdc-navigation-rail>
                <button id="after">After</button>
                `,
            )

            await page.locator('#before').focus()
            await page.keyboard.press('Tab')
            let chain = await getActiveChain(page)
            expect(chain.some((el) => el.id === 'nr0' || el.id === 'nrail')).toBe(true)

            await page.keyboard.press('Tab')
            chain = await getActiveChain(page)
            expect(chain[0]?.id).toBe('after')

            await page.keyboard.press('Shift+Tab')
            chain = await getActiveChain(page)
            expect(chain.some((el) => el.id === 'nr0' || el.id === 'nrail')).toBe(true)
        })

        test('mdc-segmented-button-set Tab and Shift+Tab traversal', async ({ page }) => {
            await mountFixture(
                page,
                `
                <button id="before">Before</button>
                <mdc-segmented-button-set id="seg">
                    <mdc-segmented-button id="sb0" label="Day" selected></mdc-segmented-button>
                    <mdc-segmented-button id="sb1" label="Week"></mdc-segmented-button>
                </mdc-segmented-button-set>
                <button id="after">After</button>
                `,
            )

            await page.locator('#before').focus()
            await page.keyboard.press('Tab')
            let chain = await getActiveChain(page)
            expect(chain.some((el) => el.id === 'sb0' || el.id === 'seg')).toBe(true)

            // Tab forward until #after
            for (let i = 0; i < 4; i++) {
                chain = await getActiveChain(page)
                if (chain[0]?.id === 'after') break
                await page.keyboard.press('Tab')
            }
            expect((await getActiveChain(page))[0]?.id).toBe('after')

            await page.keyboard.press('Shift+Tab')
            chain = await getActiveChain(page)
            expect(chain.some((el) => el.id === 'sb0' || el.id === 'sb1')).toBe(true)
        })

        test('mdc-docked-toolbar Tab and Shift+Tab traversal', async ({ page }) => {
            await mountFixture(
                page,
                `
                <button id="before">Before</button>
                <mdc-docked-toolbar id="tb">
                    <mdc-icon-button id="tb0" aria-label="Cut"><mdc-icon>content_cut</mdc-icon></mdc-icon-button>
                    <mdc-icon-button id="tb1" aria-label="Copy"><mdc-icon>content_copy</mdc-icon></mdc-icon-button>
                </mdc-docked-toolbar>
                <button id="after">After</button>
                `,
            )

            await page.locator('#before').focus()
            await page.keyboard.press('Tab')
            let chain = await getActiveChain(page)
            expect(chain.some((el) => el.id === 'tb0')).toBe(true)

            for (let i = 0; i < 4; i++) {
                chain = await getActiveChain(page)
                if (chain[0]?.id === 'after') break
                await page.keyboard.press('Tab')
            }
            expect((await getActiveChain(page))[0]?.id).toBe('after')

            await page.keyboard.press('Shift+Tab')
            chain = await getActiveChain(page)
            expect(chain.some((el) => el.id === 'tb0' || el.id === 'tb1')).toBe(true)
        })

        test('mdc-radio-button group Tab and Shift+Tab traversal', async ({ page }) => {
            await mountFixture(
                page,
                `
                <button id="before">Before</button>
                <mdc-radio-button id="rb0" name="grp" value="a" checked aria-label="Option A"></mdc-radio-button>
                <mdc-radio-button id="rb1" name="grp" value="b" aria-label="Option B"></mdc-radio-button>
                <button id="after">After</button>
                `,
            )

            await page.locator('#before').focus()
            await page.keyboard.press('Tab')
            let chain = await getActiveChain(page)
            expect(chain[0]?.id).toBe('rb0')

            await page.keyboard.press('Tab')
            chain = await getActiveChain(page)
            expect(chain[0]?.id).toBe('after')

            await page.keyboard.press('Shift+Tab')
            chain = await getActiveChain(page)
            expect(chain[0]?.id).toBe('rb0')
        })

        test('mdc-chip-set Tab and Shift+Tab traversal', async ({ page }) => {
            await mountFixture(
                page,
                `
                <button id="before">Before</button>
                <mdc-chip-set id="chips">
                    <mdc-chip id="c0" label="Filter A"></mdc-chip>
                    <mdc-chip id="c1" label="Filter B"></mdc-chip>
                </mdc-chip-set>
                <button id="after">After</button>
                `,
            )

            await page.locator('#before').focus()
            await page.keyboard.press('Tab')
            let chain = await getActiveChain(page)
            expect(chain.some((el) => el.id === 'c0' || el.id === 'chips')).toBe(true)

            for (let i = 0; i < 4; i++) {
                chain = await getActiveChain(page)
                if (chain[0]?.id === 'after') break
                await page.keyboard.press('Tab')
            }
            expect((await getActiveChain(page))[0]?.id).toBe('after')

            await page.keyboard.press('Shift+Tab')
            chain = await getActiveChain(page)
            expect(chain.some((el) => el.id === 'c0' || el.id === 'c1')).toBe(true)
        })

        test('mdc-menu Tab and Shift+Tab traversal', async ({ page }) => {
            await mountFixture(
                page,
                `
                <button id="before">Before</button>
                <mdc-menu id="menu">
                    <mdc-button slot="trigger" id="menu-trigger">Menu</mdc-button>
                    <mdc-menu-item id="mi0">Cut</mdc-menu-item>
                    <mdc-menu-item id="mi1">Copy</mdc-menu-item>
                </mdc-menu>
                <button id="after">After</button>
                `,
            )

            await page.locator('#before').focus()
            await page.keyboard.press('Tab')
            let chain = await getActiveChain(page)
            expect(chain.some((el) => el.id === 'menu-trigger')).toBe(true)

            await page.keyboard.press('Tab')
            chain = await getActiveChain(page)
            expect(chain[0]?.id).toBe('after')

            await page.keyboard.press('Shift+Tab')
            chain = await getActiveChain(page)
            expect(chain.some((el) => el.id === 'menu-trigger')).toBe(true)
        })

        test('mdc-accordion Tab and Shift+Tab traversal', async ({ page }) => {
            await mountFixture(
                page,
                `
                <button id="before">Before</button>
                <mdc-accordion id="acc">
                    <mdc-expansion-panel id="ep0" headline="Section 1">Body 1</mdc-expansion-panel>
                    <mdc-expansion-panel id="ep1" headline="Section 2">Body 2</mdc-expansion-panel>
                </mdc-accordion>
                <button id="after">After</button>
                `,
            )

            await page.locator('#before').focus()
            await page.keyboard.press('Tab')
            expect((await getActiveChain(page))[0]?.id).toBe('ep0')

            await page.keyboard.press('Tab')
            expect((await getActiveChain(page))[0]?.id).toBe('ep1')

            await page.keyboard.press('Tab')
            expect((await getActiveChain(page))[0]?.id).toBe('after')

            await page.keyboard.press('Shift+Tab')
            expect((await getActiveChain(page))[0]?.id).toBe('ep1')
        })
    })

    test.describe('2. Modal :modal top layer, slotted Tab focus trap, and focus restoration', () => {
        test('mdc-basic-dialog :modal top layer, Tab focus trap, and Escape focus restoration', async ({ page }) => {
            await mountFixture(
                page,
                `
                <button id="bg-btn">Background</button>
                <mdc-button id="opener">Open Dialog</mdc-button>
                <mdc-basic-dialog id="dlg">
                    <span slot="headline">Confirm</span>
                    <div slot="content">Are you sure?</div>
                    <mdc-button slot="actions" id="dlg-cancel">Cancel</mdc-button>
                    <mdc-button slot="actions" id="dlg-ok">OK</mdc-button>
                </mdc-basic-dialog>
                `,
            )

            await page.locator('#opener').focus()
            await page.evaluate(async () => {
                const dlg = document.getElementById('dlg') as HTMLElement & { show: () => Promise<void> }
                await dlg.show()
            })

            const isModal = await page.evaluate(() => {
                const dlg = document.getElementById('dlg')!
                return Boolean(dlg.shadowRoot?.querySelector('dialog:modal'))
            })
            expect(isModal).toBe(true)

            // Tab through dialog actions multiple times; must never escape to #bg-btn or #opener
            for (let i = 0; i < 6; i++) {
                await page.keyboard.press('Tab')
                const chain = await getActiveChain(page)
                expect(chain[0]?.id).not.toBe('bg-btn')
                expect(chain[0]?.id).not.toBe('opener')
            }

            await page.keyboard.press('Escape')
            await page.waitForTimeout(350)

            const afterClose = await page.evaluate(() => ({
                open: (document.getElementById('dlg') as HTMLElement & { open: boolean }).open,
                activeId: document.activeElement?.id ?? '',
            }))
            expect(afterClose.open).toBe(false)
            expect(afterClose.activeId).toBe('opener')
        })

        test('mdc-navigation-drawer modal :modal top layer, Tab/Shift+Tab focus trap, and Escape/scrim focus restoration', async ({ page }) => {
            await mountFixture(
                page,
                `
                <button id="bg-btn">Background</button>
                <mdc-button id="opener">Open Drawer</mdc-button>
                <mdc-navigation-drawer id="drawer" variant="modal" headline="Nav">
                    <mdc-navigation-tab id="d0" name="d" value="/1" label="Inbox" checked>
                        <mdc-icon slot="inactive-icon">inbox</mdc-icon>
                    </mdc-navigation-tab>
                    <mdc-button id="d-btn">Action</mdc-button>
                </mdc-navigation-drawer>
                `,
            )

            await page.locator('#opener').focus()
            await page.evaluate(async () => {
                const drawer = document.getElementById('drawer') as HTMLElement & { show: () => Promise<void> }
                await drawer.show()
            })

            const isModal = await page.evaluate(() => {
                const drawer = document.getElementById('drawer')!
                return Boolean(drawer.shadowRoot?.querySelector('dialog:modal, :modal'))
            })
            expect(isModal).toBe(true)

            for (let i = 0; i < 5; i++) {
                await page.keyboard.press('Tab')
                const chain = await getActiveChain(page)
                expect(chain[0]?.id).not.toBe('bg-btn')
                expect(chain[0]?.id).not.toBe('opener')
            }

            for (let i = 0; i < 5; i++) {
                await page.keyboard.press('Shift+Tab')
                const chain = await getActiveChain(page)
                expect(chain[0]?.id).not.toBe('bg-btn')
                expect(chain[0]?.id).not.toBe('opener')
            }

            await page.keyboard.press('Escape')
            await page.waitForTimeout(400)

            const afterEscape = await page.evaluate(() => ({
                open: (document.getElementById('drawer') as HTMLElement & { open: boolean }).open,
                activeId: document.activeElement?.id ?? '',
            }))
            expect(afterEscape.open).toBe(false)
            expect(afterEscape.activeId).toBe('opener')

            // Reopen from #opener and dismiss via scrim click
            await page.evaluate(async () => {
                const drawer = document.getElementById('drawer') as HTMLElement & { show: () => Promise<void> }
                await drawer.show()
            })

            const viewport = page.viewportSize() ?? { width: 1280, height: 720 }
            await page.mouse.click(viewport.width - 24, viewport.height / 2)
            await page.waitForTimeout(450)

            const afterScrim = await page.evaluate(() => ({
                open: (document.getElementById('drawer') as HTMLElement & { open: boolean }).open,
                activeId: document.activeElement?.id ?? '',
            }))
            expect(afterScrim.open).toBe(false)
            expect(afterScrim.activeId).toBe('opener')
        })

        test('mdc-date-picker modal :modal top layer, Tab/Shift+Tab focus trap, and Escape/dismiss focus restoration', async ({ page }) => {
            await mountFixture(
                page,
                `
                <button id="bg-btn">Background</button>
                <mdc-button id="opener">Open Date Picker</mdc-button>
                <mdc-date-picker id="dp" variant="modal"></mdc-date-picker>
                `,
            )

            await page.locator('#opener').focus()
            await page.evaluate(async () => {
                const dp = document.getElementById('dp') as HTMLElement & { show: () => Promise<void> }
                await dp.show()
            })

            const isModal = await page.evaluate(() => {
                const dp = document.getElementById('dp')!
                return Boolean(dp.shadowRoot?.querySelector('dialog:modal'))
            })
            expect(isModal).toBe(true)

            // Tab forward across all modal controls and verify focus stays trapped inside #dp
            for (let i = 0; i < 12; i++) {
                await page.keyboard.press('Tab')
                const chain = await getActiveChain(page)
                expect(chain[0]?.id).toBe('dp')
                expect(chain[0]?.id).not.toBe('bg-btn')
                expect(chain[0]?.id).not.toBe('opener')
            }

            // Shift+Tab from the first focusable wraps to the last focusable inside #dp
            const wrapBounds = await page.evaluate(() => {
                const dp = document.getElementById('dp')!
                const dialog = dp.shadowRoot!.querySelector('dialog')!
                const candidates = Array.from(dialog.querySelectorAll<HTMLElement>(
                    'mdc-button, mdc-icon-button, button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
                )).filter((el) => el.offsetParent !== null)
                candidates[0]!.focus()
                return { count: candidates.length }
            })
            expect(wrapBounds.count).toBeGreaterThan(2)

            await page.keyboard.press('Shift+Tab')
            const wrappedToLast = await page.evaluate(() => {
                const dp = document.getElementById('dp')!
                const dialog = dp.shadowRoot!.querySelector('dialog')!
                const candidates = Array.from(dialog.querySelectorAll<HTMLElement>(
                    'mdc-button, mdc-icon-button, button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
                )).filter((el) => el.offsetParent !== null)
                return {
                    activeHostId: document.activeElement?.id ?? '',
                    wrappedToLast: dp.shadowRoot!.activeElement === candidates[candidates.length - 1],
                }
            })
            expect(wrappedToLast.activeHostId).toBe('dp')
            expect(wrappedToLast.wrappedToLast).toBe(true)

            // Tab from the last focusable wraps back to the first focusable
            await page.keyboard.press('Tab')
            const wrappedToFirst = await page.evaluate(() => {
                const dp = document.getElementById('dp')!
                const dialog = dp.shadowRoot!.querySelector('dialog')!
                const candidates = Array.from(dialog.querySelectorAll<HTMLElement>(
                    'mdc-button, mdc-icon-button, button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
                )).filter((el) => el.offsetParent !== null)
                return {
                    activeHostId: document.activeElement?.id ?? '',
                    wrappedToFirst: dp.shadowRoot!.activeElement === candidates[0],
                }
            })
            expect(wrappedToFirst.activeHostId).toBe('dp')
            expect(wrappedToFirst.wrappedToFirst).toBe(true)

            // Escape closes dialog and restores focus to #opener
            await page.keyboard.press('Escape')
            await page.waitForTimeout(100)

            const afterEscape = await page.evaluate(() => ({
                open: (document.getElementById('dp') as HTMLElement & { open: boolean }).open,
                activeId: document.activeElement?.id ?? '',
            }))
            expect(afterEscape.open).toBe(false)
            expect(afterEscape.activeId).toBe('opener')

            // Reopen from #opener and close via Cancel/dismiss button
            await page.evaluate(async () => {
                const dp = document.getElementById('dp') as HTMLElement & { show: () => Promise<void> }
                await dp.show()
            })

            await page.evaluate(() => {
                const dp = document.getElementById('dp')!
                const actionButtons = Array.from(dp.shadowRoot!.querySelectorAll<HTMLElement>('.actions-end mdc-button'))
                actionButtons[0]!.click()
            })
            await page.waitForTimeout(100)

            const afterDismiss = await page.evaluate(() => ({
                open: (document.getElementById('dp') as HTMLElement & { open: boolean }).open,
                activeId: document.activeElement?.id ?? '',
            }))
            expect(afterDismiss.open).toBe(false)
            expect(afterDismiss.activeId).toBe('opener')
        })

        test('mdc-time-picker modal :modal top layer, Tab/Shift+Tab focus trap, and Escape/dismiss focus restoration', async ({ page }) => {
            await mountFixture(
                page,
                `
                <button id="bg-btn">Background</button>
                <mdc-button id="opener">Open Time Picker</mdc-button>
                <mdc-time-picker id="tp" variant="dial"></mdc-time-picker>
                `,
            )

            await page.locator('#opener').focus()
            await page.evaluate(async () => {
                const tp = document.getElementById('tp') as HTMLElement & { show: () => Promise<void> }
                await tp.show()
            })

            const isModal = await page.evaluate(() => {
                const tp = document.getElementById('tp')!
                return Boolean(tp.shadowRoot?.querySelector('dialog:modal'))
            })
            expect(isModal).toBe(true)

            // Tab forward across controls; focus must remain trapped inside #tp
            for (let i = 0; i < 24; i++) {
                await page.keyboard.press('Tab')
                const chain = await getActiveChain(page)
                expect(chain[0]?.id).toBe('tp')
                expect(chain[0]?.id).not.toBe('bg-btn')
                expect(chain[0]?.id).not.toBe('opener')
            }

            // Shift+Tab from first focusable wraps to last focusable inside #tp
            await page.evaluate(() => {
                const tp = document.getElementById('tp')!
                const dialog = tp.shadowRoot!.querySelector('dialog')!
                const candidates = Array.from(dialog.querySelectorAll<HTMLElement>(
                    'mdc-button, mdc-icon-button, button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
                )).filter((el) => el.offsetParent !== null)
                candidates[0]!.focus()
            })

            await page.keyboard.press('Shift+Tab')
            const wrappedToLast = await page.evaluate(() => {
                const tp = document.getElementById('tp')!
                const dialog = tp.shadowRoot!.querySelector('dialog')!
                const candidates = Array.from(dialog.querySelectorAll<HTMLElement>(
                    'mdc-button, mdc-icon-button, button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
                )).filter((el) => el.offsetParent !== null)
                return {
                    activeHostId: document.activeElement?.id ?? '',
                    wrappedToLast: tp.shadowRoot!.activeElement === candidates[candidates.length - 1],
                }
            })
            expect(wrappedToLast.activeHostId).toBe('tp')
            expect(wrappedToLast.wrappedToLast).toBe(true)

            // Tab from last focusable wraps back to first focusable
            await page.keyboard.press('Tab')
            const wrappedToFirst = await page.evaluate(() => {
                const tp = document.getElementById('tp')!
                const dialog = tp.shadowRoot!.querySelector('dialog')!
                const candidates = Array.from(dialog.querySelectorAll<HTMLElement>(
                    'mdc-button, mdc-icon-button, button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
                )).filter((el) => el.offsetParent !== null)
                return {
                    activeHostId: document.activeElement?.id ?? '',
                    wrappedToFirst: tp.shadowRoot!.activeElement === candidates[0],
                }
            })
            expect(wrappedToFirst.activeHostId).toBe('tp')
            expect(wrappedToFirst.wrappedToFirst).toBe(true)

            // Escape closes dialog and restores focus to #opener
            await page.keyboard.press('Escape')
            await page.waitForTimeout(100)

            const afterEscape = await page.evaluate(() => ({
                open: (document.getElementById('tp') as HTMLElement & { open: boolean }).open,
                activeId: document.activeElement?.id ?? '',
            }))
            expect(afterEscape.open).toBe(false)
            expect(afterEscape.activeId).toBe('opener')

            // Reopen from #opener and close via Cancel/dismiss button
            await page.evaluate(async () => {
                const tp = document.getElementById('tp') as HTMLElement & { show: () => Promise<void> }
                await tp.show()
            })

            await page.evaluate(() => {
                const tp = document.getElementById('tp')!
                const actionButtons = Array.from(tp.shadowRoot!.querySelectorAll<HTMLElement>('[part="action-button"]'))
                actionButtons[0]!.click()
            })
            await page.waitForTimeout(100)

            const afterDismiss = await page.evaluate(() => ({
                open: (document.getElementById('tp') as HTMLElement & { open: boolean }).open,
                activeId: document.activeElement?.id ?? '',
            }))
            expect(afterDismiss.open).toBe(false)
            expect(afterDismiss.activeId).toBe('opener')
        })

        test('mdc-bottom-sheet modal :modal top layer, Tab focus trap, and Escape focus restoration', async ({ page }) => {
            await mountFixture(
                page,
                `
                <button id="bg-btn">Background</button>
                <mdc-button id="opener">Open Sheet</mdc-button>
                <mdc-bottom-sheet id="bs" variant="modal">
                    <div slot="header">Sheet Header</div>
                    <mdc-button id="bs-btn1">First</mdc-button>
                    <mdc-button id="bs-btn2">Second</mdc-button>
                </mdc-bottom-sheet>
                `,
            )

            await page.locator('#opener').focus()
            await page.evaluate(async () => {
                const bs = document.getElementById('bs') as HTMLElement & { show: () => Promise<void> }
                await bs.show()
            })

            const isModal = await page.evaluate(() => {
                const bs = document.getElementById('bs')!
                return Boolean(bs.shadowRoot?.querySelector('dialog:modal, :modal'))
            })
            expect(isModal).toBe(true)

            for (let i = 0; i < 5; i++) {
                await page.keyboard.press('Tab')
                const chain = await getActiveChain(page)
                expect(chain[0]?.id).not.toBe('bg-btn')
                expect(chain[0]?.id).not.toBe('opener')
            }

            await page.keyboard.press('Escape')
            await page.waitForTimeout(400)

            const afterClose = await page.evaluate(() => ({
                open: (document.getElementById('bs') as HTMLElement & { open: boolean }).open,
                activeId: document.activeElement?.id ?? '',
            }))
            expect(afterClose.open).toBe(false)
            expect(afterClose.activeId).toBe('opener')
        })

        test('mdc-side-sheet modal :modal top layer, Tab focus trap, and Escape focus restoration', async ({ page }) => {
            await mountFixture(
                page,
                `
                <button id="bg-btn">Background</button>
                <mdc-button id="opener">Open Side Sheet</mdc-button>
                <mdc-side-sheet id="ss" variant="modal">
                    <span slot="headline">Details</span>
                    <mdc-button id="ss-btn1">Save</mdc-button>
                    <mdc-button id="ss-btn2">Reset</mdc-button>
                </mdc-side-sheet>
                `,
            )

            await page.locator('#opener').focus()
            await page.evaluate(async () => {
                const ss = document.getElementById('ss') as HTMLElement & { show: () => Promise<void> }
                await ss.show()
            })

            const isModal = await page.evaluate(() => {
                const ss = document.getElementById('ss')!
                return Boolean(ss.shadowRoot?.querySelector('dialog:modal, :modal'))
            })
            expect(isModal).toBe(true)

            for (let i = 0; i < 5; i++) {
                await page.keyboard.press('Tab')
                const chain = await getActiveChain(page)
                expect(chain[0]?.id).not.toBe('bg-btn')
                expect(chain[0]?.id).not.toBe('opener')
            }

            await page.keyboard.press('Escape')
            await page.waitForTimeout(400)

            const afterClose = await page.evaluate(() => ({
                open: (document.getElementById('ss') as HTMLElement & { open: boolean }).open,
                activeId: document.activeElement?.id ?? '',
            }))
            expect(afterClose.open).toBe(false)
            expect(afterClose.activeId).toBe('opener')
        })
    })

    test.describe('3. Popover / menu / submenu hover & focus protection', () => {
        test('focus inside mdc-menu-submenu prevents auto-close on pointerleave or sibling hover', async ({ page }) => {
            await mountFixture(
                page,
                `
                <div style="padding: 80px;">
                    <mdc-menu id="menu">
                        <mdc-button slot="trigger" id="menu-btn">Open Menu</mdc-button>
                        <mdc-menu-item id="sibling-item">Sibling</mdc-menu-item>
                        <mdc-menu-submenu id="submenu">
                            More
                            <mdc-menu-item id="sub-item-1">Sub Item 1</mdc-menu-item>
                            <mdc-menu-item id="sub-item-2">Sub Item 2</mdc-menu-item>
                        </mdc-menu-submenu>
                    </mdc-menu>
                </div>
                `,
            )

            await page.evaluate(async () => {
                const menu = document.getElementById('menu') as HTMLElement & { show: () => Promise<void> }
                const sub = document.getElementById('submenu') as HTMLElement & { show: () => Promise<void> }
                await menu.show()
                await sub.show()
                const subItem = document.getElementById('sub-item-1')!
                subItem.focus()
            })

            // Trigger pointerleave on submenu and pointerenter on sibling item
            await page.evaluate(() => {
                const sub = document.getElementById('submenu')!
                const sibling = document.getElementById('sibling-item')!
                sub.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }))
                sibling.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }))
            })

            // Wait past hover-intent close delay (220ms)
            await page.waitForTimeout(350)

            const submenuOpen = await page.evaluate(() => {
                const sub = document.getElementById('submenu') as HTMLElement & { open: boolean }
                return sub.open
            })
            expect(submenuOpen).toBe(true)
        })

        test('focus inside hover-triggered mdc-popover prevents auto-close on pointerleave', async ({ page }) => {
            await mountFixture(
                page,
                `
                <div style="padding: 80px;">
                    <mdc-popover id="pop" trigger="hover" show-delay="0" hide-delay="100">
                        <mdc-button slot="trigger" id="pop-trigger">Hover Trigger</mdc-button>
                        <mdc-button id="pop-inner-btn">Inside Popover</mdc-button>
                    </mdc-popover>
                </div>
                `,
            )

            await page.evaluate(async () => {
                const pop = document.getElementById('pop') as HTMLElement & { show: () => Promise<void> }
                await pop.show()
                document.getElementById('pop-inner-btn')!.focus()
                pop.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }))
            })

            await page.waitForTimeout(250)

            const popOpen = await page.evaluate(() => {
                const pop = document.getElementById('pop') as HTMLElement & { open: boolean }
                return pop.open
            })
            expect(popOpen).toBe(true)
        })

        test('mdc-context-menu renders in top layer, shows full inward focus ring, and does not scroll', async ({ page }) => {
            await mountFixture(
                page,
                `
                <div style="padding: 40px;">
                    <mdc-context-menu id="ctx-menu" quick>
                        <div id="ctx-target" tabindex="0" style="width: 300px; height: 72px;">
                            <mdc-card variant="outlined" style="width: 100%; height: 100%;">
                                Target Surface
                            </mdc-card>
                        </div>
                    </mdc-context-menu>
                    <mdc-card id="overlapping-card" variant="filled" style="position: relative; z-index: 100; width: 320px; height: 220px; margin-top: 8px;">
                        Later High Z-Index Content
                    </mdc-card>
                </div>
                `,
            )

            await page.evaluate(async () => {
                const menu = document.getElementById('ctx-menu') as HTMLElement & {
                    items: unknown[]
                }
                menu.items = [
                    { id: 'open', label: 'Open preview', icon: 'visibility', shortcut: 'Enter' },
                    { id: 'copy', label: 'Copy link', icon: 'content_copy', shortcut: 'Ctrl+C' },
                    { id: 'delete', label: 'Move to trash', icon: 'delete', destructive: true },
                ]
                await (menu as unknown as { updateComplete: Promise<boolean> }).updateComplete
            })

            await page.locator('#ctx-target').focus()
            await page.keyboard.press('Shift+F10')
            await page.waitForTimeout(80)

            const metrics = await page.evaluate(() => {
                const menu = document.getElementById('ctx-menu') as HTMLElement & { open: boolean }
                const surface = menu.shadowRoot!.querySelector<HTMLElement>('.surface')!
                const list = menu.shadowRoot!.querySelector<HTMLElement>('.list')!
                const firstItem = menu.shadowRoot!.querySelector<HTMLElement>('[data-entry-id="open"]')!
                const ring = firstItem.querySelector<HTMLElement>('mdc-focus-ring')!

                const surfaceRect = surface.getBoundingClientRect()
                const listRect = list.getBoundingClientRect()
                const itemRect = firstItem.getBoundingClientRect()
                const ringRect = ring.getBoundingClientRect()
                const hitAtSurfaceCenter = document.elementFromPoint(
                    surfaceRect.left + surfaceRect.width / 2,
                    surfaceRect.top + surfaceRect.height / 2,
                )

                return {
                    open: menu.open,
                    isPopoverOpen: surface.matches(':popover-open'),
                    hitTag: hitAtSurfaceCenter?.id ?? hitAtSurfaceCenter?.tagName.toLowerCase(),
                    ringFocused: ring.hasAttribute('focused'),
                    ringInward: ring.hasAttribute('inward'),
                    scrollWidth: list.scrollWidth,
                    clientWidth: list.clientWidth,
                    scrollHeight: list.scrollHeight,
                    clientHeight: list.clientHeight,
                    ringInsideItem:
                        ringRect.left >= itemRect.left - 0.5
                        && ringRect.top >= itemRect.top - 0.5
                        && ringRect.right <= itemRect.right + 0.5
                        && ringRect.bottom <= itemRect.bottom + 0.5,
                    ringInsideList:
                        ringRect.left >= listRect.left - 0.5
                        && ringRect.top >= listRect.top - 0.5
                        && ringRect.right <= listRect.right + 0.5
                        && ringRect.bottom <= listRect.bottom + 0.5,
                }
            })

            expect(metrics.open).toBe(true)
            expect(metrics.isPopoverOpen).toBe(true)
            expect(metrics.hitTag).toBe('ctx-menu')
            expect(metrics.ringFocused).toBe(true)
            expect(metrics.ringInward).toBe(true)
            expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth)
            expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight)
            expect(metrics.ringInsideItem).toBe(true)
            expect(metrics.ringInsideList).toBe(true)
        })

        test('mdc-context-menu submenu plays WAAPI animation when opening', async ({ page }) => {
            await mountFixture(
                page,
                `
                <div style="padding: 40px;">
                    <mdc-context-menu id="ctx-animated">
                        <div id="ctx-animated-target" tabindex="0" style="width: 240px; height: 64px;">Target</div>
                    </mdc-context-menu>
                </div>
                `,
            )

            await page.evaluate(async () => {
                const menu = document.getElementById('ctx-animated') as HTMLElement & {
                    items: unknown[]
                    showAt: (x: number, y: number) => Promise<void>
                }
                menu.items = [
                    { id: 'open', label: 'Open preview' },
                    {
                        id: 'more',
                        type: 'submenu',
                        label: 'More options',
                        children: [
                            { id: 'inspect', label: 'Inspect tokens' },
                        ],
                    },
                ]
                await menu.showAt(80, 80)
                await (menu as unknown as { updateComplete: Promise<boolean> }).updateComplete

                const trigger = menu.shadowRoot!.querySelector<HTMLElement>('[data-entry-id="more"]')!
                trigger.focus()
                trigger.click()
            })

            await page.waitForFunction(() => {
                const menu = document.getElementById('ctx-animated')
                const submenu = menu?.shadowRoot?.querySelector<HTMLElement>('.submenu-surface')
                return Boolean(submenu && submenu.getAnimations().length > 0)
            }, { timeout: 2000 })

            const submenuMetrics = await page.evaluate(() => {
                const menu = document.getElementById('ctx-animated')!
                const submenu = menu.shadowRoot!.querySelector<HTMLElement>('.submenu-surface')!
                return {
                    isPopoverOpen: submenu.matches(':popover-open'),
                    animationCount: submenu.getAnimations().length,
                    placement: submenu.dataset['placement'],
                }
            })

            expect(submenuMetrics.isPopoverOpen).toBe(true)
            expect(submenuMetrics.animationCount).toBeGreaterThan(0)
            expect(submenuMetrics.placement).toBe('right-start')

            // Clicking open submenu trigger keeps it open (consistent with mdc-menu)
            await page.evaluate(() => {
                const menu = document.getElementById('ctx-animated')!
                menu.shadowRoot!.querySelector<HTMLElement>('[data-entry-id="more"]')!.click()
            })
            await page.waitForTimeout(40)
            const staysOpenOnReclick = await page.evaluate(() => {
                const menu = document.getElementById('ctx-animated')!
                return menu.shadowRoot!.querySelector('[data-entry-id="more"]')?.getAttribute('aria-expanded') === 'true'
            })
            expect(staysOpenOnReclick).toBe(true)

            // Pressing Escape while submenu trigger/item has focus closes only the submenu, keeping parent menu open
            await page.keyboard.press('Escape')
            await page.waitForTimeout(40)
            const afterFirstEscape = await page.evaluate(() => {
                const menu = document.getElementById('ctx-animated') as HTMLElement & { open: boolean }
                return {
                    menuOpen: menu.open,
                    submenuExpanded: menu.shadowRoot!.querySelector('[data-entry-id="more"]')?.getAttribute('aria-expanded'),
                    activeEntryId: menu.shadowRoot!.activeElement?.getAttribute('data-entry-id'),
                }
            })
            expect(afterFirstEscape.menuOpen).toBe(true)
            expect(afterFirstEscape.submenuExpanded).toBe('false')
            expect(afterFirstEscape.activeEntryId).toBe('more')

            // Pressing Escape again closes the parent context menu
            await page.keyboard.press('Escape')
            await page.waitForTimeout(250)
            const afterSecondEscape = await page.evaluate(() => {
                const menu = document.getElementById('ctx-animated') as HTMLElement & { open: boolean }
                return menu.open
            })
            expect(afterSecondEscape).toBe(false)
        })
    })
})
