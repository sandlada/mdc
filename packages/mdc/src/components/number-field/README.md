# Number Field (`<mdc-number-field>`)

Material Design 3 number field with stepper buttons, locale-aware display formatting, and range / step / precision validation.

The field intentionally uses a native `<input type="text" inputmode="decimal">`. This preserves leading zeros, avoids unwanted native spinner UI, and lets `Intl.NumberFormat` safely format grouped display values while the public `value` and form submission value remain raw numeric strings.

## Features

- `+` / `-` stepper buttons and `ArrowUp` / `ArrowDown` keyboard stepping
- Locale-aware grouping and decimal formatting on blur
- Raw `value` and form value remain unformatted (e.g. `1234.5`, not `1,234.5`)
- `min`, `max`, `step`, and `precision` constraint validation
- `buttons-alignment="start" | "end"` stepper placement
- Filled / outlined field variants and standard Field slots
- Form association, reset, restore, disabled, soft-disabled, and read-only support

## Usage

```html
<mdc-number-field
    name="quantity"
    label="Quantity"
    value="1234.5"
    min="0"
    max="10"
    step="0.25"
    precision="2"
></mdc-number-field>
```

```ts
const field = document.querySelector('mdc-number-field')!
field.stepUp()
field.stepDown(2)
field.valueAsNumber = 3.5
```

## API

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `string` | `''` | Raw unformatted numeric value. |
| `valueAsNumber` | `number` | `NaN` | Numeric getter/setter; setter rejects non-finite values. |
| `min` / `max` | `number \| null` | `null` | Numeric bounds. |
| `step` | `number` | `1` | Positive step interval. |
| `precision` | `number` | `2` | Maximum allowed fraction digits. |
| `grouping` | `boolean` | `true` | Whether formatted display uses locale grouping. |
| `buttons-alignment` | `'start' \| 'end'` | `'end'` | Stepper button placement. |
| `locale` | `string` | `''` | BCP-47 locale override for parsing and formatting. |
| `increase-label` / `decrease-label` | `string` | localized | Accessible stepper button labels. |

## Events

- `input`
- `change`

## Slots

- `leading-icon`
- `prefix`
- `suffix`
- `trailing-icon`
- `supporting-text`

## Shadow Parts

`field`, `field-container`, `field-background`, `field-outline`, `field-indicator`, `field-content`, `field-input`, `field-supporting-wrapper`, `input`, `stepper-buttons`, `increase-button`, `decrease-button`
