# Rating (`<mdc-rating>`)

Material Design 3 rating control with slider semantics, optional half-star precision, keyboard navigation, and form integration.

## Features

- Whole-star or half-star values
- `role="slider"` with localized `aria-valuetext`
- `ArrowUp` / `ArrowRight` increase, `ArrowDown` / `ArrowLeft` decrease
- `Home` clears to `0`; `End` selects `max`
- Pointer position maps directly to whole or half-star values
- `clearable` resets the current value when clicked again
- Required, disabled, soft-disabled, and read-only support
- Form submission uses `String(value)`; a zero rating submits no value

## Usage

```html
<mdc-rating name="score" label="Product rating" value="3.5" max="5" allow-half clearable></mdc-rating>
```

```html
<mdc-rating label="Average" value="4" readonly></mdc-rating>
```

## API

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `number` | `0` | Current rating. |
| `max` | `number` | `5` | Maximum rating. |
| `allow-half` | `boolean` | `false` | Enables half-star precision. |
| `clearable` | `boolean` | `false` | Clicking the current value clears it. |
| `readonly` | `boolean` | `false` | Focusable and announced, but not editable. |
| `required` | `boolean` | `false` | Requires a value greater than zero. |
| `label` | `string` | `''` | Optional visible label. |
| `value-text` | `string` | localized | Explicit `aria-valuetext` override. |

## Events

- `input`
- `change`

## Shadow Parts

`label`, `container`, `star`, `star-icon-container`, `star-fill-icon-container`
