/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */
import { ContextProvider, createContext } from '@lit/context'
import { isServer } from 'lit'

export interface GlobalMDCContextRippleConfig {
    disabled: boolean
    disableHoverStateLayer: boolean
    disableFocusStateLayer: boolean
    disablePressStateLayer: boolean
}

export interface GlobalMDCContextFocusRingConfig {
    disabled: boolean
}

export interface GlobalMDCContextElevationConfig {
    disabled: boolean
}

export interface GlobalMDCContextConfig {
    ripple: Partial<GlobalMDCContextRippleConfig>
    focusRing: Partial<GlobalMDCContextFocusRingConfig>
    elevation: Partial<GlobalMDCContextElevationConfig>
}

export const GlobalMDCContext = createContext<GlobalMDCContextConfig>(
    Symbol.for('mdc-global-context'),
)

const createDefaultConfig = (): GlobalMDCContextConfig => ({
    ripple: {},
    focusRing: {},
    elevation: {},
})

class _GlobalMDCContextProvider {
    private constructor() {}

    private static _Instance: _GlobalMDCContextProvider | null = null
    public static get Instance() {
        if (!this._Instance) {
            this._Instance = new _GlobalMDCContextProvider()
        }
        return this._Instance
    }

    private provider: ContextProvider<typeof GlobalMDCContext> | null = null
    private currentConfig: GlobalMDCContextConfig = createDefaultConfig()

    public get isAttached(): boolean {
        return this.provider !== null
    }

    public getConfig(): Readonly<GlobalMDCContextConfig> {
        return {
            ripple: { ...this.currentConfig.ripple },
            focusRing: { ...this.currentConfig.focusRing },
            elevation: { ...this.currentConfig.elevation },
        }
    }

    private mergeConfig(config: Partial<GlobalMDCContextConfig>): GlobalMDCContextConfig {
        return {
            ...this.currentConfig,
            ...config,
            ripple: {
                ...this.currentConfig.ripple,
                ...(config.ripple ?? {}),
            },
            focusRing: {
                ...this.currentConfig.focusRing,
                ...(config.focusRing ?? {}),
            },
            elevation: {
                ...this.currentConfig.elevation,
                ...(config.elevation ?? {}),
            },
        }
    }

    public attach(initialConfig: Partial<GlobalMDCContextConfig> = {}): void {
        if (isServer || this.provider) {
            return
        }
        this.currentConfig = this.mergeConfig(initialConfig)
        this.provider = new ContextProvider(document.documentElement, {
            initialValue: this.currentConfig,
            context: GlobalMDCContext,
        })
    }

    public setConfig(config: Partial<GlobalMDCContextConfig>): void {
        if (!this.provider) {
            throw new Error('GlobalMDCContextProvider is not attached yet. Call attach() first.')
        }
        this.currentConfig = this.mergeConfig(config)
        this.provider.setValue(this.currentConfig)
    }

    public detach(): void {
        if (!this.provider) {
            return
        }
        if (!isServer && typeof document !== 'undefined') {
            document.documentElement.removeEventListener('context-request', this.provider.onContextRequest)
            document.documentElement.removeEventListener('context-provider', this.provider.onProviderRequest)
        }
        this.provider = null
    }

    public reset(): void {
        this.detach()
        this.currentConfig = createDefaultConfig()
    }
}

export const GlobalMDCContextProvider = _GlobalMDCContextProvider.Instance
