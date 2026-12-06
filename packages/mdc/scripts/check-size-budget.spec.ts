/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
    collectInternalClosure,
    extractRelativeImports,
    measureAllComponents,
    measureComponentEntry,
    resolveInternalModule,
    runSizeBudgetCheck,
    validateSizeBudgets,
} from './check-size-budget.js'

const TempDirs: string[] = []

function createTempBuildDir(): string {
    const dir = mkdtempSync(join(tmpdir(), 'mdc-size-budget-'))
    TempDirs.push(dir)
    return dir
}

function writeFiles(root: string, files: Record<string, string>): void {
    for (const [relPath, content] of Object.entries(files)) {
        const fullPath = join(root, relPath)
        mkdirSync(join(fullPath, '..'), { recursive: true })
        writeFileSync(fullPath, content, 'utf8')
    }
}

afterEach(() => {
    while (TempDirs.length > 0) {
        const dir = TempDirs.pop()
        if (dir && existsSync(dir)) {
            rmSync(dir, { recursive: true, force: true })
        }
    }
})

describe('extractRelativeImports', () => {
    it('extracts static, side-effect, re-export, and dynamic relative imports while ignoring externals, comments, and strings', () => {
        const source = `
// import { commented } from './commented.js'
/* export * from './block-comment.js' */
const fake = "import { x } from './string-literal.js'"
import { LitElement } from 'lit'
import { a } from './alpha.js'
import './side-effect.js'
export { b } from './beta.js'
export * from '../shared/util.js'
const loader = () => import('./lazy.js')
`
        expect(extractRelativeImports(source)).toEqual([
            './alpha.js',
            './side-effect.js',
            './beta.js',
            '../shared/util.js',
            './lazy.js',
        ])
    })
})

describe('resolveInternalModule', () => {
    it('resolves .js, extensionless, and directory index targets inside buildDir', () => {
        const buildDir = createTempBuildDir()
        writeFiles(buildDir, {
            'components/button/index.js': '',
            'components/button/button.js': '',
            'utils/style/index.js': '',
        })
        const from = join(buildDir, 'components/button/index.js')

        expect(resolveInternalModule(from, './button.js', buildDir)).toBe(resolve(buildDir, 'components/button/button.js'))
        expect(resolveInternalModule(from, './button', buildDir)).toBe(resolve(buildDir, 'components/button/button.js'))
        expect(resolveInternalModule(from, '../../utils/style', buildDir)).toBe(resolve(buildDir, 'utils/style/index.js'))
    })

    it('throws when the target does not exist or escapes buildDir', () => {
        const root = createTempBuildDir()
        const buildDir = join(root, 'build')
        writeFiles(root, {
            'outside.js': 'export const x = 1',
            'build/components/button/index.js': '',
        })
        const from = join(buildDir, 'components/button/index.js')

        expect(() => resolveInternalModule(from, './missing.js', buildDir)).toThrow(/Unresolved internal import/)
        expect(() => resolveInternalModule(from, '../../../outside.js', buildDir)).toThrow(/escapes build directory/)
    })
})

describe('collectInternalClosure & measureComponentEntry', () => {
    it('traverses transitive internal dependencies, handles cycles, and computes gzipped closure bytes', () => {
        const buildDir = createTempBuildDir()
        writeFiles(buildDir, {
            'components/button/index.js': `export { Button } from './button.js'\n`,
            'components/button/button.js': `import { helper } from '../../utils/helper.js'\nimport './cycle-a.js'\nexport class Button { render() { return helper() } }\n`,
            'components/button/cycle-a.js': `import './cycle-b.js'\nexport const a = 1\n`,
            'components/button/cycle-b.js': `import './cycle-a.js'\nexport const b = 2\n`,
            'utils/helper.js': `import { LitElement } from 'lit'\nexport const helper = () => LitElement\n`,
        })

        const entry = join(buildDir, 'components/button/index.js')
        const closure = collectInternalClosure(entry, buildDir)
        expect(closure).toHaveLength(5)

        const metrics = measureComponentEntry('button', entry, buildDir)
        expect(metrics.name).toBe('button')
        expect(metrics.chunkCount).toBe(5)
        expect(metrics.entryGzipBytes).toBeGreaterThan(0)
        expect(metrics.gzipBytes).toBeGreaterThan(metrics.entryGzipBytes)
        expect(metrics.forbiddenImports).toEqual([])
    })
})

