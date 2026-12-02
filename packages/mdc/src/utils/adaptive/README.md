# Adaptive Layout Utilities (`@sandlada/mdc/utils/adaptive`)

Material Design 3 Adaptive window size classes, fold posture helpers, and reactive breakpoint observation aligned with AndroidX `androidx.window.core.layout.WindowSizeClass` and `androidx.compose.material3.adaptive`.

```ts
import {
    AdaptiveInfoController,
    AdaptiveBreakpointSource,
    WindowWidthBreakpoints,
    WindowHeightBreakpoints,
    WindowWidthSizeClass,
    WindowHeightSizeClass,
    calculateWindowSizeClass,
    calculateWindowAdaptiveInfo,
    calculateNavigationSuiteType,
    isWidthAtLeastBreakpoint,
    isHeightAtLeastBreakpoint,
    observeAdaptiveInfo,
    postureFromViewportSegments,
    widthMediaQuery,
    widthContainerQuery,
} from '@sandlada/mdc/utils/adaptive'
```

## Window Size Classes

| Width Class | Lower Bound (CSS px) | Height Class | Lower Bound (CSS px) |
| --- | --- | --- | --- |
| `compact` | `0` | `compact` | `0` |
| `medium` | `600` | `medium` | `480` |
| `expanded` | `840` | `expanded` | `900` |
| `large` | `1200` | — | — |
| `extra-large` | `1600` | — | — |

## Reactive Lit Controller

```ts
class MyAdaptiveElement extends LitElement {
    private readonly adaptive = new AdaptiveInfoController(this, {
        source: AdaptiveBreakpointSource.Container,
    })

    protected override render() {
        return html`<span>Width: ${this.adaptive.widthSizeClass}</span>`
    }
}
```

Set `source: 'viewport'` (or toggle `this.adaptive.source = 'viewport'`) to evaluate breakpoints against `window.innerWidth` / `window.innerHeight` and `window.viewport.segments`.

## Framework-Agnostic Observer

```ts
const stop = observeAdaptiveInfo({ source: 'viewport' }, info => {
    console.log(info.windowSizeClass.widthSizeClass, info.posture.isTabletop)
})
```
