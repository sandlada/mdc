# Swipe to Dismiss (`<mdc-swipe-to-dismiss>`)

Material Design 3 / MD3 Expressive horizontal swipe-to-dismiss container (`mdc-swipe-to-dismiss`), analogous to Jetpack Compose `SwipeToDismissBox` and Flutter `Dismissible`.

## Values & Directions

- **`SwipeToDismissValue`**: `'settled'`, `'start-to-end'`, `'end-to-start'`
- **`SwipeToDismissDirection`**: `'start-to-end' | 'end-to-start'`

## Usage

```html
<mdc-swipe-to-dismiss>
    <span slot="start-background">Archive</span>
    <span slot="end-background">Delete</span>
    <mdc-surface tone="surface-container-low" style="--mdc-surface-container-padding-block-start: 16px; --mdc-surface-container-padding-block-end: 16px; --mdc-surface-container-padding-inline-start: 16px; --mdc-surface-container-padding-inline-end: 16px;">
        Swipe me left or right
    </mdc-surface>
</mdc-swipe-to-dismiss>
```

## Properties

| Property | Attribute | Type | Default |
| --- | --- | --- | --- |
| `value` | `value` | `SwipeToDismissValue` | `'settled'` |
| `enableStartToEnd` | `enable-start-to-end` | `boolean` | `true` |
| `enableEndToStart` | `enable-end-to-start` | `boolean` | `true` |
| `dismissThreshold` | `dismiss-threshold` | `number` | `0.4` |
| `velocityThreshold` | `velocity-threshold` | `number` | `0.5` |
| `collapseOnDismiss` | `collapse-on-dismiss` | `boolean` | `true` |
| `disabled` | `disabled` | `boolean` | `false` |
| `quick` | `quick` | `boolean` | `false` |
| `motionScheme` | `motion-scheme` | `MotionScheme \| undefined` | `undefined` |

## Methods

- `dismiss(direction: SwipeToDismissDirection): Promise<boolean>`
- `reset(): Promise<void>`

## Events

- `swipe-start`
- `swipe-progress`
- `swipe-dismiss` (cancelable via `preventDefault()`)
- `swipe-dismissed`
- `swipe-reset`

## Slots

- `default` — Foreground swipeable content
- `start-background` — Revealed when swiping start-to-end
- `end-background` — Revealed when swiping end-to-start
