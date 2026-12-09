# OTP Input (`<mdc-otp-input>`)

Headless (UI-less) one-time passcode / PIN input container.

The component renders **zero visual chrome** of its own and delegates 100% of the UI to its default `<slot>`. Internally it keeps **one transparent native `<input>`** overlaid above the slotted content so browser SMS autofill (`autocomplete="one-time-code"`), WebOTP, clipboard paste, mobile keyboards (`inputmode`), text selection, screen-reader semantics, form association, and Constraint Validation work seamlessly.

## Features

- Single transparent native `<input>` (`autocomplete="one-time-code"`, `inputmode="numeric"` by default)
- 100% developer-owned UI via default `<slot>`
- Hybrid state binding:
  - **Declarative HTML/CSS**: automatically projects `data-*` attributes and text onto slotted `[data-otp-slot]` elements
  - **Programmatic / Frameworks**: exposes readonly `slots` snapshot and dispatches `otp-state-change` & `complete` events
- Digits-only (`numeric`), alphanumeric (`numeric="false"`), or custom single-character regex `pattern`
- Optional masking (`masked`, `mask-char`)
- Form association (`ElementInternals`), `required`, `readonly`, `disabled`, `soft-disabled`

## Usage (Declarative `data-otp-slot`)

```html
<style>
    .otp-row {
        display: flex;
        align-items: center;
        gap: 8px;
    }
    .otp-box {
        display: grid;
        place-items: center;
        inline-size: 48px;
        block-size: 56px;
        border: 1px solid var(--md-sys-color-outline, #79747e);
        border-radius: 12px;
        font-size: 22px;
        font-weight: 500;
    }
    .otp-box[data-active] {
        border-color: var(--md-sys-color-primary, #6750a4);
        outline: 2px solid var(--md-sys-color-primary, #6750a4);
        outline-offset: -2px;
    }
    .otp-box[data-selected] {
        background: var(--md-sys-color-primary-container, #eaddff);
    }
    .otp-box[data-invalid] {
        border-color: var(--md-sys-color-error, #b3261e);
    }
</style>

<mdc-otp-input name="code" aria-label="Verification code" length="6" required>
    <div class="otp-row">
        <div class="otp-box" data-otp-slot></div>
        <div class="otp-box" data-otp-slot></div>
        <div class="otp-box" data-otp-slot></div>
        <span aria-hidden="true">-</span>
        <div class="otp-box" data-otp-slot></div>
        <div class="otp-box" data-otp-slot></div>
        <div class="otp-box" data-otp-slot></div>
    </div>
</mdc-otp-input>
```

## Slotted Element Attributes

Elements marked with `data-otp-slot` automatically receive:

- `data-index`: zero-based slot index (`0 .. length - 1`)
- `data-char`: character to display (`maskChar` when `masked` and filled, otherwise raw char or `""`)
- `data-filled`, `data-active`, `data-caret`, `data-selected`, `data-focused`, `data-invalid`, `data-disabled`, `data-readonly` (boolean attributes)
- Automatic text rendering into `[data-otp-char]` if present, or directly into the slot element when it has no element children. Add `data-otp-manual` to opt out of automatic text updates.

Host `<mdc-otp-input>` also toggles `data-focused`, `data-invalid`, and `data-complete`.

## API

| Property | Attribute | Type | Default | Description |
| --- | --- | --- | --- | --- |
| `value` | `value` | `string` | `''` | Current sanitized OTP value. |
| `length` | `length` | `number` | `6` | Number of characters. |
| `numeric` | `numeric` | `boolean` | `true` | Accepts only digits when `pattern` is empty. |
| `pattern` | `pattern` | `string` | `''` | Optional single-character regex pattern. |
| `inputMode` | `inputmode` | `string` | `''` | Explicit `inputmode` override. |
| `masked` | `masked` | `boolean` | `false` | Uses `type="password"` and masks slot text. |
| `maskChar` | `mask-char` | `string` | `'•'` | Character used when `masked` is true. |
| `error` | `error` | `boolean` | `false` | Manual invalid state override. |
| `autocomplete` | `autocomplete` | `string` | `'one-time-code'` | Native autocomplete hint. |
| `required` / `readOnly` | `required` / `readonly` | `boolean` | `false` | Constraint and editing state. |
| `slots` (readonly) | — | `readonly IOtpSlotState[]` | — | Per-slot state snapshot. |
| `activeIndex` (readonly) | — | `number` | `-1` | Active slot index (`-1` when unfocused). |
| `isComplete` (readonly) | — | `boolean` | `false` | Whether `value.length === length`. |

## Events

- `input` — native input event
- `change` — native change event
- `complete` — `CustomEvent<{ value: string }>` fired when user input completes all slots
- `otp-state-change` — `CustomEvent<IMDCOtpInputStateDetail>` fired whenever slot state changes

## Shadow Parts

`container`, `input`
