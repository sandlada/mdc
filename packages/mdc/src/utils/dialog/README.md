# Dialog Helpers (`@sandlada/mdc/utils/dialog`)

Imperative Material Design 3 dialogs built on `<mdc-basic-dialog>`. Each helper mounts its dialog on demand, restores focus to the opener, and removes the dialog after the closing animation.

```ts
import { alert, confirm, prompt } from '@sandlada/mdc/utils/dialog'

await alert('Profile saved', { title: 'Saved', okLabel: 'Got it' })
const shouldDelete = await confirm('Delete this file?', {
    title: 'Delete',
    confirmLabel: 'Delete',
    cancelLabel: 'Keep',
})
const name = await prompt('Project name', {
    title: 'Rename project',
    defaultValue: 'mdc',
    label: 'Name',
})
```

- `alert(message, options): Promise<void>`
- `confirm(message, options): Promise<boolean>` — resolves `false` for Cancel, Escape, and scrim dismissal.
- `prompt(message, options): Promise<string | null>` — resolves `null` for Cancel, Escape, and scrim dismissal.

All helpers accept `title`, `locale`, and `quick`; prompt additionally accepts `defaultValue`, `label`, and `placeholder`. Helpers fail fast in non-browser environments.
