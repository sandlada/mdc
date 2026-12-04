/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { composeMixinPlugin } from './scripts/cem-plugins/compose-mixin.plugin.js'
import { cssPartsDiscoveryPlugin } from './scripts/cem-plugins/css-parts-discovery.plugin.js'
import { interfaceEventsPlugin } from './scripts/cem-plugins/interface-events.plugin.js'
import { slotDiscoveryPlugin } from './scripts/cem-plugins/slot-discovery.plugin.js'
import { loadStyleTokens, styleDefinitionPlugin } from './scripts/cem-plugins/style-definition.plugin.js'

const packageRoot = import.meta.dirname
const styleTokens = await loadStyleTokens(packageRoot)

export default {
    globs: [
        'src/components/**/*.ts',
        'src/utils/aria/delegate.ts',
        'src/utils/behaviors/*.ts',
        'src/utils/form/*.ts',
    ],
    exclude: [
        '**/*.spec.ts',
        '**/*.dom.spec.ts',
        '**/*.test.ts',
        '**/*fakes.ts',
        '**/demo/**',
        '**/*-old/**',
    ],
    outdir: '.',
    litelement: true,
    dependencies: false,
    packagejson: true,
    plugins: [
        composeMixinPlugin(),
        styleDefinitionPlugin({ packageRoot, styleTokens }),
        interfaceEventsPlugin({ packageRoot }),
        slotDiscoveryPlugin(),
        cssPartsDiscoveryPlugin(),
    ],
}
