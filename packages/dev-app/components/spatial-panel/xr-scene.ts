/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import type { MDCSpatialPanel } from '@sandlada/mdc/components/spatial-panel'

interface WebXRViewerPose {
    views: readonly {
        projectionMatrix: Float32Array
        transform: { inverse: { matrix: Float32Array } }
    }[]
}

interface WebXRFrame {
    session: WebXRSession
    getViewerPose(space: object): WebXRViewerPose | null
}

interface WebXRSession extends EventTarget {
    readonly domOverlayState?: { readonly type: 'screen' | 'floating' | 'head-locked' } | null
    renderState: { baseLayer?: WebXRLayer }
    updateRenderState(state: { baseLayer?: WebXRLayer }): void
    requestReferenceSpace(type: 'local-floor' | 'local'): Promise<object>
    requestAnimationFrame(cb: (time: number, frame: WebXRFrame) => void): number
    end(): Promise<void>
}

interface WebXRLayer {
    getViewport(view: unknown): { x: number; y: number; width: number; height: number } | undefined
}

interface WebXRSystem {
    isSessionSupported(mode: 'immersive-ar' | 'immersive-vr'): Promise<boolean>
    requestSession(
        mode: 'immersive-ar' | 'immersive-vr',
        options?: {
            optionalFeatures?: string[]
            domOverlay?: { root: HTMLElement }
        },
    ): Promise<WebXRSession>
}

declare const XRWebGLLayer: {
    new (session: WebXRSession, gl: WebGL2RenderingContext): WebXRLayer
}

function createGridVertices(): Float32Array {
    const lines: number[] = []
    const extent = 6
    const step = 0.5
    const y = 0

    for (let i = -extent; i <= extent; i += step) {
        lines.push(i, y, -extent, i, y, extent)
        lines.push(-extent, y, i, extent, y, i)
    }

    return new Float32Array(lines)
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
    const shader = gl.createShader(type)
    if (!shader) {
        throw new Error('Failed to create WebGL shader')
    }
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    return shader
}

