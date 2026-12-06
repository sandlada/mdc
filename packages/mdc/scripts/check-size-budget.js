/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { ts } from '@custom-elements-manifest/analyzer'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const ForbiddenBarrelPaths = new Set(['index.js', 'components/index.js', 'utils/index.js'])

/**
 * Deterministic ASCII/code-point comparator (locale-independent).
 *
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function compareStrings(a, b) {
    if (a === b) return 0
    return a < b ? -1 : 1
}

/**
 * Normalizes path separators to POSIX forward slashes.
 *
 * @param {string} pathValue
 * @returns {string}
 */
function toPosixPath(pathValue) {
    return pathValue.split(sep).join('/')
}

/**
 * Extracts relative ESM import/re-export specifiers from JavaScript source.
 *
 * @param {string} sourceText
 * @returns {string[]}
 */
export function extractRelativeImports(sourceText) {
    const preProcessed = ts.preProcessFile(sourceText, true, true)
    const specifiers = []
    for (const entry of preProcessed.importedFiles) {
        if (entry.fileName.startsWith('./') || entry.fileName.startsWith('../')) {
            specifiers.push(entry.fileName)
        }
    }
    return specifiers
}

/**
 * Resolves a relative ESM specifier inside the build directory.
 *
 * @param {string} fromFile
 * @param {string} specifier
 * @param {string} buildDir
 * @returns {string}
 */
export function resolveInternalModule(fromFile, specifier, buildDir) {
    const resolvedBuildDir = resolve(buildDir)
    const candidateBase = resolve(dirname(fromFile), specifier)
    const candidates = [candidateBase, `${candidateBase}.js`, join(candidateBase, 'index.js')]

    for (const candidate of candidates) {
        if (existsSync(candidate) && statSync(candidate).isFile()) {
            const relToBuild = relative(resolvedBuildDir, candidate)
            if (relToBuild.startsWith('..') || relToBuild === '') {
                throw new Error(`Internal import "${specifier}" from "${fromFile}" escapes build directory "${resolvedBuildDir}".`)
            }
            return candidate
        }
    }

    throw new Error(`Unresolved internal import "${specifier}" referenced from "${fromFile}".`)
}

/**
 * Collects the sorted internal ESM module closure for a component entry file.
 *
 * @param {string} entryFile
 * @param {string} buildDir
 * @param {Map<string, string[]>} [importCache]
 * @returns {string[]}
 */
export function collectInternalClosure(entryFile, buildDir, importCache = new Map()) {
    const resolvedBuildDir = resolve(buildDir)
    const visited = new Set()
    const stack = [resolve(entryFile)]

    while (stack.length > 0) {
        const current = stack.pop()
        if (!current || visited.has(current)) {
            continue
        }
        if (!existsSync(current) || !statSync(current).isFile()) {
            throw new Error(`Component entry or internal module does not exist: ${current}`)
        }
        visited.add(current)

        let specifiers = importCache.get(current)
        if (!specifiers) {
            const sourceText = readFileSync(current, 'utf8')
            specifiers = extractRelativeImports(sourceText)
            importCache.set(current, specifiers)
        }

        for (const specifier of specifiers) {
            const target = resolveInternalModule(current, specifier, resolvedBuildDir)
            if (!visited.has(target)) {
                stack.push(target)
            }
        }
    }

    return Array.from(visited).sort(compareStrings)
}

/**
 * Measures raw and gzipped ESM sizes for a single component entry and its internal closure.
 *
 * @param {string} name
 * @param {string} entryFile
 * @param {string} buildDir
 * @param {Map<string, string[]>} [importCache]
 * @returns {{
 *   name: string,
 *   entryFile: string,
 *   entryRawBytes: number,
 *   entryGzipBytes: number,
 *   rawBytes: number,
 *   gzipBytes: number,
 *   chunkCount: number,
 *   relativeFiles: string[],
 *   forbiddenImports: string[],
 * }}
 */
