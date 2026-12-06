# OTP Input (`<mdc-otp-input>`)

Material Design 3 one-time passcode / PIN input with segmented visual cells.

The component deliberately uses **one native input** rather than multiple `maxlength="1"` inputs. This preserves browser SMS autofill (`autocomplete="one-time-code"`), WebOTP integration, clipboard paste, screen-reader semantics, and mobile keyboards. The segmented appearance is rendered as visual cells above the transparent native input.

## Features

- Single native input with `inputmode="numeric"` and `autocomplete="one-time-code"`
- Segmented visual cells with an animated active-cell caret
- Digits-only or alphanumeric modes
- Optional masking (`type="password"` on the native input)
- Optional visual group dividers (`group-size`)
- Required / incomplete / invalid character validation
- Form association, reset, restore, disabled, soft-disabled, and read-only support

## Usage

```html
<mdc-otp-input
    name="code"
    label="Verification code"
    length="6"
    required
></mdc-otp-input>
```

```html
<mdc-otp-input label="PIN" length="4" masked group-size="2"></mdc-otp-input>
```

## API

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `string` | `''` | Current sanitized OTP value. |
| `length` | `number` | `6` | Number of characters. |
| `numeric` | `boolean` | `true` | Accepts only digits when true. |
| `masked` | `boolean` | `false` | Uses a native password input and masks visual cells. |
| `group-size` | `number` | `0` | Adds a larger gap after every N cells (`0` disables). |
| `autocomplete` | `string` | `'one-time-code'` | Native autocomplete hint. |
| `required` / `readonly` | `boolean` | `false` | Constraint and editing state. |

## Events

- `input`
- `change`

## Shadow Parts

`field`, `field-container`, `field-background`, `field-outline`, `field-indicator`, `field-content`, `label`, `supporting-text`, `focus-ring`, `container`, `cells`, `cell`, `input`, `field-supporting-wrapper`
