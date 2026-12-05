# Snackbar Helper (`@sandlada/mdc/utils/snackbar`)

Global snackbar helper built on the existing `<mdc-snackbar-host>` queue. The helper reuses the first host in the document or lazily mounts a persistent host on `<body>`.

```ts
import { showSnackbar } from '@sandlada/mdc/utils/snackbar'

const result = await showSnackbar({
    message: 'Profile saved',
    action: 'Undo',
    duration: 'short',
})
```

`showSnackbar(options | string)` returns the same `SnackbarResult` as the host: `'action'`, `'close'`, `'timeout'`, `'swipe'`, or `'dismiss'`. It fails fast in non-browser environments.
