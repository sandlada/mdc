# Snackbar Helper (`@sandlada/mdc/utils/snackbar`)

Global imperative snackbar API built on `<mdc-snackbar-host>`. Automatically mounts and reuses per-placement hosts (`top-start`, `top-center`, `top-end`, `bottom-start`, `bottom-center`, `bottom-end`) on `document.body`.

## Quick Start

```ts
import { showSnackbar, snackbar, SnackbarPlacement } from '@sandlada/mdc/utils/snackbar'

// Object or (message, options?) signature
const ref = showSnackbar('Profile saved', {
    placement: SnackbarPlacement.TopEnd,
    icon: 'check_circle',
    action: 'Undo',
    onAction: () => {
        // Return false synchronously to keep the snackbar open
    },
    onClose: (reason) => {
        console.log('Closed:', reason)
    },
})

// Awaitable ISnackbarRef also supports in-place updates and dismissal
ref.update({ message: 'Profile synced' })
const result = await ref // 'action' | 'close' | 'timeout' | 'swipe' | 'dismiss'
```

## Variant Shorthands, Global Config & Promise Tracking

```ts
snackbar.configure({
    placement: 'top-center',
    maxVisible: 3,
    hasCloseIcon: true,
})

snackbar.error('Failed to save changes')
snackbar.primary('New update available', { action: 'Reload' })

const data = await snackbar.promise(
    fetch('/api/save').then((r) => r.json()),
    {
        loading: 'Saving...',
        success: (res) => `Saved ${res.id}`,
        error: 'Save failed',
    },
)
```

All helpers fail fast in non-browser environments.
