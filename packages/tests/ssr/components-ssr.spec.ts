/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { loadSsrEnvironment } from './ssr-render-helper.ts'

const DsdsPattern = /<template\b[^>]*\bshadowrootmode="open"/

describe('SSR & Declarative Shadow DOM rendering for all @sandlada/mdc components', async () => {
    const env = await loadSsrEnvironment()

    it('registers all expected @sandlada/mdc custom elements under SSR DOM shim', () => {
        assert.ok(
            env.registeredTags.length >= 100,
            `Expected at least 100 registered @sandlada/mdc tags, got ${env.registeredTags.length}`,
        )
    })

    it('renders every registered @sandlada/mdc component via @lit-labs/ssr with valid DSD output', async () => {
        const failures: Array<{ tag: string; reason: string }> = []

        for (const tag of env.registeredTags) {
            try {
                const html = await env.renderTag(tag)
                if (!DsdsPattern.test(html)) {
                    failures.push({
                        tag,
                        reason: `Missing <template shadowrootmode="open"> in SSR output: ${html.slice(0, 140)}`,
                    })
                } else if (!html.includes('</template>') || !html.includes(`</${tag}>`)) {
                    failures.push({
                        tag,
                        reason: `Malformed DSD template or closing tag for <${tag}>`,
                    })
                }
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error)
                failures.push({ tag, reason: message })
            }
        }

        assert.equal(
            failures.length,
            0,
            `${failures.length}/${env.registeredTags.length} components failed SSR:\n${failures.map((f) => `  - ${f.tag}: ${f.reason}`).join('\n')}`,
        )
    })

    it('preserves attributes and light DOM children alongside DSD for configured components', async () => {
        const markup = `
            <mdc-badge id="ssr-badge" value="7"></mdc-badge>
            <mdc-card id="ssr-card" variant="outlined">SSR Card</mdc-card>
            <mdc-checkbox id="ssr-cb" checked aria-label="Accept"></mdc-checkbox>
            <mdc-chip id="ssr-chip" label="Filter"></mdc-chip>
            <mdc-divider id="ssr-div"></mdc-divider>
            <mdc-icon id="ssr-icon">home</mdc-icon>
            <mdc-progress-indicator id="ssr-prog" value="0.5"></mdc-progress-indicator>
            <mdc-radio-button id="ssr-rb" name="opt" value="1" checked aria-label="Option"></mdc-radio-button>
            <mdc-slider id="ssr-slider" value="40" aria-label="Level"></mdc-slider>
            <mdc-switch id="ssr-switch" selected aria-label="Enable"></mdc-switch>
            <mdc-tabs id="ssr-tabs" active-tab-index="0">
                <mdc-tab id="ssr-tab-1">First</mdc-tab>
                <mdc-tab id="ssr-tab-2">Second</mdc-tab>
            </mdc-tabs>
            <mdc-text-field id="ssr-tf" label="Email" variant="outlined"></mdc-text-field>
            <mdc-typography id="ssr-typo" variant="body-medium">Body</mdc-typography>
        `
        const rendered = await env.renderMarkup(markup)

        assert.match(rendered, DsdsPattern)
        assert.ok(rendered.includes('SSR Card'))
        assert.ok(rendered.includes('First'))
        assert.ok(rendered.includes('Second'))
        assert.ok(rendered.includes('defer-hydration'), 'Nested custom elements should carry defer-hydration')
    })
})
