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

        test('mdc-navigation-drawer modal :modal top layer, Tab focus trap, and Escape focus restoration', async ({ page }) => {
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

            await page.keyboard.press('Escape')
            await page.waitForTimeout(400)

            const afterClose = await page.evaluate(() => ({
                open: (document.getElementById('drawer') as HTMLElement & { open: boolean }).open,
                activeId: document.activeElement?.id ?? '',
            }))
            expect(afterClose.open).toBe(false)
            expect(afterClose.activeId).toBe('opener')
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
    })
})