export function measureComponentEntry(name, entryFile, buildDir, importCache = new Map(), bufferCache = new Map()) {
    const resolvedBuildDir = resolve(buildDir)
    const resolvedEntry = resolve(entryFile)
    const readCached = (filePath) => {
        let buf = bufferCache.get(filePath)
        if (!buf) {
            buf = readFileSync(filePath)
            bufferCache.set(filePath, buf)
        }
        return buf
    }

    const entryBuffer = readCached(resolvedEntry)
    const entryGzipBytes = gzipSync(entryBuffer, { level: 9 }).length

    const closure = collectInternalClosure(resolvedEntry, resolvedBuildDir, importCache)
    const buffers = closure.map((filePath) => readCached(filePath))
    const combinedBuffer = Buffer.concat(buffers)
    const gzipBytes = gzipSync(combinedBuffer, { level: 9 }).length
    const relativeFiles = closure.map((filePath) => toPosixPath(relative(resolvedBuildDir, filePath))).sort(compareStrings)
    const forbiddenImports = relativeFiles.filter((relPath) => ForbiddenBarrelPaths.has(relPath))

    return {
        name,
        entryFile: toPosixPath(relative(resolvedBuildDir, resolvedEntry)),
        entryRawBytes: entryBuffer.length,
        entryGzipBytes,
        rawBytes: combinedBuffer.length,
        gzipBytes,
        chunkCount: closure.length,
        relativeFiles,
        forbiddenImports,
    }
}

/**
 * Measures all built component entries under `<buildDir>/components/*\/index.js`.
 *
 * @param {string} buildDir
 * @returns {Array<ReturnType<typeof measureComponentEntry>>}
 */
export function measureAllComponents(buildDir) {
    const resolvedBuildDir = resolve(buildDir)
    const componentsDir = join(resolvedBuildDir, 'components')
    if (!existsSync(componentsDir) || !statSync(componentsDir).isDirectory()) {
        throw new Error(`Built components directory not found at "${componentsDir}". Run "pnpm run build" first.`)
    }

    const componentNames = readdirSync(componentsDir)
        .filter((entry) => {
            const indexPath = join(componentsDir, entry, 'index.js')
            return existsSync(indexPath) && statSync(indexPath).isFile()
        })
        .sort(compareStrings)

    if (componentNames.length === 0) {
        throw new Error(`No built component entries found under "${componentsDir}". Run "pnpm run build" first.`)
    }

    const importCache = new Map()
    const bufferCache = new Map()
    return componentNames.map((name) =>
        measureComponentEntry(name, join(componentsDir, name, 'index.js'), resolvedBuildDir, importCache, bufferCache),
    )
}

/**
 * Validates measured component sizes and tree-shaking invariants against a budget configuration.
 *
 * @param {Array<ReturnType<typeof measureComponentEntry>>} measurements
 * @param {{ components?: Record<string, { maxGzipBytes: number, maxChunks?: number }> }} budgetConfig
 * @returns {{
 *   passed: boolean,
 *   failures: Array<{ component: string, reason: string }>,
 *   missingFromBudget: string[],
 *   missingFromBuild: string[],
 *   results: Array<{
 *     name: string,
 *     gzipBytes: number,
 *     maxGzipBytes: number | null,
 *     chunkCount: number,
 *     maxChunks: number | null,
 *     passed: boolean,
 *   }>,
 * }}
 */
