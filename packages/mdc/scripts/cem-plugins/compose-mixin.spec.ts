/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { create, ts } from '@custom-elements-manifest/analyzer'
import { describe, expect, it } from 'vitest'
import { composeMixinPlugin } from './compose-mixin.plugin.js'

interface CemReference {
    name: string
}

interface CemDeclaration {
    kind: string
    name: string
    superclass?: CemReference
    mixins?: CemReference[]
}

interface CemManifest {
    modules: Array<{
        path: string
        declarations?: CemDeclaration[]
    }>
}

function analyze(code: string): CemManifest {
    const modules = [
        ts.createSourceFile('src/test.ts', code, ts.ScriptTarget.Latest, true),
    ]
    return create({
        modules,
        plugins: [composeMixinPlugin()],
    }) as CemManifest
}

function findDecl(manifest: CemManifest, name: string): CemDeclaration {
    for (const mod of manifest.modules) {
        for (const decl of mod.declarations ?? []) {
            if (decl.name === name) return decl
        }
    }
    throw new Error(`Declaration "${name}" not found`)
}

describe('composeMixinPlugin', () => {
    it('resolves superclass and appends individual mixins from composeMixin(...)(BaseClass)', () => {
        const manifest = analyze(`
            export class MyWidget extends composeMixin(MixinA, MixinB)(BaseWidget) {}
        `)
        const decl = findDecl(manifest, 'MyWidget')
        expect(decl.superclass).toEqual({ name: 'BaseWidget' })
        expect(decl.mixins).toContainEqual({ name: 'MixinA' })
        expect(decl.mixins).toContainEqual({ name: 'MixinB' })
    })

    it('deduplicates repeated mixins and preserves existing @mixes JSDoc tags', () => {
        const manifest = analyze(`
            /**
             * @mixes MixinA
             */
            export class DedupWidget extends composeMixin(MixinA, MixinB, MixinA)(BaseWidget) {}
        `)
        const decl = findDecl(manifest, 'DedupWidget')
        expect(decl.superclass).toEqual({ name: 'BaseWidget' })
        const names = (decl.mixins ?? []).map((m) => m.name)
        expect(names.filter((n) => n === 'MixinA')).toHaveLength(1)
        expect(names.filter((n) => n === 'MixinB')).toHaveLength(1)
    })

    it('sets superclass when composeMixin() has zero mixin arguments', () => {
        const manifest = analyze(`
            export class PlainComposed extends composeMixin()(BaseOnly) {}
        `)
        const decl = findDecl(manifest, 'PlainComposed')
        expect(decl.superclass).toEqual({ name: 'BaseOnly' })
        expect(decl.mixins?.some((m) => m.name === 'BaseOnly')).toBe(false)
    })

    it.each([
        ['plain class', 'export class Plain extends NormalBase {}', 'NormalBase'],
        ['implements clause only', 'export class Impl implements IFoo {}', undefined],
        ['other call factory', 'export class Other extends otherFactory(MixinA)(BaseA) {}', 'BaseA'],
        ['single call expression', 'export class SingleCall extends wrap(BaseA) {}', 'BaseA'],
    ])('leaves %s untouched without adding extra mixins', (_label, code, expectedSuper) => {
        const manifest = analyze(code)
        const decl = manifest.modules[0].declarations?.[0]
        expect(decl?.superclass?.name).toBe(expectedSuper)
        expect(decl?.mixins?.some((m) => m.name === 'MixinA')).not.toBe(true)
    })

    it('ignores non-identifier mixin arguments while still resolving identifier base class', () => {
        const manifest = analyze(`
            export class MixedArgs extends composeMixin(makeMixin(), MixinReal)(BaseWidget) {}
        `)
        const decl = findDecl(manifest, 'MixedArgs')
        expect(decl.superclass).toEqual({ name: 'BaseWidget' })
        expect(decl.mixins).toContainEqual({ name: 'MixinReal' })
    })
})
