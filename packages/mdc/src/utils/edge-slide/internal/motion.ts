/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { ContentMotion } from '../../motion/internal'

export class EdgeSlideMotion {
    private readonly hostMotion = new ContentMotion()
    private readonly innerMotion = new ContentMotion()

    public stop(): void {
        this.hostMotion.cancel()
        this.innerMotion.cancel()
    }

    public async play(
        host: HTMLElement,
        inner: HTMLElement | null,
        hostFrames: Keyframe[],
        innerFrames: Keyframe[],
        options: KeyframeAnimationOptions,
    ): Promise<void> {
        if (!inner) return
        const hostAnim = this.hostMotion.play(host, hostFrames, options)
        const innerAnim = this.innerMotion.play(inner, innerFrames, options)
        await Promise.all([
            hostAnim.finished.catch((error: unknown) => {
                if ((error as DOMException | null)?.name !== 'AbortError') throw error
            }),
            innerAnim.finished.catch((error: unknown) => {
                if ((error as DOMException | null)?.name !== 'AbortError') throw error
            }),
        ])
    }
}
