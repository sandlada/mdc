# Stepper (`<mdc-stepper>`, `<mdc-step>`)

Material Design 3 stepper with horizontal and vertical flows, linear navigation guards, and completed / error / optional step states.

`<mdc-step>` is a declarative step definition. Step content is projected directly into `<mdc-stepper>` through a named slot: `slot="step-content-{index}"`. This keeps headers in a single Stepper layout while allowing arbitrary content for the active step.

## Usage

```html
<mdc-stepper active-step-index="0">
    <mdc-step label="Cart" completed></mdc-step>
    <div slot="step-content-0">Cart content</div>

    <mdc-step label="Shipping"></mdc-step>
    <div slot="step-content-1">Shipping content</div>

    <mdc-step label="Payment" optional></mdc-step>
    <div slot="step-content-2">Payment content</div>
</mdc-stepper>
```

## Linear navigation

Set `linear` to block skipping incomplete required steps. Completed and optional steps are passable; backwards navigation is always allowed.

```html
<mdc-stepper linear active-step-index="0">...</mdc-stepper>
```

## API

### `mdc-stepper`

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `orientation` | `'horizontal' \| 'vertical'` | `'horizontal'` | Flow direction. |
| `linear` | `boolean` | `false` | Blocks skipping incomplete required steps. |
| `active-step-index` | `number` | `0` | Zero-based active step. |

Methods: `setActiveStepIndex(index)` returns `false` when the target is disabled or blocked.

### `mdc-step`

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | `''` | Header label. |
| `completed` | `boolean` | `false` | Shows a completed check. |
| `error` | `boolean` | `false` | Shows an error indicator. |
| `optional` | `boolean` | `false` | Marks the step optional and passable in linear mode. |
| `disabled` | `boolean` | `false` | Disables the step header. |

## Events

- `step-change`: `{ activeStepIndex, previousActiveStepIndex }`

## Keyboard

- `ArrowRight` / `ArrowDown`: next enabled step
- `ArrowLeft` / `ArrowUp`: previous enabled step
- `Home` / `End`: first / last enabled step
- `Enter` / `Space`: activate the focused step

## Shadow Parts

`container`, `steps`, `step`, `header`, `indicator`, `indicator-icon-container`, `label`, `optional`, `content`