export function initSpatialPanelXrScene(): void {
    const canvas = document.getElementById('xr-canvas') as HTMLCanvasElement | null
    const overlayRoot = document.getElementById('xr-overlay') as HTMLElement | null
    const toggleBtn = document.getElementById('xr-toggle-btn') as HTMLButtonElement | null
    const exitBtn = document.getElementById('xr-exit-btn') as HTMLButtonElement | null
    const statusEl = document.getElementById('xr-status') as HTMLElement | null
    const panel = document.getElementById('xr-panel') as MDCSpatialPanel | null
    const telemetryEl = document.getElementById('panel-telemetry') as HTMLElement | null

    if (!canvas || !overlayRoot || !toggleBtn || !statusEl || !panel) {
        return
    }

    let activeSession: WebXRSession | null = null
    let xrMode: 'immersive-ar' | 'immersive-vr' | null = null

    const updateTelemetry = (): void => {
        if (!telemetryEl) {
            return
        }
        const rect = panel.getBoundingClientRect()
        telemetryEl.textContent = JSON.stringify(
            {
                xrActive: panel.xrActive,
                domOverlayType: panel.domOverlayType,
                x: panel.x,
                y: panel.y,
                width: Math.round(rect.width),
                height: Math.round(rect.height),
            },
            null,
            2,
        )
    }

    panel.addEventListener('spatial-panel-move', updateTelemetry)
    panel.addEventListener('spatial-panel-resize', updateTelemetry)
    panel.addEventListener('spatial-panel-xr-change', updateTelemetry)
    updateTelemetry()

    const xr = (navigator as unknown as { xr?: WebXRSystem }).xr

    const checkSupport = async (): Promise<void> => {
        if (!xr) {
            statusEl.textContent = 'navigator.xr not available. Enable Immersive Web Emulator in Chrome.'
            toggleBtn.disabled = true
            return
        }

        if (await xr.isSessionSupported('immersive-ar')) {
            xrMode = 'immersive-ar'
            statusEl.textContent = 'WebXR immersive-ar + dom-overlay ready.'
            toggleBtn.disabled = false
            return
        }

        if (await xr.isSessionSupported('immersive-vr')) {
            xrMode = 'immersive-vr'
            statusEl.textContent = 'WebXR immersive-vr ready (AR unavailable).'
            toggleBtn.disabled = false
            return
        }

        statusEl.textContent = 'No immersive WebXR session supported in this browser.'
        toggleBtn.disabled = true
    }

    void checkSupport()

    exitBtn?.addEventListener('click', async () => {
        if (activeSession) {
            await activeSession.end()
        }
    })

    toggleBtn.addEventListener('click', async () => {
        if (activeSession) {
            await activeSession.end()
            return
        }
        if (!xr || !xrMode) {
            return
        }

        try {
            const session = await xr.requestSession(xrMode, {
                optionalFeatures: ['local-floor', 'dom-overlay'],
                domOverlay: { root: overlayRoot },
            })

            activeSession = session
            overlayRoot.classList.add('is-xr-active')
            panel.session = session
            toggleBtn.textContent = 'Exit XR'
            statusEl.textContent = `Active XRSession (${xrMode}, overlay: ${session.domOverlayState?.type ?? 'none'})`

            const gl = canvas.getContext('webgl2', { xrCompatible: true }) as
                | (WebGL2RenderingContext & { makeXRCompatible?: () => Promise<void> })
                | null
            if (!gl) {
                throw new Error('WebGL2 context unavailable')
            }
            if (typeof gl.makeXRCompatible === 'function') {
                await gl.makeXRCompatible()
            }

            const layer = new XRWebGLLayer(session, gl)
            session.updateRenderState({ baseLayer: layer })

            const refSpace = await session.requestReferenceSpace('local-floor').catch(() =>
                session.requestReferenceSpace('local'),
            )

            const program = gl.createProgram()!
            const vs = compileShader(
                gl,
                gl.VERTEX_SHADER,
                `#version 300 es
                in vec3 aPos;
                uniform mat4 uProj;
                uniform mat4 uView;
                void main() {
                    gl_Position = uProj * uView * vec4(aPos, 1.0);
                }`,
            )
            const fs = compileShader(
                gl,
                gl.FRAGMENT_SHADER,
                `#version 300 es
                precision mediump float;
                out vec4 outColor;
                void main() {
                    outColor = vec4(0.45, 0.72, 1.0, 0.55);
                }`,
            )
            gl.attachShader(program, vs)
            gl.attachShader(program, fs)
            gl.linkProgram(program)

            const gridVertices = createGridVertices()
            const vbo = gl.createBuffer()
            gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
            gl.bufferData(gl.ARRAY_BUFFER, gridVertices, gl.STATIC_DRAW)

            const aPos = gl.getAttribLocation(program, 'aPos')
            const uProj = gl.getUniformLocation(program, 'uProj')
            const uView = gl.getUniformLocation(program, 'uView')

            session.addEventListener('end', () => {
                activeSession = null
                overlayRoot.classList.remove('is-xr-active')
                toggleBtn.textContent = 'Enter XR'
                statusEl.textContent = `WebXR ${xrMode} ready.`
            })

            const onXRFrame = (_time: number, frame: WebXRFrame): void => {
                if (!activeSession) {
                    return
                }
                session.requestAnimationFrame(onXRFrame)

                const pose = frame.getViewerPose(refSpace)
                const baseLayer = session.renderState.baseLayer
                if (!pose || !baseLayer) {
                    return
                }

                gl.bindFramebuffer(gl.FRAMEBUFFER, (baseLayer as unknown as { framebuffer: WebGLFramebuffer }).framebuffer)
                gl.clearColor(0.06, 0.08, 0.12, 0.35)
                gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
                gl.enable(gl.BLEND)
                gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)

                gl.useProgram(program)
                gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
                gl.enableVertexAttribArray(aPos)
                gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0)

                for (const view of pose.views) {
                    const vp = baseLayer.getViewport(view)
                    if (!vp) {
                        continue
                    }
                    gl.viewport(vp.x, vp.y, vp.width, vp.height)
                    gl.uniformMatrix4fv(uProj, false, view.projectionMatrix)
                    gl.uniformMatrix4fv(uView, false, view.transform.inverse.matrix)
                    gl.drawArrays(gl.LINES, 0, gridVertices.length / 3)
                }
            }

            session.requestAnimationFrame(onXRFrame)
        } catch (error) {
            statusEl.textContent = `XR Error: ${error instanceof Error ? error.message : String(error)}`
        }
    })
}

initSpatialPanelXrScene()
