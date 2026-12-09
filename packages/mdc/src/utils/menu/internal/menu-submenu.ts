/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { MenuSubmenuKeyActions, type ISubmenuKeyState } from '../menu-types'

/**
 * Resolves an APG submenu key press on a submenu trigger to an open / close intent.
 * Right (Left in RTL), Enter, and optionally Space (`allowSpace`) open when closed;
 * Left (Right in RTL) and Escape close when open.
 * Returns `null` when disabled or when the key carries no intent in the current state.
 */
export const resolveSubmenuKeyAction = (
    key: string,
    state: ISubmenuKeyState,
): MenuSubmenuKeyActions | null => {
    if (state.disabled) {
        return null
    }
    const openKey = state.isRtl ? 'ArrowLeft' : 'ArrowRight'
    const closeKey = state.isRtl ? 'ArrowRight' : 'ArrowLeft'

    if (key === 'Enter' || (state.allowSpace === true && key === ' ') || key === openKey) {
        return state.open ? null : MenuSubmenuKeyActions.Open
    }
    if (key === 'Escape' || key === closeKey) {
        return state.open ? MenuSubmenuKeyActions.Close : null
    }
    return null
}

/**
 * Mirrors a submenu placement horizontally for RTL (`right*` <-> `left*`).
 * Vertical placements are returned unchanged.
 */
export const mirrorMenuSubmenuPlacement = <TPlacement extends string>(placement: TPlacement): TPlacement => {
    if (placement === 'right') {
        return 'left' as TPlacement
    }
    if (placement === 'left') {
        return 'right' as TPlacement
    }
    if (placement.startsWith('right-')) {
        return placement.replace('right-', 'left-') as TPlacement
    }
    if (placement.startsWith('left-')) {
        return placement.replace('left-', 'right-') as TPlacement
    }
    return placement
}
