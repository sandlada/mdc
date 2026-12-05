/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

import { isServer } from 'lit'
import '../../components/snackbar/snackbar-host'
import { SnackbarService } from '../../components/snackbar/snackbar-service'
import type { SnackbarShowOptions } from '../../components/snackbar/snackbar-host.interface'
import type { SnackbarResult } from '../../components/snackbar/snackbar.interface'

export { SnackbarResult } from '../../components/snackbar/snackbar.interface'
export type { SnackbarShowOptions } from '../../components/snackbar/snackbar-host.interface'

/**
 * Shows a snackbar through the nearest document host, lazily mounting one when needed.
 */
export function showSnackbar(options: SnackbarShowOptions | string): Promise<SnackbarResult> {
    if (isServer || typeof document === 'undefined' || !document.body) {
        throw new Error('showSnackbar requires a browser document')
    }
    return SnackbarService.show(options)
}