export function validateSizeBudgets(measurements, budgetConfig) {
    if (!budgetConfig || typeof budgetConfig !== 'object' || !budgetConfig.components || typeof budgetConfig.components !== 'object') {
        throw new Error('Invalid size-budget configuration: expected a "components" object.')
    }

    const budgets = budgetConfig.components
    const measurementMap = new Map(measurements.map((item) => [item.name, item]))

    const missingFromBudget = measurements
        .map((item) => item.name)
        .filter((name) => !Object.prototype.hasOwnProperty.call(budgets, name))
        .sort(compareStrings)

    const missingFromBuild = Object.keys(budgets)
        .filter((name) => !measurementMap.has(name))
        .sort(compareStrings)

    const failures = []
    const results = []

    for (const name of missingFromBudget) {
        failures.push({
            component: name,
            reason: `Built component "${name}" is missing from size-budget.json.`,
        })
    }

    for (const name of missingFromBuild) {
        failures.push({
            component: name,
            reason: `Budgeted component "${name}" was not found in build/components.`,
        })
    }

    for (const measurement of measurements) {
        const hasBudget = Object.prototype.hasOwnProperty.call(budgets, measurement.name)
        const budget = hasBudget ? budgets[measurement.name] : undefined

        if (!budget || typeof budget !== 'object') {
            results.push({
                name: measurement.name,
                gzipBytes: measurement.gzipBytes,
                maxGzipBytes: null,
                chunkCount: measurement.chunkCount,
                maxChunks: null,
                passed: false,
            })
            continue
        }

        const { maxGzipBytes, maxChunks } = budget
        if (typeof maxGzipBytes !== 'number' || !Number.isFinite(maxGzipBytes) || maxGzipBytes <= 0) {
            throw new Error(`Invalid maxGzipBytes for component "${measurement.name}": ${String(maxGzipBytes)}`)
        }
        if (maxChunks !== undefined && (typeof maxChunks !== 'number' || !Number.isFinite(maxChunks) || maxChunks <= 0)) {
            throw new Error(`Invalid maxChunks for component "${measurement.name}": ${String(maxChunks)}`)
        }

        let componentPassed = true

        if (measurement.forbiddenImports.length > 0) {
            componentPassed = false
            failures.push({
                component: measurement.name,
                reason: `Tree-shaking violation: "${measurement.name}" imports forbidden barrel module(s): ${measurement.forbiddenImports.join(', ')}`,
            })
        }

        if (measurement.gzipBytes > maxGzipBytes) {
            componentPassed = false
            failures.push({
                component: measurement.name,
                reason: `ESM+gzip closure ${measurement.gzipBytes} B exceeds budget ${maxGzipBytes} B (+${measurement.gzipBytes - maxGzipBytes} B).`,
            })
        }

        if (maxChunks !== undefined && measurement.chunkCount > maxChunks) {
            componentPassed = false
            failures.push({
                component: measurement.name,
                reason: `Internal chunk count ${measurement.chunkCount} exceeds budget ${maxChunks} (+${measurement.chunkCount - maxChunks} chunks, possible tree-shaking loss).`,
            })
        }

        results.push({
            name: measurement.name,
            gzipBytes: measurement.gzipBytes,
            maxGzipBytes,
            chunkCount: measurement.chunkCount,
            maxChunks: maxChunks ?? null,
            passed: componentPassed,
        })
    }

    return {
        passed: failures.length === 0,
        failures,
        missingFromBudget,
        missingFromBuild,
        results,
    }
}

/**
 * Executes the size budget check against a package root directory.
 *
 * @param {{ packageRoot?: string, buildDir?: string, budgetPath?: string }} [options]
 */
export function runSizeBudgetCheck(options = {}) {
    const defaultRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
    const packageRoot = resolve(options.packageRoot ?? defaultRoot)
    const buildDir = resolve(options.buildDir ?? join(packageRoot, 'build'))
    const budgetPath = resolve(options.budgetPath ?? join(packageRoot, 'size-budget.json'))

    if (!existsSync(budgetPath)) {
        throw new Error(`Size budget config not found at "${budgetPath}".`)
    }

    const budgetConfig = JSON.parse(readFileSync(budgetPath, 'utf8'))
    const measurements = measureAllComponents(buildDir)
    const validation = validateSizeBudgets(measurements, budgetConfig)

    return {
        packageRoot,
        buildDir,
        budgetPath,
        measurements,
        ...validation,
    }
}

const isDirectExecution =
    typeof process !== 'undefined' &&
    Array.isArray(process.argv) &&
    process.argv[1] &&
    resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()

if (isDirectExecution) {
    const report = runSizeBudgetCheck()
    const totalComponents = report.results.length
    const maxUtil = report.results.reduce((highest, item) => {
        if (!item.maxGzipBytes) return highest
        const pct = (item.gzipBytes / item.maxGzipBytes) * 100
        return pct > highest.pct ? { name: item.name, pct } : highest
    }, { name: '', pct: 0 })

    if (!report.passed) {
        console.error(`Size budget check FAILED (${report.failures.length} violation(s) across ${totalComponents} components):`)
        for (const failure of report.failures) {
            console.error(`  - [${failure.component}] ${failure.reason}`)
        }
        process.exitCode = 1
    } else {
        console.log(
            `Size budget check PASSED: ${totalComponents} components within ESM+gzip and chunk budgets (peak utilization: ${maxUtil.name} at ${maxUtil.pct.toFixed(1)}%).`,
        )
    }
}