describe('measureAllComponents & validateSizeBudgets', () => {
    it('passes when all measured components satisfy budgets and fails on size, chunk, coverage, or barrel violations', () => {
        const buildDir = createTempBuildDir()
        writeFiles(buildDir, {
            'components/alpha/index.js': `export const alpha = 'alpha-component-code'\n`,
            'components/beta/index.js': `import '../../utils/index.js'\nexport const beta = 'beta-component-code'\n`,
            'utils/index.js': `export const everything = true\n`,
        })

        const measurements = measureAllComponents(buildDir)
        expect(measurements.map((m) => m.name)).toEqual(['alpha', 'beta'])

        const alphaMeasurement = measurements[0]
        const betaMeasurement = measurements[1]

        const passing = validateSizeBudgets([alphaMeasurement], {
            components: {
                alpha: {
                    maxGzipBytes: alphaMeasurement.gzipBytes + 100,
                    maxChunks: alphaMeasurement.chunkCount,
                },
            },
        })
        expect(passing.passed).toBe(true)
        expect(passing.failures).toEqual([])

        const failingSizeAndChunks = validateSizeBudgets([alphaMeasurement], {
            components: {
                alpha: {
                    maxGzipBytes: alphaMeasurement.gzipBytes - 1,
                    maxChunks: 0.5,
                },
            },
        })
        expect(failingSizeAndChunks.passed).toBe(false)
        expect(failingSizeAndChunks.failures.some((f) => f.reason.includes('ESM+gzip closure'))).toBe(true)
        expect(failingSizeAndChunks.failures.some((f) => f.reason.includes('Internal chunk count'))).toBe(true)

        const failingCoverageAndBarrel = validateSizeBudgets([alphaMeasurement, betaMeasurement], {
            components: {
                beta: {
                    maxGzipBytes: betaMeasurement.gzipBytes + 100,
                    maxChunks: 10,
                },
                gamma: {
                    maxGzipBytes: 1000,
                    maxChunks: 5,
                },
            },
        })
        expect(failingCoverageAndBarrel.passed).toBe(false)
        expect(failingCoverageAndBarrel.missingFromBudget).toEqual(['alpha'])
        expect(failingCoverageAndBarrel.missingFromBuild).toEqual(['gamma'])
        expect(failingCoverageAndBarrel.failures.some((f) => f.reason.includes('Tree-shaking violation'))).toBe(true)
    })

    it('throws when build directory is missing or budget config is invalid', () => {
        const emptyRoot = createTempBuildDir()
        expect(() => measureAllComponents(join(emptyRoot, 'nonexistent'))).toThrow(/Run "pnpm run build" first/)
        expect(() => validateSizeBudgets([], {})).toThrow(/Invalid size-budget configuration/)
    })
})

describe('repository size-budget.json', () => {
    it('matches package.json component exports and passes against built output when present', () => {
        const packageRoot = resolve(import.meta.dirname, '..')
        const pkg = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8'))
        const budget = JSON.parse(readFileSync(join(packageRoot, 'size-budget.json'), 'utf8'))

        const exportedComponents = Object.keys(pkg.exports)
            .filter((key) => key.startsWith('./components/'))
            .map((key) => key.slice('./components/'.length))
            .sort()
        const budgetedComponents = Object.keys(budget.components).sort()

        expect(budgetedComponents).toEqual(exportedComponents)

        if (existsSync(join(packageRoot, 'build', 'components'))) {
            const report = runSizeBudgetCheck({ packageRoot })
            expect(report.passed, JSON.stringify(report.failures)).toBe(true)
        }
    }, 30_000)
})
