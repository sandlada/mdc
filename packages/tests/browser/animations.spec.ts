/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { expect, test, type Page } from '@playwright/test'
import { emulateA11yMedia, mountFixture, setupPageGuard } from './helpers/harness'

test.describe('Real-browser animations', () => {
    let cleanupGuard: (() => void) | undefined

    test.beforeEach(async ({ page }) => {
        cleanupGuard = setupPageGuard(page)
        await page.emulateMedia({ reducedMotion: 'no-preference' })
    })

    test.afterEach(() => {
        cleanupGuard?.()
    })

    async function assertVisibleWithOpaqueContainer(page: Page, selector: string, innerSelector?: string): Promise<void> {
        const metrics = await page.evaluate(
            ({ sel, innerSel }) => {
                const host = document.querySelector(sel)
                if (!host) return null
                const target = innerSel ? host.shadowRoot?.querySelector(innerSel) ?? host : host
                const style = getComputedStyle(target)
                const rect = target.getBoundingClientRect()
                return {
                    opacity: Number.parseFloat(style.opacity),
                    display: style.display,
                    visibility: style.visibility,
                    width: rect.width,
                    height: rect.height,
                }
            },
            { sel: selector, innerSel: innerSelector },
        )
        expect(metrics).not.toBeNull()
        expect(metrics!.display).not.toBe('none')
        expect(metrics!.visibility).not.toBe('hidden')
        expect(metrics!.opacity).toBeGreaterThan(0.9)
        expect(metrics!.width).toBeGreaterThan(0)
        expect(metrics!.height).toBeGreaterThan(0)
    }

    test.describe('1. Overlay enter/exit lifecycles & rapid open/close', () => {
        test('mdc-basic-dialog enter, exit, and rapid open/close', async ({ page }) => {
            await mountFixture(
                page,
                `
                <mdc-basic-dialog id="dlg">
                    <span slot="headline">Basic Dialog</span>
                    <div slot="content">Dialog body content</div>
                    <mdc-button slot="actions" id="ok-btn">OK</mdc-button>
                </mdc-basic-dialog>
                `,
            )

            await page.evaluate(async () => {
                const dlg = document.getElementById('dlg') as HTMLElement & { show: () => Promise<void> }
                await dlg.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#dlg', 'dialog')

            // Exit waits for animation before closing
            const exitResult = await page.evaluate(async () => {
                const dlg = document.getElementById('dlg') as HTMLElement & { open: boolean; close: () => Promise<void> }
                const start = performance.now()
                let closedFired = false
                dlg.addEventListener('closed', () => {
                    closedFired = true
                }, { once: true })
                const closePromise = dlg.close()
                await new Promise((r) => setTimeout(r, 20))
                const stillOpenMidExit = dlg.open || !closedFired
                await closePromise
                const elapsed = performance.now() - start
                return { stillOpenMidExit, closedFired, elapsed, openAfter: dlg.open }
            })
            expect(exitResult.closedFired).toBe(true)
            expect(exitResult.openAfter).toBe(false)
            expect(exitResult.stillOpenMidExit).toBe(true)

            // Rapid open -> close -> reopen must not get stuck invisible
            await page.evaluate(async () => {
                const dlg = document.getElementById('dlg') as HTMLElement & {
                    show: () => Promise<void>
                    close: () => Promise<void>
                }
                void dlg.show()
                await new Promise((r) => setTimeout(r, 25))
                void dlg.close()
                await new Promise((r) => setTimeout(r, 25))
                await dlg.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#dlg', 'dialog')
        })

        test('mdc-fullscreen-dialog enter, exit, and rapid open/close', async ({ page }) => {
            await mountFixture(
                page,
                `
                <mdc-fullscreen-dialog id="fdlg">
                    <span slot="headline">Fullscreen</span>
                    <div slot="content">Body</div>
                </mdc-fullscreen-dialog>
                `,
            )

            await page.evaluate(async () => {
                const dlg = document.getElementById('fdlg') as HTMLElement & { show: () => Promise<void> }
                await dlg.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#fdlg', 'dialog')

            await page.evaluate(async () => {
                const dlg = document.getElementById('fdlg') as HTMLElement & {
                    show: () => Promise<void>
                    close: () => Promise<void>
                }
                void dlg.close()
                await new Promise((r) => setTimeout(r, 25))
                await dlg.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#fdlg', 'dialog')
        })

        test('mdc-bottom-sheet modal enter, exit, and rapid open/close', async ({ page }) => {
            await mountFixture(
                page,
                `
                <mdc-bottom-sheet id="bs" variant="modal">
                    <div slot="header">Header</div>
                    <div>Body content</div>
                </mdc-bottom-sheet>
                `,
            )

            await page.evaluate(async () => {
                const bs = document.getElementById('bs') as HTMLElement & { show: () => Promise<void> }
                await bs.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#bs', '.sheet')

            const exitResult = await page.evaluate(async () => {
                const bs = document.getElementById('bs') as HTMLElement & { open: boolean; hide: () => Promise<void> }
                let closed = false
                bs.addEventListener('bottom-sheet-closed', () => {
                    closed = true
                }, { once: true })
                const p = bs.hide()
                await new Promise((r) => setTimeout(r, 20))
                const midClosed = closed
                await p
                return { midClosed, closed, openAfter: bs.open }
            })
            expect(exitResult.midClosed).toBe(false)
            expect(exitResult.closed).toBe(true)
            expect(exitResult.openAfter).toBe(false)

            // Rapid open -> hide -> reopen
            await page.evaluate(async () => {
                const bs = document.getElementById('bs') as HTMLElement & {
                    show: () => Promise<void>
                    hide: () => Promise<void>
                }
                void bs.show()
                await new Promise((r) => setTimeout(r, 25))
                void bs.hide()
                await new Promise((r) => setTimeout(r, 25))
                await bs.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#bs', '.sheet')
        })

        test('mdc-side-sheet modal enter, exit, and rapid open/close', async ({ page }) => {
            await mountFixture(
                page,
                `
                <mdc-side-sheet id="ss" variant="modal">
                    <span slot="headline">Side Sheet</span>
                    <div>Side sheet body</div>
                </mdc-side-sheet>
                `,
            )

            await page.evaluate(async () => {
                const ss = document.getElementById('ss') as HTMLElement & { show: () => Promise<void> }
                await ss.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#ss', '.sheet')

            const exitResult = await page.evaluate(async () => {
                const ss = document.getElementById('ss') as HTMLElement & { open: boolean; hide: () => Promise<void> }
                let closed = false
                ss.addEventListener('side-sheet-closed', () => {
                    closed = true
                }, { once: true })
                const p = ss.hide()
                await new Promise((r) => setTimeout(r, 20))
                const midClosed = closed
                await p
                return { midClosed, closed, openAfter: ss.open }
            })
            expect(exitResult.midClosed).toBe(false)
            expect(exitResult.closed).toBe(true)
            expect(exitResult.openAfter).toBe(false)

            await page.evaluate(async () => {
                const ss = document.getElementById('ss') as HTMLElement & {
                    show: () => Promise<void>
                    hide: () => Promise<void>
                }
                void ss.show()
                await new Promise((r) => setTimeout(r, 25))
                void ss.hide()
                await new Promise((r) => setTimeout(r, 25))
                await ss.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#ss', '.sheet')
        })

        test('mdc-menu + mdc-menu-submenu enter, exit, and rapid open/close', async ({ page }) => {
            await mountFixture(
                page,
                `
                <div style="padding: 80px;">
                    <mdc-menu id="menu">
                        <mdc-button slot="trigger" id="menu-btn">Open Menu</mdc-button>
                        <mdc-menu-item id="item-1">Item 1</mdc-menu-item>
                        <mdc-menu-submenu id="submenu">
                            More
                            <mdc-menu-item slot="item" id="sub-item-1">Sub 1</mdc-menu-item>
                            <mdc-menu-item id="sub-item-2">Sub 2</mdc-menu-item>
                        </mdc-menu-submenu>
                    </mdc-menu>
                </div>
                `,
            )

            await page.evaluate(async () => {
                const menu = document.getElementById('menu') as HTMLElement & { show: () => Promise<void> }
                await menu.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#menu', '.surface')

            // Open submenu
            await page.evaluate(async () => {
                const sub = document.getElementById('submenu') as HTMLElement & { show: () => Promise<void> }
                await sub.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#submenu', '.surface')

            // Rapid close & reopen menu
            await page.evaluate(async () => {
                const menu = document.getElementById('menu') as HTMLElement & {
                    show: () => Promise<void>
                    hide: () => Promise<void>
                }
                void menu.hide()
                await new Promise((r) => setTimeout(r, 20))
                await menu.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#menu', '.surface')
        })

        test('mdc-fab-menu enter, exit, and rapid open/close', async ({ page }) => {
            await mountFixture(
                page,
                `
                <div style="position: relative; height: 400px; display: flex; align-items: flex-end; justify-content: flex-end; padding: 24px;">
                    <mdc-fab-menu id="fm">
                        <mdc-fab-menu-item id="fm-1">Action 1</mdc-fab-menu-item>
                        <mdc-fab-menu-item id="fm-2">Action 2</mdc-fab-menu-item>
                    </mdc-fab-menu>
                </div>
                `,
            )

            await page.evaluate(async () => {
                const fm = document.getElementById('fm') as HTMLElement & { show: () => Promise<void> }
                await fm.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#fm', '.menu-items')

            await page.evaluate(async () => {
                const fm = document.getElementById('fm') as HTMLElement & {
                    show: () => Promise<void>
                    close: () => Promise<void>
                }
                void fm.close()
                await new Promise((r) => setTimeout(r, 20))
                await fm.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#fm', '.menu-items')
        })

        test('mdc-popover enter, exit, and rapid open/close', async ({ page }) => {
            await mountFixture(
                page,
                `
                <div style="padding: 80px;">
                    <mdc-popover id="pop">
                        <mdc-button slot="trigger">Trigger</mdc-button>
                        <div>Popover content</div>
                    </mdc-popover>
                </div>
                `,
            )

            await page.evaluate(async () => {
                const pop = document.getElementById('pop') as HTMLElement & { show: () => Promise<void> }
                await pop.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#pop', '.surface')

            await page.evaluate(async () => {
                const pop = document.getElementById('pop') as HTMLElement & {
                    show: () => Promise<void>
                    hide: () => Promise<void>
                }
                void pop.hide()
                await new Promise((r) => setTimeout(r, 20))
                await pop.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#pop', '.surface')
        })

        test('mdc-snackbar enter, exit, and rapid open/close', async ({ page }) => {
            await mountFixture(
                page,
                `
                <mdc-snackbar id="sb" duration="indefinite">
                    Saved successfully
                </mdc-snackbar>
                `,
            )

            await page.evaluate(async () => {
                const sb = document.getElementById('sb') as HTMLElement & { open: boolean }
                await new Promise<void>((resolve) => {
                    sb.addEventListener('snackbar-opened', () => resolve(), { once: true })
                    sb.open = true
                })
            })
            await assertVisibleWithOpaqueContainer(page, '#sb', '.container')

            // Rapid close and reopen
            await page.evaluate(async () => {
                const sb = document.getElementById('sb') as HTMLElement & { open: boolean }
                sb.open = false
                await new Promise((r) => setTimeout(r, 25))
                await new Promise<void>((resolve) => {
                    sb.addEventListener('snackbar-opened', () => resolve(), { once: true })
                    sb.open = true
                })
            })
            await assertVisibleWithOpaqueContainer(page, '#sb', '.container')
        })

        test('mdc-tooltip enter and exit', async ({ page }) => {
            await mountFixture(
                page,
                `
                <div style="padding: 80px;">
                    <mdc-tooltip id="tip">Tooltip text</mdc-tooltip>
                </div>
                `,
            )

            await page.evaluate(async () => {
                const tip = document.getElementById('tip') as HTMLElement & { show: () => Promise<void> }
                await new Promise<void>((resolve) => {
                    tip.addEventListener('tooltip-shown', () => resolve(), { once: true })
                    void tip.show()
                })
            })
            await assertVisibleWithOpaqueContainer(page, '#tip', '.container')

            const hiddenResult = await page.evaluate(async () => {
                const tip = document.getElementById('tip') as HTMLElement & { open: boolean; hide: () => Promise<void> }
                await new Promise<void>((resolve) => {
                    tip.addEventListener('tooltip-hidden', () => resolve(), { once: true })
                    void tip.hide()
                })
                return { open: tip.open }
            })
            expect(hiddenResult.open).toBe(false)
        })

        test('mdc-navigation-drawer modal enter, exit, and rapid open/close', async ({ page }) => {
            await mountFixture(
                page,
                `
                <mdc-navigation-drawer id="nd" variant="modal" headline="Mail">
                    <mdc-navigation-tab name="nd-tabs" value="/inbox" label="Inbox" checked>
                        <mdc-icon slot="inactive-icon">inbox</mdc-icon>
                    </mdc-navigation-tab>
                </mdc-navigation-drawer>
                `,
            )

            await page.evaluate(async () => {
                const nd = document.getElementById('nd') as HTMLElement & { show: () => Promise<void> }
                await nd.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#nd', '.drawer')

            await page.evaluate(async () => {
                const nd = document.getElementById('nd') as HTMLElement & {
                    show: () => Promise<void>
                    hide: () => Promise<void>
                }
                void nd.hide()
                await new Promise((r) => setTimeout(r, 25))
                await nd.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#nd', '.drawer')
        })

        test('mdc-navigation-rail modal (expanded-floating) enter, exit, and rapid open/close', async ({ page }) => {
            await mountFixture(
                page,
                `
                <mdc-navigation-rail id="nr-modal" variant="expanded-floating">
                    <mdc-navigation-rail-section>
                        <mdc-navigation-tab name="nr-modal-tabs" value="/home" label="Home" checked>
                            <mdc-icon slot="inactive-icon">home</mdc-icon>
                        </mdc-navigation-tab>
                    </mdc-navigation-rail-section>
                </mdc-navigation-rail>
                `,
            )

            await page.evaluate(async () => {
                const nr = document.getElementById('nr-modal') as HTMLElement & { show: () => Promise<void> }
                await nr.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#nr-modal', '.container')

            await page.evaluate(async () => {
                const nr = document.getElementById('nr-modal') as HTMLElement & {
                    show: () => Promise<void>
                    hide: () => Promise<void>
                }
                void nr.hide()
                await new Promise((r) => setTimeout(r, 25))
                await nr.show()
            })
            await assertVisibleWithOpaqueContainer(page, '#nr-modal', '.container')
        })
    })

    test.describe('2. Expand & measured-dimension animations', () => {
        test('mdc-accordion / mdc-expansion-panel expand and collapse', async ({ page }) => {
            await mountFixture(
                page,
                `
                <mdc-accordion id="acc">
                    <mdc-expansion-panel id="panel1" headline="Panel 1">
                        <div style="height: 80px;">Expanded panel body</div>
                    </mdc-expansion-panel>
                </mdc-accordion>
                `,
            )

            const initialHeight = await page.evaluate(() => {
                return document.getElementById('panel1')!.getBoundingClientRect().height
            })

            await page.evaluate(async () => {
                const panel = document.getElementById('panel1') as HTMLElement & { expand: () => Promise<void> }
                await new Promise<void>((resolve) => {
                    panel.addEventListener('expansion-panel-expanded', () => resolve(), { once: true })
                    void panel.expand()
                })
            })

            const expandedHeight = await page.evaluate(() => {
                return document.getElementById('panel1')!.getBoundingClientRect().height
            })
            expect(expandedHeight).toBeGreaterThan(initialHeight + 40)

            await page.evaluate(async () => {
                const panel = document.getElementById('panel1') as HTMLElement & { collapse: () => Promise<void> }
                await new Promise<void>((resolve) => {
                    panel.addEventListener('expansion-panel-collapsed', () => resolve(), { once: true })
                    void panel.collapse()
                })
            })

            const collapsedHeight = await page.evaluate(() => {
                return document.getElementById('panel1')!.getBoundingClientRect().height
            })
            expect(collapsedHeight).toBeLessThan(expandedHeight - 40)
        })

        test('mdc-appbar scroll collapse and expand', async ({ page }) => {
            await mountFixture(
                page,
                `
                <div style="height: 300px; display: flex; flex-direction: column;">
                    <mdc-appbar id="ab" variant="medium-flexible" scroll-behavior="collapse" scroll-target="#scroller" headline="Flexible Title" subtitle="Subtitle"></mdc-appbar>
                    <div id="scroller" style="flex: 1; overflow-y: auto;">
                        <div style="height: 1200px;">Scroll content</div>
                    </div>
                </div>
                `,
            )

            const before = await page.evaluate(() => {
                const ab = document.getElementById('ab')! as HTMLElement & { collapsed: boolean }
                const container = ab.shadowRoot!.querySelector('.container')!
                return { height: container.getBoundingClientRect().height, collapsed: ab.collapsed }
            })
            expect(before.collapsed).toBe(false)
            expect(before.height).toBeGreaterThan(90)

            await page.evaluate(async () => {
                const scroller = document.getElementById('scroller')!
                scroller.scrollTop = 200
                scroller.dispatchEvent(new Event('scroll'))
                await new Promise((r) => setTimeout(r, 250))
            })

            const afterScroll = await page.evaluate(() => {
                const ab = document.getElementById('ab')! as HTMLElement & { collapsed: boolean }
                const container = ab.shadowRoot!.querySelector('.container')!
                return { height: container.getBoundingClientRect().height, collapsed: ab.collapsed }
            })
            expect(afterScroll.collapsed).toBe(true)
            expect(afterScroll.height).toBeLessThan(before.height - 20)

            await page.evaluate(async () => {
                const scroller = document.getElementById('scroller')!
                scroller.scrollTop = 0
                scroller.dispatchEvent(new Event('scroll'))
                await new Promise((r) => setTimeout(r, 250))
            })

            const afterRestore = await page.evaluate(() => {
                const ab = document.getElementById('ab')! as HTMLElement & { collapsed: boolean }
                const container = ab.shadowRoot!.querySelector('.container')!
                return { height: container.getBoundingClientRect().height, collapsed: ab.collapsed }
            })
            expect(afterRestore.collapsed).toBe(false)
            expect(afterRestore.height).toBeGreaterThan(afterScroll.height + 20)
        })

        test('mdc-fab extended width transition without ellipsis flash', async ({ page }) => {
            await mountFixture(
                page,
                `
                <mdc-fab id="fab" show><mdc-icon slot="icon">add</mdc-icon><span>Create Item</span></mdc-fab>
                `,
            )

            const compactWidth = await page.evaluate(() => {
                const fab = document.getElementById('fab')!
                return fab.shadowRoot!.querySelector('button')!.getBoundingClientRect().width
            })

            const transitionCheck = await page.evaluate(async () => {
                const fab = document.getElementById('fab')! as HTMLElement & { extended: boolean }
                const btn = fab.shadowRoot!.querySelector('button')!
                const label = fab.shadowRoot!.querySelector('.label') as HTMLElement
                fab.extended = true
                await new Promise((r) => setTimeout(r, 30))
                const midOverflow = getComputedStyle(label).textOverflow
                await new Promise((r) => setTimeout(r, 400))
                const finalWidth = btn.getBoundingClientRect().width
                const labelOpacity = Number.parseFloat(getComputedStyle(label).opacity)
                return { midOverflow, finalWidth, labelOpacity }
            })

            expect(transitionCheck.midOverflow).toBe('clip')
            expect(transitionCheck.finalWidth).toBeGreaterThan(compactWidth + 40)
            expect(transitionCheck.labelOpacity).toBeGreaterThan(0.9)
        })

        test('mdc-fab toggling extended true/false and rapid toggle settle cleanly without stuck animations', async ({ page }) => {
            await mountFixture(
                page,
                `
                <mdc-fab id="fab" show><mdc-icon slot="icon">add</mdc-icon><span>Create Item</span></mdc-fab>
                `,
            )

            const compactWidth = await page.evaluate(() => {
                const fab = document.getElementById('fab')!
                return fab.shadowRoot!.querySelector('button')!.getBoundingClientRect().width
            })

            // Expand: verify active WAAPI/CSS animations run in real time and then settle cleanly
            await page.evaluate(async () => {
                const fab = document.getElementById('fab') as HTMLElement & { extended: boolean; updateComplete: Promise<boolean> }
                fab.extended = true
                await fab.updateComplete
            })

            await page.waitForFunction(() => {
                const fab = document.getElementById('fab')
                const anims = fab?.shadowRoot?.getAnimations() ?? []
                return anims.some((anim) => anim.playState === 'running')
            }, { timeout: 1000 })

            await page.waitForFunction(() => {
                const fab = document.getElementById('fab')
                const anims = fab?.shadowRoot?.getAnimations() ?? []
                return anims.every((anim) => anim.playState !== 'running')
            }, { timeout: 2000 })

            const afterExpand = await page.evaluate(() => {
                const fab = document.getElementById('fab')! as HTMLElement & { extended: boolean }
                const btn = fab.shadowRoot!.querySelector('button')!
                const label = fab.shadowRoot!.querySelector('.label') as HTMLElement
                const runningAnims = fab.shadowRoot!.getAnimations().filter((a) => a.playState === 'running').length
                return {
                    extended: fab.extended,
                    width: btn.getBoundingClientRect().width,
                    labelOpacity: Number.parseFloat(getComputedStyle(label).opacity),
                    runningAnims,
                }
            })
            expect(afterExpand.extended).toBe(true)
            expect(afterExpand.width).toBeGreaterThan(compactWidth + 40)
            expect(afterExpand.labelOpacity).toBeGreaterThan(0.9)
            expect(afterExpand.runningAnims).toBe(0)

            // Collapse: toggle extended back to false and verify width settles back cleanly with 0 stuck animations
            await page.evaluate(async () => {
                const fab = document.getElementById('fab') as HTMLElement & { extended: boolean; updateComplete: Promise<boolean> }
                fab.extended = false
                await fab.updateComplete
            })

            await page.waitForFunction(() => {
                const fab = document.getElementById('fab')
                const anims = fab?.shadowRoot?.getAnimations() ?? []
                return anims.every((anim) => anim.playState !== 'running')
            }, { timeout: 2000 })

            const afterCollapse = await page.evaluate(() => {
                const fab = document.getElementById('fab')! as HTMLElement & { extended: boolean }
                const btn = fab.shadowRoot!.querySelector('button')!
                const label = fab.shadowRoot!.querySelector('.label') as HTMLElement
                const runningAnims = fab.shadowRoot!.getAnimations().filter((a) => a.playState === 'running').length
                return {
                    extended: fab.extended,
                    width: btn.getBoundingClientRect().width,
                    labelDisplay: getComputedStyle(label).display,
                    runningAnims,
                }
            })
            expect(afterCollapse.extended).toBe(false)
            expect(Math.abs(afterCollapse.width - compactWidth)).toBeLessThanOrEqual(1)
            expect(afterCollapse.labelDisplay).toBe('none')
            expect(afterCollapse.runningAnims).toBe(0)

            // Rapid toggle true -> false -> true must settle cleanly at expanded width
            await page.evaluate(async () => {
                const fab = document.getElementById('fab') as HTMLElement & { extended: boolean; updateComplete: Promise<boolean> }
                fab.extended = true
                await new Promise((r) => setTimeout(r, 25))
                fab.extended = false
                await new Promise((r) => setTimeout(r, 25))
                fab.extended = true
                await fab.updateComplete
            })

            await page.waitForFunction(() => {
                const fab = document.getElementById('fab')
                const anims = fab?.shadowRoot?.getAnimations() ?? []
                return anims.every((anim) => anim.playState !== 'running')
            }, { timeout: 2000 })

            const afterRapid = await page.evaluate(() => {
                const fab = document.getElementById('fab')! as HTMLElement & { extended: boolean }
                const btn = fab.shadowRoot!.querySelector('button')!
                const label = fab.shadowRoot!.querySelector('.label') as HTMLElement
                const runningAnims = fab.shadowRoot!.getAnimations().filter((a) => a.playState === 'running').length
                return {
                    extended: fab.extended,
                    width: btn.getBoundingClientRect().width,
                    labelOpacity: Number.parseFloat(getComputedStyle(label).opacity),
                    runningAnims,
                }
            })
            expect(afterRapid.extended).toBe(true)
            expect(afterRapid.width).toBeGreaterThan(compactWidth + 40)
            expect(afterRapid.labelOpacity).toBeGreaterThan(0.9)
            expect(afterRapid.runningAnims).toBe(0)
        })

        test('mdc-fab respects prefers-reduced-motion when toggling extended', async ({ page }) => {
            await emulateA11yMedia(page, { reducedMotion: 'reduce' })
            await mountFixture(
                page,
                `
                <mdc-fab id="fab" show><mdc-icon slot="icon">add</mdc-icon><span>Create Item</span></mdc-fab>
                `,
            )

            const compactWidth = await page.evaluate(() => {
                const fab = document.getElementById('fab')!
                return fab.shadowRoot!.querySelector('button')!.getBoundingClientRect().width
            })

            const reducedExpand = await page.evaluate(async () => {
                const fab = document.getElementById('fab') as HTMLElement & { extended: boolean; updateComplete: Promise<boolean> }
                fab.extended = true
                await fab.updateComplete
                await new Promise((r) => requestAnimationFrame(() => r(undefined)))
                const btn = fab.shadowRoot!.querySelector('button')!
                return {
                    width: btn.getBoundingClientRect().width,
                    animCount: fab.shadowRoot!.getAnimations().length,
                }
            })
            expect(reducedExpand.animCount).toBe(0)
            expect(reducedExpand.width).toBeGreaterThan(compactWidth + 40)

            const reducedCollapse = await page.evaluate(async () => {
                const fab = document.getElementById('fab') as HTMLElement & { extended: boolean; updateComplete: Promise<boolean> }
                fab.extended = false
                await fab.updateComplete
                await new Promise((r) => requestAnimationFrame(() => r(undefined)))
                const btn = fab.shadowRoot!.querySelector('button')!
                return {
                    width: btn.getBoundingClientRect().width,
                    animCount: fab.shadowRoot!.getAnimations().length,
                }
            })
            expect(reducedCollapse.animCount).toBe(0)
            expect(Math.abs(reducedCollapse.width - compactWidth)).toBeLessThanOrEqual(1)
        })

        test('mdc-navigation-rail expand and collapse', async ({ page }) => {
            await mountFixture(
                page,
                `
                <div style="height: 400px;">
                    <mdc-navigation-rail id="nr" variant="collapsed">
                        <mdc-navigation-rail-section>
                            <mdc-navigation-tab name="nr-tabs" value="/a" label="Inbox" checked>
                                <mdc-icon slot="inactive-icon">inbox</mdc-icon>
                            </mdc-navigation-tab>
                        </mdc-navigation-rail-section>
                    </mdc-navigation-rail>
                </div>
                `,
            )

            const collapsedWidth = await page.evaluate(() => {
                const nr = document.getElementById('nr')!
                return nr.shadowRoot!.querySelector('.container')!.getBoundingClientRect().width
            })

            await page.evaluate(async () => {
                const nr = document.getElementById('nr') as HTMLElement & { expand: () => Promise<void> }
                await nr.expand()
                await new Promise((r) => setTimeout(r, 350))
            })

            const expandedWidth = await page.evaluate(() => {
                const nr = document.getElementById('nr')!
                return nr.shadowRoot!.querySelector('.container')!.getBoundingClientRect().width
            })
            expect(expandedWidth).toBeGreaterThan(collapsedWidth + 60)

            await page.evaluate(async () => {
                const nr = document.getElementById('nr') as HTMLElement & { collapse: () => Promise<void> }
                await nr.collapse()
                await new Promise((r) => setTimeout(r, 350))
            })

            const recollapsedWidth = await page.evaluate(() => {
                const nr = document.getElementById('nr')!
                return nr.shadowRoot!.querySelector('.container')!.getBoundingClientRect().width
            })
            expect(recollapsedWidth).toBeLessThan(expandedWidth - 60)
        })

        test('mdc-search-bar -> mdc-search-view open and close', async ({ page }) => {
            await mountFixture(
                page,
                `
                <mdc-search-bar id="sbar" for="sview" supporting-text="Search..."></mdc-search-bar>
                <mdc-search-view id="sview" for="sbar" supporting-text="Search..."></mdc-search-view>
                `,
            )

            await page.locator('#sbar').click()
            await page.waitForTimeout(350)

            const openState = await page.evaluate(() => {
                const sv = document.getElementById('sview')! as HTMLElement & { open: boolean }
                const dlg = sv.shadowRoot?.querySelector('.dialog') ?? sv
                const rect = dlg.getBoundingClientRect()
                return { open: sv.open, width: rect.width, height: rect.height }
            })
            expect(openState.open).toBe(true)
            expect(openState.width).toBeGreaterThan(0)
            expect(openState.height).toBeGreaterThan(0)

            await page.evaluate(async () => {
                const sv = document.getElementById('sview')! as HTMLElement & { close: () => void }
                sv.close()
                await new Promise((r) => setTimeout(r, 350))
            })

            const closedState = await page.evaluate(() => {
                const sv = document.getElementById('sview')! as HTMLElement & { open: boolean }
                return { open: sv.open }
            })
            expect(closedState.open).toBe(false)
        })

        test('mdc-search-view WAAPI expand and collapse transitions settle cleanly in fullscreen and docked variants', async ({ page }) => {
            await mountFixture(
                page,
                `
                <div style="padding: 24px;">
                    <mdc-search-bar id="sbar" for="sview" supporting-text="Search items"></mdc-search-bar>
                    <mdc-search-view id="sview" for="sbar" supporting-text="Search items">
                        <div>Suggestion A</div>
                        <div>Suggestion B</div>
                    </mdc-search-view>
                </div>
                `,
            )

            // Fullscreen expand: capture running WAAPI animation, then wait for 'opened' & settle
            const openedPromise = page.evaluate(() => new Promise<void>((resolve) => {
                document.getElementById('sview')!.addEventListener('opened', () => resolve(), { once: true })
            }))
            await page.locator('#sbar').click()

            await page.waitForFunction(() => {
                const sv = document.getElementById('sview')
                const dlg = sv?.shadowRoot?.querySelector('.dialog')
                return Boolean(dlg && dlg.getAnimations().some((a) => a.playState === 'running'))
            }, { timeout: 1000 })

            await openedPromise

            const afterOpen = await page.evaluate(() => {
                const sv = document.getElementById('sview')! as HTMLElement & { open: boolean }
                const dlg = sv.shadowRoot!.querySelector<HTMLDialogElement>('.dialog')!
                const runningAnims = sv.shadowRoot!.getAnimations().filter((a) => a.playState === 'running').length
                return {
                    open: sv.open,
                    dialogOpen: dlg.open,
                    opacity: Number.parseFloat(getComputedStyle(dlg).opacity),
                    runningAnims,
                }
            })
            expect(afterOpen.open).toBe(true)
            expect(afterOpen.dialogOpen).toBe(true)
            expect(afterOpen.opacity).toBeGreaterThan(0.9)
            expect(afterOpen.runningAnims).toBe(0)

            // Fullscreen collapse: capture running WAAPI exit animation while dialog remains open, then wait for 'closed'
            const closedPromise = page.evaluate(() => new Promise<void>((resolve) => {
                document.getElementById('sview')!.addEventListener('closed', () => resolve(), { once: true })
            }))
            await page.evaluate(() => {
                const sv = document.getElementById('sview')! as HTMLElement & { close: () => void }
                sv.close()
            })

            await page.waitForFunction(() => {
                const sv = document.getElementById('sview')
                const dlg = sv?.shadowRoot?.querySelector<HTMLDialogElement>('.dialog')
                return Boolean(dlg && dlg.open && dlg.getAnimations().some((a) => a.playState === 'running'))
            }, { timeout: 1000 })

            await closedPromise

            const afterClose = await page.evaluate(() => {
                const sv = document.getElementById('sview')! as HTMLElement & { open: boolean }
                const dlg = sv.shadowRoot!.querySelector<HTMLDialogElement>('.dialog')!
                const runningAnims = sv.shadowRoot!.getAnimations().filter((a) => a.playState === 'running').length
                return {
                    open: sv.open,
                    dialogOpen: dlg.open,
                    runningAnims,
                    activeId: document.activeElement?.id ?? '',
                }
            })
            expect(afterClose.open).toBe(false)
            expect(afterClose.dialogOpen).toBe(false)
            expect(afterClose.runningAnims).toBe(0)
            expect(afterClose.activeId).toBe('sbar')

            // Docked variant expand & collapse WAAPI transition
            await page.evaluate(async () => {
                const sv = document.getElementById('sview')! as HTMLElement & { variant: string; updateComplete: Promise<boolean> }
                sv.variant = 'docked'
                await sv.updateComplete
            })

            const dockedOpened = page.evaluate(() => new Promise<void>((resolve) => {
                document.getElementById('sview')!.addEventListener('opened', () => resolve(), { once: true })
            }))
            await page.locator('#sbar').click()
            await page.waitForFunction(() => {
                const sv = document.getElementById('sview')
                const dlg = sv?.shadowRoot?.querySelector('.dialog.docked')
                return Boolean(dlg && dlg.getAnimations().some((a) => a.playState === 'running'))
            }, { timeout: 1000 })
            await dockedOpened

            const dockedClosed = page.evaluate(() => new Promise<void>((resolve) => {
                document.getElementById('sview')!.addEventListener('closed', () => resolve(), { once: true })
            }))
            await page.evaluate(() => {
                const sv = document.getElementById('sview')! as HTMLElement & { close: () => void }
                sv.close()
            })
            await dockedClosed

            const afterDockedClose = await page.evaluate(() => {
                const sv = document.getElementById('sview')! as HTMLElement & { open: boolean }
                const dlg = sv.shadowRoot!.querySelector<HTMLDialogElement>('.dialog')!
                return {
                    open: sv.open,
                    dialogOpen: dlg.open,
                    runningAnims: sv.shadowRoot!.getAnimations().filter((a) => a.playState === 'running').length,
                }
            })
            expect(afterDockedClose.open).toBe(false)
            expect(afterDockedClose.dialogOpen).toBe(false)
            expect(afterDockedClose.runningAnims).toBe(0)
        })

        test('mdc-search-view respects prefers-reduced-motion during expand and collapse', async ({ page }) => {
            await mountFixture(
                page,
                `
                <mdc-search-bar id="sbar" for="sview" supporting-text="Search..."></mdc-search-bar>
                <mdc-search-view id="sview" for="sbar" supporting-text="Search..."></mdc-search-view>
                `,
            )
            await emulateA11yMedia(page, { reducedMotion: 'reduce' })

            const openedPromise = page.evaluate(() => new Promise<void>((resolve) => {
                document.getElementById('sview')!.addEventListener('opened', () => resolve(), { once: true })
            }))
            await page.locator('#sbar').click()
            await openedPromise

            const openReduced = await page.evaluate(() => {
                const sv = document.getElementById('sview')! as HTMLElement & { open: boolean }
                return {
                    open: sv.open,
                    animCount: sv.shadowRoot!.getAnimations().length,
                }
            })
            expect(openReduced.open).toBe(true)
            expect(openReduced.animCount).toBe(0)

            const closedPromise = page.evaluate(() => new Promise<void>((resolve) => {
                document.getElementById('sview')!.addEventListener('closed', () => resolve(), { once: true })
            }))
            await page.evaluate(() => {
                const sv = document.getElementById('sview')! as HTMLElement & { close: () => void }
                sv.close()
            })
            await closedPromise

            const closeReduced = await page.evaluate(() => {
                const sv = document.getElementById('sview')! as HTMLElement & { open: boolean }
                return {
                    open: sv.open,
                    animCount: sv.shadowRoot!.getAnimations().length,
                }
            })
            expect(closeReduced.open).toBe(false)
            expect(closeReduced.animCount).toBe(0)
        })

        test('mdc-tabs active indicator slide', async ({ page }) => {
            await mountFixture(
                page,
                `
                <mdc-tabs id="tabs" style="width: 400px;">
                    <mdc-tab id="t0">Tab One</mdc-tab>
                    <mdc-tab id="t1">Tab Two</mdc-tab>
                    <mdc-tab id="t2">Tab Three</mdc-tab>
                </mdc-tabs>
                `,
            )

            const rect0 = await page.evaluate(() => document.getElementById('t0')!.getBoundingClientRect())
            const rect2 = await page.evaluate(() => document.getElementById('t2')!.getBoundingClientRect())

            await page.locator('#t2').click()
            await page.waitForTimeout(350)

            const activeAfter = await page.evaluate(() => {
                const tabs = document.getElementById('tabs')! as HTMLElement & { activeTabIndex: number }
                const t2 = document.getElementById('t2')!
                const indicator = t2.shadowRoot?.querySelector('.indicator')
                return {
                    activeTabIndex: tabs.activeTabIndex,
                    indicatorLeft: indicator ? indicator.getBoundingClientRect().left : null,
                }
            })

            expect(activeAfter.activeTabIndex).toBe(2)
            expect(activeAfter.indicatorLeft).not.toBeNull()
            expect(activeAfter.indicatorLeft!).toBeGreaterThan(rect0.right)
            expect(activeAfter.indicatorLeft!).toBeLessThan(rect2.right)
        })
    })

    test.describe('3. Continuous & feedback animations', () => {
        test('checkbox, switch, and radio-button state transitions', async ({ page }) => {
            await mountFixture(
                page,
                `
                <mdc-checkbox id="cb"></mdc-checkbox>
                <mdc-switch id="sw"></mdc-switch>
                <mdc-radio-button id="rb" name="g" value="1"></mdc-radio-button>
                `,
            )

            await page.locator('#cb').click()
            await page.locator('#sw').click()
            await page.locator('#rb').click()
            await page.waitForTimeout(250)

            const state = await page.evaluate(() => ({
                cb: (document.getElementById('cb') as HTMLElement & { checked: boolean }).checked,
                sw: (document.getElementById('sw') as HTMLElement & { selected: boolean }).selected,
                rb: (document.getElementById('rb') as HTMLElement & { checked: boolean }).checked,
            }))
            expect(state.cb).toBe(true)
            expect(state.sw).toBe(true)
            expect(state.rb).toBe(true)
        })

        test('mdc-ripple activates on pointerdown', async ({ page }) => {
            await mountFixture(
                page,
                `
                <mdc-button id="rip-btn">Press Me</mdc-button>
                `,
            )

            const btn = page.locator('#rip-btn')
            const box = await btn.boundingBox()
            expect(box).not.toBeNull()

            await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2)
            await page.mouse.down()
            await page.waitForTimeout(50)

            const rippleState = await page.evaluate(() => {
                const btnEl = document.getElementById('rip-btn')!
                const ripple = btnEl.shadowRoot?.querySelector('mdc-ripple')
                const surface = ripple?.shadowRoot?.querySelector('.surface')
                const pressedLayer = ripple?.shadowRoot?.querySelector('.press-state-layer')
                const anims = ripple?.shadowRoot ? ripple.shadowRoot.getAnimations() : []
                return {
                    hasRipple: Boolean(ripple),
                    hasPressedClass: surface?.classList.contains('pressed') ?? false,
                    pressedOpacity: pressedLayer ? Number.parseFloat(getComputedStyle(pressedLayer).opacity) : 0,
                    animCount: anims.length,
                }
            })

            await page.mouse.up()

            expect(rippleState.hasRipple).toBe(true)
            expect(rippleState.hasPressedClass || rippleState.pressedOpacity > 0 || rippleState.animCount > 0).toBe(true)
        })

        test('mdc-focus-ring activates on keyboard focus', async ({ page }) => {
            await mountFixture(
                page,
                `
                <button id="before">Before</button>
                <mdc-button id="focus-btn">Focusable</mdc-button>
                `,
            )

            await page.locator('#before').focus()
            await page.keyboard.press('Tab')
            await page.waitForTimeout(50)

            const ringVisible = await page.evaluate(() => {
                const btn = document.getElementById('focus-btn')!
                const ring = btn.shadowRoot?.querySelector('mdc-focus-ring') as HTMLElement & { focused: boolean } | null
                return ring?.focused ?? ring?.hasAttribute('focused') ?? false
            })
            expect(ringVisible).toBe(true)
        })

        test('progress-indicator, expressive-progress-indicator, wavy-progress-indicator, loading-indicator, and skeleton active animations', async ({ page }) => {
            await mountFixture(
                page,
                `
                <div style="display: flex; flex-direction: column; gap: 16px; width: 240px;">
                    <mdc-progress-indicator id="pi" indeterminate></mdc-progress-indicator>
                    <mdc-expressive-progress-indicator id="epi" indeterminate></mdc-expressive-progress-indicator>
                    <mdc-wavy-progress-indicator id="wpi" indeterminate></mdc-wavy-progress-indicator>
                    <mdc-loading-indicator id="li" indeterminate></mdc-loading-indicator>
                    <mdc-skeleton id="sk" animation="shimmer" style="width: 200px; height: 24px;"></mdc-skeleton>
                </div>
                `,
            )

            await page.waitForTimeout(100)

            // CSS/WAAPI animations on pi, epi, sk
            const animCounts = await page.evaluate(() => {
                const countAnims = (id: string) => {
                    const el = document.getElementById(id)!
                    return el.shadowRoot ? el.shadowRoot.getAnimations().length : 0
                }
                return {
                    pi: countAnims('pi'),
                    epi: countAnims('epi'),
                    sk: countAnims('sk'),
                }
            })
            expect(animCounts.pi).toBeGreaterThan(0)
            expect(animCounts.epi).toBeGreaterThan(0)
            expect(animCounts.sk).toBeGreaterThan(0)

            // rAF-driven SVG path/transform animations on wavy-progress-indicator & loading-indicator
            const snapshot1 = await page.evaluate(() => {
                const wpi = document.getElementById('wpi')!
                const li = document.getElementById('li')!
                const wpiPath = wpi.shadowRoot?.querySelector('.active-path')?.getAttribute('d') ?? ''
                const liPathEl = li.shadowRoot?.querySelector('path')
                const liPath = liPathEl?.getAttribute('d') ?? ''
                const liTransform = liPathEl?.getAttribute('transform') ?? ''
                return { wpiPath, liPath, liTransform }
            })

            await page.waitForTimeout(150)

            const snapshot2 = await page.evaluate(() => {
                const wpi = document.getElementById('wpi')!
                const li = document.getElementById('li')!
                const wpiPath = wpi.shadowRoot?.querySelector('.active-path')?.getAttribute('d') ?? ''
                const liPathEl = li.shadowRoot?.querySelector('path')
                const liPath = liPathEl?.getAttribute('d') ?? ''
                const liTransform = liPathEl?.getAttribute('transform') ?? ''
                return { wpiPath, liPath, liTransform }
            })

            expect(snapshot2.wpiPath).not.toBe(snapshot1.wpiPath)
            expect(snapshot2.liPath !== snapshot1.liPath || snapshot2.liTransform !== snapshot1.liTransform).toBe(true)
        })
    })
})
